import * as Phaser from 'phaser';
import { addMask, hsv, smooth, type Rect } from './paint-mask';

/**
 * Wind in the chapter map's painting. The foliage used to stir everywhere all the time, and the
 * whole picture seemed to float. Now the painting is still,
 * and every so often one breath of wind crosses the map from left to right: where it passes, the
 * leaves of bushes, ivy and ferns flutter and the crowns lean a little, then settle. One shader reads
 * each pixel from a point nudged by a smooth field, under a pixel, and only where the weight texture
 * lets it: houses, stones, the trail and the clearings stay exactly the painted picture. The weights are worked out once
 * from the painting's colours inside the rectangles below (map pixels).
 */

const WEIGHTS = 'map-wind-weights';

/** Where the foliage of the current map is: small leaves flutter, crowns sway. */
export interface WindAreas { leaves: Rect[]; crowns: Rect[] }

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
varying vec2 outTexCoord;

vec2 uv(vec2 q) {
    vec2 k = q / uSize;
    return vec2(k.x, 1.0 - k.y);
}
/**
 * One breath of wind crossing the map every 12 s: a soft band, a few hundred pixels wide, that
 * rises and fades as it passes. Outside it the painting does not move at all.
 */
float gust(vec2 p, float s) {
    float period = 12.0;
    float run = uSize.x + 1400.0;
    float centre = mod(s, period) / period * run - 700.0;
    float d = (p.x - centre + (p.y - uSize.y * 0.5) * 0.25) / 320.0;
    return exp(-d * d);
}
/** Bushes, ivy and ferns: as the breath passes, each clump flutters, a little under a pixel. */
vec2 leafField(vec2 p) {
    float s = uTime;
    float g = gust(p, s);
    float ph = p.x * 0.011 + p.y * 0.007;
    return vec2(-g * (0.7 * sin(s * 2.2 + ph) + 0.2 * sin(s * 3.7 + ph * 1.6)), -g * 0.25 * sin(s * 2.6 + ph * 1.3 + 1.0));
}
/** Tree crowns and the treeline: they lean away with the breath and come back, heavy and slow. */
vec2 crownField(vec2 p) {
    float s = uTime;
    float g = gust(p - vec2(160.0, 0.0), s);
    return vec2(-g * (0.9 + 0.25 * sin(s * 1.4 + p.x * 0.01)), -g * 0.2 * sin(s * 1.1 + p.x * 0.007));
}
void main() {
    vec2 p = vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize;
    vec2 w = texture2D(uWeights, uv(p)).rg;
    vec2 d = w.r * leafField(p) + w.g * crownField(p);
    gl_FragColor = vec4(texture2D(uPainting, uv(p + d)).rgb, 1.0);
}
`;

/**
 * Inside a foliage area everything cool moves: leaves, the sky between them, the shadows. The night
 * leaves are as dark and blue as the sky and the ground, so the areas are drawn round the leaves by
 * hand, and only warm wood, brick and grey stone are kept still inside them.
 */
function living(r: number, g: number, b: number): number {
    const [hue, s, v] = hsv(r, g, b);
    const cool = smooth(150, 172, hue) * (1 - smooth(252, 272, hue)) * smooth(0.12, 0.24, s);
    const lit = smooth(44, 58, hue) * (1 - smooth(150, 170, hue)) * smooth(0.16, 0.28, s) * smooth(0.06, 0.12, v);
    return Math.max(cool, lit);
}

/** Areas fade in over this many pixels from their edge, so nothing tears along a straight line. */
const FEATHER = 18;

/** The weights as RGBA bytes: red for small leaves, green for crowns. */
export function windWeights(data: Uint8ClampedArray, width: number, height: number, areas: WindAreas, scale = 1): Uint8ClampedArray {
    const feather = Math.max(2, Math.round(FEATHER * scale));
    const leaves = new Float32Array(width * height);
    const crowns = new Float32Array(width * height);
    const fit = (r: Rect): Rect => {
        const x = Math.max(0, r.x);
        const y = Math.max(0, r.y);
        return { x, y, w: Math.min(width, r.x + r.w) - x, h: Math.min(height, r.y + r.h) - y };
    };
    for (const rect of areas.leaves) addMask(data, leaves, width, fit(rect), living, 1, 2, feather);
    for (const rect of areas.crowns) addMask(data, crowns, width, fit(rect), living, 1, 2, feather);
    const out = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < leaves.length; i++) {
        out[i * 4] = Math.round(leaves[i] * 255);
        out[i * 4 + 1] = Math.round(crowns[i] * 255);
        out[i * 4 + 3] = 255;
    }
    return out;
}

/**
 * The weights are worked out at half the painting's size: the areas fade over many pixels anyway,
 * and it takes a quarter of the time (about a tenth of a second). The shader reads them filtered.
 */
const WEIGHT_SCALE = 0.5;

/** Works out the wind weights for painting `key` once; Boot calls it while the game loads. */
export function buildWeights(scene: Phaser.Scene, key: string, areas: WindAreas): boolean {
    if (scene.textures.exists(WEIGHTS)) return true;
    if (!scene.textures.exists(key)) return false;
    const source = scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(source.width * WEIGHT_SCALE);
    canvas.height = Math.round(source.height * WEIGHT_SCALE);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const k = WEIGHT_SCALE;
    const scaled = (list: Rect[]) => list.map((r) => ({ x: Math.round(r.x * k), y: Math.round(r.y * k), w: Math.round(r.w * k), h: Math.round(r.h * k) }));
    data.data.set(windWeights(data.data, canvas.width, canvas.height, { leaves: scaled(areas.leaves), crowns: scaled(areas.crowns) }, k));
    ctx.putImageData(data, 0, 0);
    scene.textures.addCanvas(WEIGHTS, canvas);
    return true;
}

/**
 * The painting `key` drawn with wind, filling `w`×`h` at the top left, or null without WebGL
 * (the plain picture is then left to the caller). Call `update(delta)` every frame.
 */
export function windyPainting(
    scene: Phaser.Scene,
    key: string,
    w: number,
    h: number,
    areas: WindAreas,
    depth: number,
): { update: (delta: number) => void } | null {
    if (scene.sys.renderer.type !== Phaser.WEBGL || !scene.textures.exists(key)) return null;
    if (!buildWeights(scene, key, areas)) return null;
    const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
    let elapsed = 0;
    scene.add.shader({
        name: 'map-wind',
        fragmentSource: FRAGMENT,
        setupUniforms: (set: (name: string, value: unknown) => void) => {
            set('uPainting', 0);
            set('uWeights', 1);
            set('uSize', [source.width, source.height]);
            set('uTime', (elapsed / 1000) % 3600);
        },
    }, 0, 0, w, h, [key, WEIGHTS]).setOrigin(0, 0).setDepth(depth);
    return { update: (delta) => (elapsed += delta) };
}
