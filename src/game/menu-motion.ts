import * as Phaser from 'phaser';
import { BG_MENU } from './assets';
import { H, W } from './theme';

/**
 * The living main menu picture. Everything is placed on the 1664x936 painting and scaled down
 * with it to the 1280x720 world.
 *
 * - The windmill's rotor turns and painted stars twinkle (pieces from menu-animation/).
 * - Wind, the swinging lantern and the rat (breathing, tail, an ear flick, blinking) are the
 *   painting itself, drawn by one shader that reads each pixel from a point nudged by a smooth
 *   field: a fraction of a pixel to two pixels. Leaves, tree crowns, the lantern and the fur
 *   move; everything around stays exactly the painted picture. Which pixels may move, and how
 *   freely, is worked out once from the painting's colours into a weight texture.
 * - The lantern's light lives on top of the scene: flame, halo, a warm pool on the wall and dust
 *   drifting through the beam, all swinging with the lantern.
 */
const PAINTING_W = 1664;
const PAINTING_H = 936;
const K = W / PAINTING_W;
const BASE = 'assets/menu/';

export const MENU_ROTOR = 'menu-rotor';
export const MENU_STAR = 'menu-star';
const WEIGHTS_KEY = 'menu-weights';
const MOTE_KEY = 'menu-mote';
const HALO_KEY = 'menu-halo';

const ROTOR = { x: 1185.5, y: 221.5, turnSeconds: 12 };

/** Painted stars that twinkle: alpha = peak × max(0, sin(2π(t / period + phase)))^2.4. */
const STARS: ReadonlyArray<{ x: number; y: number; size: number; period: number; phase: number; peak: number }> = [
    { x: 717.5, y: 175.5, size: 16, period: 6, phase: 0.18, peak: 0.31 },
    { x: 820.5, y: 130.5, size: 19, period: 4, phase: 0.74, peak: 0.4 },
    { x: 910.5, y: 174.5, size: 13, period: 3, phase: 0.54, peak: 0.31 },
    { x: 978.5, y: 72.5, size: 23, period: 6, phase: 0.35, peak: 0.42 },
    { x: 1043.5, y: 97.5, size: 14, period: 4, phase: 0.1, peak: 0.34 },
    { x: 1068.5, y: 173.5, size: 24, period: 4, phase: 0.63, peak: 0.42 },
    { x: 1133.5, y: 104.5, size: 15, period: 6, phase: 0.79, peak: 0.3 },
    { x: 1172.5, y: 57.5, size: 19, period: 3, phase: 0.45, peak: 0.36 },
    { x: 1240.5, y: 145.5, size: 21, period: 6, phase: 0.21, peak: 0.37 },
    { x: 1307.5, y: 76.5, size: 16, period: 4, phase: 0.43, peak: 0.31 },
    { x: 1377.5, y: 12.5, size: 15, period: 3, phase: 0.88, peak: 0.3 },
    { x: 1505.5, y: 66.5, size: 22, period: 6, phase: 0.59, peak: 0.39 },
];
const PULSE = 2.4;

/** The lantern's flame on the painting. */
const FLAME = { x: 255, y: 172 };

/**
 * The lantern: it hangs from its ring on the bracket's hook and swings gently about that point.
 * Its outline on the painting (ring, cap, brim, cage, base), clockwise from the ring's top.
 */
const LANTERN = {
    pivot: { x: 251.5, y: 58 },
    outline: [
        [238, 58], [266, 58], [271, 72], [266, 85], [262, 89], [280, 96], [289, 110], [301, 115], [303, 128],
        [297, 133], [301, 150], [306, 175], [301, 196], [291, 210], [298, 220], [298, 233], [289, 240],
        [214, 240], [206, 233], [206, 220], [214, 210], [204, 196], [199, 175], [204, 150], [209, 133],
        [202, 128], [202, 115], [217, 110], [225, 96], [242, 89], [237, 85], [232, 72],
    ] as Array<[number, number]>,
};

/** The rat on the painting (the shader has the same numbers): its eye, the area it moves in. */
const RAT = {
    eye: { x: 601.5, y: 364, r: 8.8 },
    rect: { x: 250, y: 252, w: 456, h: 192 },
};

export function loadMenuBits(scene: Phaser.Scene) {
    scene.load.image(MENU_ROTOR, `${BASE}windmill-rotor.png`);
    scene.load.image(MENU_STAR, `${BASE}star-glint.png`);
}

// ---------------------------------------------------------------- timing, shared with the shader

/** A slow breeze with gusts: how hard it blows at time t (s), about 0.35 to 1. */
function gust(t: number): number {
    const g = 0.5 + 0.3 * Math.sin(t * 0.55) + 0.2 * Math.sin(t * 1.31 + 1.7);
    return 0.35 + 0.65 * Math.max(0, Math.min(1, g));
}

/** The lantern's swing (radians) at time t: slow and small, the bottom travelling about three pixels. */
function lanternAngle(t: number): number {
    return 0.016 * (Math.sin((t / 3.8) * Math.PI * 2) + 0.15 * Math.sin((t / 1.9) * Math.PI * 2 + 0.7)) * (0.8 + 0.2 * gust(t));
}

const smooth = (lo: number, hi: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
    return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- the shader

const FRAGMENT = `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uPainting;
uniform sampler2D uWeights;
uniform vec2 uSize;
uniform float uTime;
uniform float uLantern;
uniform float uBreath;
uniform float uTail;
uniform float uEar;
uniform float uBlink;
varying vec2 outTexCoord;

const vec2 PIVOT = vec2(${LANTERN.pivot.x.toFixed(1)}, ${LANTERN.pivot.y.toFixed(1)});
const vec4 RAT_RECT = vec4(${RAT.rect.x}.0, ${RAT.rect.y}.0, ${RAT.rect.w}.0, ${RAT.rect.h}.0);
const vec2 EYE = vec2(${RAT.eye.x.toFixed(1)}, ${RAT.eye.y.toFixed(1)});
const float EYE_R = ${RAT.eye.r.toFixed(2)};

float sm(float lo, float hi, float v) {
    float t = clamp((v - lo) / (hi - lo), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}
vec2 uv(vec2 q) {
    vec2 k = q / uSize;
    // Phaser keeps textures bottom row first.
    return vec2(k.x, 1.0 - k.y);
}
vec3 paint(vec2 q) { return texture2D(uPainting, uv(q)).rgb; }
float gust(float t) {
    float g = 0.5 + 0.3 * sin(t * 0.55) + 0.2 * sin(t * 1.31 + 1.7);
    return 0.35 + 0.65 * clamp(g, 0.0, 1.0);
}
/** Where a point reads from when the picture turns by -a about c, relative to the point. */
vec2 turn(vec2 p, vec2 c, float a) {
    vec2 r = p - c;
    return vec2(r.x * cos(a) - r.y * sin(a), r.x * sin(a) + r.y * cos(a)) - r;
}

/** Ivy and dry grass: they sway together as a breeze travels through, each leaf moving whole. */
vec2 leafField(vec2 p) {
    float s = uTime;
    float g = gust(s - p.x * 0.003);
    float ph = p.x * 0.011 + p.y * 0.007;
    return vec2(-g * (1.3 * sin(s * 1.7 + ph) + 0.35 * sin(s * 3.1 + ph * 1.6)), -g * 0.45 * sin(s * 2.1 + ph * 1.3 + 1.0));
}
/** Tree crowns: the big tree overhead, and the ones on the horizon; slow and heavy. */
vec2 treeField(vec2 p) {
    float s = uTime;
    if (p.y < 270.0 && p.x < 900.0) {
        float g = gust(s * 0.7 - p.x * 0.002);
        return vec2(-g * (1.3 * sin(s * 0.9 + p.x * 0.006 + p.y * 0.006) + 0.3 * sin(s * 2.1 + p.x * 0.015)), -g * 0.5 * sin(s * 1.2 + p.x * 0.007));
    }
    return vec2(-gust(s * 0.8 - p.x * 0.002) * (1.0 * sin(s * 1.1 + p.x * 0.008) + 0.25 * sin(s * 2.4 + p.x * 0.02)), 0.0);
}
/** Breathing: the back rises a pixel, the paws stay planted, the sky just above follows softly. */
float breathLift(vec2 p) {
    float body = sm(432.0, 302.0, p.y) * sm(262.0, 292.0, p.y) * sm(330.0, 380.0, p.x) * (1.0 - sm(650.0, 690.0, p.x));
    return body * 1.3 * uBreath;
}
vec2 ratField(vec2 p) {
    vec2 d = vec2(0.0, breathLift(p));
    // The tail is a C: from its base it bows out left, then curls up and back to the tip.
    float along = clamp((408.0 - p.y) / 140.0, 0.0, 1.0);
    float centre = 372.0 + 24.0 * along - 75.0 * sin(along * 3.14159265);
    float nearTail = (1.0 - sm(22.0, 44.0, abs(p.x - centre))) * (1.0 - sm(405.0, 425.0, p.x));
    if (p.y < 414.0) d += nearTail * along * turn(p, vec2(372.0, 408.0), uTail);
    // The front ear flicks back now and then.
    float k = uEar * (1.0 - sm(28.0, 40.0, length(p - vec2(556.0, 312.0))));
    d += turn(p, vec2(566.0, 338.0), -0.06 * k);
    return d;
}
vec3 ratPaint(vec2 q) { return paint(q + ratField(q)); }

/**
 * The blink, painted over the moving picture. The lid is the fur round the eye (blended across
 * from its edges, so the shading matches) with a thin soft brown rim; near the end the lower
 * lid rises to meet it and the shut eye is a gentle curve. Every edge is anti-aliased.
 */
vec3 lid(vec2 p, vec3 base) {
    vec2 e = vec2(EYE.x, EYE.y - breathLift(EYE));
    float R = EYE_R + 1.1;
    float ring = EYE_R + 3.3;
    vec2 dd = p - e;
    float cover = sm(ring + 0.9, ring - 0.9, length(dd));
    if (cover <= 0.0) return base;
    float u = clamp(dd.x / R, -1.0, 1.0);
    float halfH = sqrt(max(0.0, ring * ring - dd.x * dd.x));
    float shut = e.y + 0.2 * EYE_R + 0.25 * EYE_R * (1.0 - u * u);
    float c = uBlink;
    float upper = e.y - halfH + c * (shut - (e.y - halfH));
    float lower = e.y + halfH - c * c * (e.y + halfH - shut);
    float top = p.y - 0.5;
    float lidPart = clamp(upper - 1.3 - top, 0.0, 1.0);
    float band = clamp(upper - top, 0.0, 1.0) - lidPart;
    float eyeTop = e.y - sqrt(max(0.0, R * R - dd.x * dd.x));
    float taper = sm(EYE_R + 0.8, EYE_R - 2.5, abs(dd.x)) * sm(eyeTop - 0.5, eyeTop + 2.0, upper);
    float line = band * taper;
    float under = clamp(top + 1.0 - lower, 0.0, 1.0);
    float furShare = min(1.0, lidPart + under + band * (1.0 - taper));
    if (furShare + line <= 0.0) return base;
    float hw = sqrt(max(0.0, ring * ring - dd.y * dd.y)) + 2.4;
    float hh = sqrt(max(0.0, ring * ring - dd.x * dd.x)) + 2.4;
    float tx = (dd.x + hw) / (2.0 * hw);
    float ty = (dd.y + hh) / (2.0 * hh);
    vec3 across = mix(ratPaint(vec2(e.x - hw, p.y)), ratPaint(vec2(e.x + hw, p.y)), tx);
    vec3 down = mix(ratPaint(vec2(p.x, e.y - hh)), ratPaint(vec2(p.x, e.y + hh)), ty);
    vec3 fur = 0.5 * (across + down);
    vec3 painted = base * max(0.0, 1.0 - furShare - line) + fur * furShare + vec3(62.0, 36.0, 24.0) / 255.0 * line;
    return mix(base, painted, cover);
}

void main() {
    vec2 p = vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize;
    vec3 w = texture2D(uWeights, uv(p)).rgb;
    vec2 d = w.r * leafField(p) + w.g * treeField(p) + w.b * turn(p, PIVOT, -uLantern);
    bool inRat = p.x >= RAT_RECT.x && p.y >= RAT_RECT.y && p.x < RAT_RECT.x + RAT_RECT.z && p.y < RAT_RECT.y + RAT_RECT.w;
    if (inRat) d += ratField(p);
    vec3 colour = paint(p + d);
    if (inRat && uBlink > 0.0) colour = lid(p, colour);
    gl_FragColor = vec4(colour, 1.0);
}
`;

// ---------------------------------------------------------------- which pixels may move

type Rect = { x: number; y: number; w: number; h: number };

/** Hue (degrees), saturation and value of an RGB pixel. */
function hsv(r: number, g: number, b: number): [number, number, number] {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const v = max / 255;
    const s = max === 0 ? 0 : (max - min) / max;
    let hue = 0;
    if (max !== min) {
        if (max === r) hue = 60 * (((g - b) / (max - min)) % 6);
        else if (max === g) hue = 60 * ((b - r) / (max - min) + 2);
        else hue = 60 * ((r - g) / (max - min) + 4);
    }
    return [hue < 0 ? hue + 360 : hue, s, v];
}

/** Yellow-olive ivy leaves and dry grass, not the orange stone or the brown wood. */
function leafiness(r: number, g: number, b: number): number {
    const [hue, s, v] = hsv(r, g, b);
    return smooth(28.5, 33, hue) * (1 - smooth(68, 78, hue)) * smooth(0.45, 0.6, s) * smooth(0.2, 0.3, v);
}

/** Dark tree crowns against the lighter night sky. */
function treeness(r: number, g: number, b: number): number {
    const lum = 0.3 * r + 0.55 * g + 0.15 * b;
    return (1 - smooth(34, 52, lum)) * smooth(0, 14, b - r);
}

const inside = (x: number, y: number, r: Rect) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

/** Largest value within `r` pixels, at full strength or fading with distance. */
function grow(from: Float32Array, w: number, h: number, r: number, falloff: boolean): Float32Array {
    const to = new Float32Array(from.length);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let m = 0;
            for (let dy = -r; dy <= r; dy++) {
                const yy = y + dy;
                if (yy < 0 || yy >= h) continue;
                for (let dx = -r; dx <= r; dx++) {
                    const xx = x + dx;
                    if (xx < 0 || xx >= w || dx * dx + dy * dy > r * r + r) continue;
                    const v = from[yy * w + xx];
                    if (v <= m) continue;
                    m = Math.max(m, falloff ? v * (1 - Math.hypot(dx, dy) / (r + 1)) : v);
                }
            }
            to[y * w + x] = m;
        }
    }
    return to;
}

/**
 * Pick the pixels of `rect` that may move, grow them by `radius` at full strength (so a leaf's
 * dark outline and veins move with it and nothing slides under its outline), soften the rim
 * over `soft` pixels, and keep the rectangle's own border still. Written into `into` (the whole
 * painting) where larger.
 */
function addMask(
    data: Uint8ClampedArray,
    into: Float32Array,
    rect: Rect,
    pick: (r: number, g: number, b: number, x: number, y: number) => number,
    radius: number,
    soft: number,
) {
    const mask = new Float32Array(rect.w * rect.h);
    for (let j = 0; j < rect.h; j++) {
        for (let i = 0; i < rect.w; i++) {
            const x = rect.x + i;
            const y = rect.y + j;
            const o = (y * PAINTING_W + x) * 4;
            mask[j * rect.w + i] = pick(data[o], data[o + 1], data[o + 2], x, y);
        }
    }
    const grown = grow(grow(mask, rect.w, rect.h, radius, false), rect.w, rect.h, soft, true);
    for (let j = 0; j < rect.h; j++) {
        for (let i = 0; i < rect.w; i++) {
            const edge = Math.min(i, j, rect.w - 1 - i, rect.h - 1 - j);
            const v = grown[j * rect.w + i] * smooth(1, 6, edge);
            const k = (rect.y + j) * PAINTING_W + rect.x + i;
            if (v > into[k]) into[k] = v;
        }
    }
}

/**
 * Builds the weight texture: red for leaves and grass, green for tree crowns, blue for the
 * lantern. A third of a second of work, so it is done while the game loads (and again only if
 * it is missing).
 */
export function buildWeights(scene: Phaser.Scene): boolean {
    if (scene.textures.exists(WEIGHTS_KEY)) return true;
    const source = scene.textures.get(BG_MENU).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    if (source.width !== PAINTING_W || source.height !== PAINTING_H) return false;
    const canvas = document.createElement('canvas');
    canvas.width = PAINTING_W;
    canvas.height = PAINTING_H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(source, 0, 0);
    const data = ctx.getImageData(0, 0, PAINTING_W, PAINTING_H).data;
    const leaves = new Float32Array(PAINTING_W * PAINTING_H);
    const trees = new Float32Array(PAINTING_W * PAINTING_H);
    const lantern = new Float32Array(PAINTING_W * PAINTING_H);

    // The lamp-lit stone right under the lantern is as yellow as a leaf: it stays put.
    const lampLit: Rect = { x: 140, y: 120, w: 60, h: 130 };
    const leafRects: Rect[] = [
        { x: 1452, y: 0, w: 212, h: 640 }, // ivy on the right
        { x: 0, y: 170, w: 185, h: 480 }, // ivy on the left
        { x: 1240, y: 432, w: 200, h: 80 }, // ivy on the wall top
        { x: 708, y: 330, w: 130, h: 110 }, // grass by the rat
        { x: 900, y: 360, w: 552, h: 70 }, // grass along the fence
        { x: 350, y: 0, w: 120, h: 70 }, // ivy by the roof
    ];
    for (const rect of leafRects) {
        addMask(data, leaves, rect, (r, g, b, x, y) => (inside(x, y, lampLit) ? 0 : leafiness(r, g, b)), 2, 2);
    }
    // Tree crowns; the barn and the windmill tower never move, nor the lantern and its bracket.
    const keepStill: Rect[] = [
        { x: 820, y: 250, w: 220, h: 110 },
        { x: 1150, y: 215, w: 75, h: 140 },
    ];
    addMask(data, trees, { x: 800, y: 215, w: 652, h: 140 }, (r, g, b, x, y) => {
        if (keepStill.some((rect) => inside(x, y, rect))) return 0;
        return treeness(r, g, b) * smooth(330, 285, y);
    }, 2, 2);
    addMask(data, trees, { x: 316, y: 0, w: 584, h: 270 }, (r, g, b, x, y) => {
        if (x < 350 && y > 40) return 0;
        // The trunk side stays put; the far branches move most.
        return treeness(r, g, b) * smooth(40, 260, Math.hypot(x - 330, y - 150));
    }, 2, 2);

    // The lantern swings whole about its ring; only a few pixels round its rim give way.
    const lanternRect: Rect = { x: 190, y: 52, w: 125, h: 196 };
    const shape = document.createElement('canvas');
    shape.width = PAINTING_W;
    shape.height = PAINTING_H;
    const sctx = shape.getContext('2d', { willReadFrequently: true });
    if (sctx) {
        sctx.fillStyle = '#fff';
        sctx.beginPath();
        LANTERN.outline.forEach(([x, y], i) => (i === 0 ? sctx.moveTo(x, y) : sctx.lineTo(x, y)));
        sctx.closePath();
        sctx.fill();
        const fill = sctx.getImageData(0, 0, PAINTING_W, PAINTING_H).data;
        addMask(fill, lantern, lanternRect, (r) => r / 255, 2, 4);
    }

    const out = ctx.createImageData(PAINTING_W, PAINTING_H);
    for (let i = 0; i < leaves.length; i++) {
        out.data[i * 4] = Math.round(leaves[i] * 255);
        out.data[i * 4 + 1] = Math.round(trees[i] * 255);
        out.data[i * 4 + 2] = Math.round(lantern[i] * 255);
        out.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
    scene.textures.addCanvas(WEIGHTS_KEY, canvas);
    return true;
}

// ---------------------------------------------------------------- the menu

export class MenuMotion {
    private rotor: Phaser.GameObjects.Image | null = null;
    private stars: Array<{ image: Phaser.GameObjects.Image; def: (typeof STARS)[number] }> = [];
    /** The painting, alive (null without WebGL: the still picture shows instead). */
    readonly shader: Phaser.GameObjects.Shader | null = null;
    private light: LanternLight;
    private elapsed = 0;
    private blink = { next: 2.2, start: -10, double: false };
    private ear = { next: 5.5, start: -10 };
    private random: () => number;

    /** Layers go at `depth`, above the background and below the title and buttons. */
    constructor(scene: Phaser.Scene, depth: number, seed = 7) {
        this.random = mulberry(seed);
        const webgl = scene.sys.renderer.type === Phaser.WEBGL;
        if (webgl && scene.textures.exists(BG_MENU) && buildWeights(scene)) {
            this.shader = scene.add.shader({
                name: 'menu-life',
                fragmentSource: FRAGMENT,
                setupUniforms: (set: (name: string, value: unknown) => void) => {
                    const s = this.elapsed / 1000;
                    set('uPainting', 0);
                    set('uWeights', 1);
                    set('uSize', [PAINTING_W, PAINTING_H]);
                    // Wrapped so the waves keep their precision however long the menu stays open.
                    set('uTime', s % 3600);
                    set('uLantern', lanternAngle(s));
                    set('uBreath', 0.5 - 0.5 * Math.cos((s / 3.4) * Math.PI * 2));
                    set('uTail', 0.016 * Math.sin(s * 1.25) + 0.006 * Math.sin(s * 3.1));
                    const et = s - this.ear.start;
                    set('uEar', et >= 0 && et < 0.45 ? Math.sin((et / 0.45) * Math.PI) : 0);
                    set('uBlink', this.eyeClosed(s));
                },
            }, 0, 0, W, H, [BG_MENU, WEIGHTS_KEY]).setOrigin(0, 0).setDepth(depth);
        }
        if (scene.textures.exists(MENU_ROTOR)) {
            this.rotor = scene.add.image(ROTOR.x * K, ROTOR.y * K, MENU_ROTOR).setScale(K).setDepth(depth + 0.1);
        }
        if (scene.textures.exists(MENU_STAR)) {
            for (const def of STARS) {
                const image = scene.add.image(def.x * K, def.y * K, MENU_STAR)
                    .setDisplaySize(def.size * K, def.size * K)
                    .setBlendMode(Phaser.BlendModes.ADD)
                    .setAlpha(0)
                    .setDepth(depth + 0.1);
                this.stars.push({ image, def });
            }
        }
        this.light = new LanternLight(scene, depth + 0.5, mulberry(seed + 1));
    }

    /** 0 open … 1 shut: quick to close, a little slower to open, sometimes twice. */
    private eyeClosed(s: number): number {
        const ease = (k: number) => k * k * (3 - 2 * k);
        const shape = (u: number) => (u < 0 ? 0 : u < 0.09 ? ease(u / 0.09) : u < 0.14 ? 1 : u < 0.28 ? 1 - ease((u - 0.14) / 0.14) : 0);
        const u = s - this.blink.start;
        return Math.max(shape(u), this.blink.double ? shape(u - 0.36) : 0);
    }

    update(delta: number) {
        this.elapsed += delta;
        const s = this.elapsed / 1000;
        if (s >= this.blink.next) {
            this.blink.start = s;
            this.blink.double = this.random() < 0.3;
            this.blink.next = s + 2.8 + this.random() * 3.5;
        }
        if (s >= this.ear.next) {
            this.ear.start = s;
            this.ear.next = s + 6 + this.random() * 7;
        }
        if (this.rotor) this.rotor.setRotation(((s % ROTOR.turnSeconds) / ROTOR.turnSeconds) * Math.PI * 2);
        for (const { image, def } of this.stars) {
            const wave = Math.max(0, Math.sin(Math.PI * 2 * (s / def.period + def.phase)));
            image.setAlpha(def.peak * wave ** PULSE);
        }
        this.light.update(s, delta, lanternAngle(s));
    }
}

/** A small seeded random, so a test run can be repeated exactly. */
function mulberry(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ---------------------------------------------------------------- lantern light

/** A soft round light: bright middle fading to nothing. */
function softDot(scene: Phaser.Scene, key: string, size: number, stops: Array<[number, string]>): string {
    if (scene.textures.exists(key)) return key;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        for (const [at, color] of stops) g.addColorStop(at, color);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
    }
    scene.textures.addCanvas(key, canvas);
    return key;
}

/**
 * The lantern's light, drawn over the painting with additive light: a wide warm pool on the wall
 * and steps, a halo round the glass and a bright flame core, all breathing with one flame and
 * swinging with the lantern, and specks of dust drifting slowly up through the light.
 */
class LanternLight {
    private pool: Phaser.GameObjects.Image;
    private halo: Phaser.GameObjects.Image;
    private core: Phaser.GameObjects.Image;
    private motes: Array<{ image: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; life: number; age: number; size: number }> = [];

    constructor(scene: Phaser.Scene, depth: number, private random: () => number) {
        const halo = softDot(scene, HALO_KEY, 256, [
            [0, 'rgba(255, 220, 150, 0.9)'],
            [0.2, 'rgba(255, 180, 90, 0.42)'],
            [0.55, 'rgba(240, 130, 50, 0.12)'],
            [1, 'rgba(240, 120, 40, 0)'],
        ]);
        const fx = FLAME.x * K;
        const fy = FLAME.y * K;
        this.pool = scene.add.image(fx + 30, fy + 60, halo).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setDisplaySize(620, 520);
        this.halo = scene.add.image(fx, fy, halo).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setDisplaySize(240, 240);
        this.core = scene.add.image(fx, fy + 2, halo).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setDisplaySize(46, 58);
        const mote = softDot(scene, MOTE_KEY, 16, [
            [0, 'rgba(255, 236, 190, 1)'],
            [0.35, 'rgba(255, 210, 140, 0.55)'],
            [1, 'rgba(255, 190, 110, 0)'],
        ]);
        for (let i = 0; i < 16; i++) {
            const image = scene.add.image(0, 0, mote).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setAlpha(0);
            const m = { image, x: 0, y: 0, vx: 0, vy: 0, life: 1, age: 0, size: 1 };
            this.respawn(m, true);
            this.motes.push(m);
        }
    }

    private respawn(m: LanternLight['motes'][number], anywhere: boolean) {
        const r = this.random;
        const angle = r() * Math.PI * 2;
        const dist = 18 + r() * 120;
        m.x = FLAME.x * K + Math.cos(angle) * dist * 1.1;
        m.y = FLAME.y * K + 30 + Math.sin(angle) * dist * 0.8;
        m.vx = (r() - 0.5) * 6;
        m.vy = -4 - r() * 7;
        m.life = 5 + r() * 6;
        m.age = anywhere ? r() * m.life : 0;
        m.size = 2 + r() * 3.5;
    }

    /** `angle` is the lantern's swing: the flame, its halo and (less) the pool of light go with it. */
    update(s: number, delta: number, angle: number) {
        // One flame: a slow breath with a quicker, uneven flutter on top.
        const flicker = 0.5 * Math.sin(s * 1.3) + 0.3 * Math.sin(s * 5.7 + 1.1) + 0.2 * Math.sin(s * 11.3 + 0.4);
        const fast = 0.6 * Math.sin(s * 17.1) + 0.4 * Math.sin(s * 23.7 + 2.1);
        const p = LANTERN.pivot;
        const rx = FLAME.x - p.x;
        const ry = FLAME.y - p.y;
        const flameX = (p.x + rx * Math.cos(angle) - ry * Math.sin(angle)) * K;
        const flameY = (p.y + rx * Math.sin(angle) + ry * Math.cos(angle)) * K;
        const shiftX = flameX - FLAME.x * K;
        const shiftY = flameY - FLAME.y * K;
        this.pool.setPosition(FLAME.x * K + 30 + shiftX * 3, FLAME.y * K + 60 + shiftY).setAlpha(0.2 + 0.05 * flicker);
        this.halo.setPosition(flameX, flameY).setAlpha(0.5 + 0.14 * flicker).setDisplaySize(240 * (1 + 0.04 * flicker), 240 * (1 + 0.04 * flicker));
        this.core.setPosition(flameX, flameY + 2).setAlpha(0.42 + 0.1 * flicker + 0.06 * fast);
        const dt = delta / 1000;
        const fx = FLAME.x * K;
        const fy = FLAME.y * K;
        for (const m of this.motes) {
            m.age += dt;
            if (m.age >= m.life) this.respawn(m, false);
            // A lazy drift with a little wander.
            m.x += (m.vx + 3 * Math.sin(s * 0.9 + m.life * 3)) * dt;
            m.y += m.vy * dt;
            const u = m.age / m.life;
            const fade = Math.sin(u * Math.PI);
            // Only bright while inside the lamp's light.
            const lit = 1 - smooth(60, 150, Math.hypot(m.x - fx, (m.y - fy) * 1.2));
            m.image.setPosition(m.x, m.y).setDisplaySize(m.size, m.size).setAlpha(0.55 * fade * lit * (0.85 + 0.15 * flicker));
        }
    }
}
