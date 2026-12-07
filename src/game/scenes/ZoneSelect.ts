import * as Phaser from 'phaser';
<<<<<<< HEAD
import { drawCrescent, drawStars, SKY } from '../art';
import { EventBus } from '../EventBus';
import { levelsIn, ZONES } from '../levels';
import { tone } from '../sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, MUTED_HEX, W, WHITE, WHITE_HEX } from '../theme';
import { createButton, onKey } from '../widgets';

export class ZoneSelect extends Phaser.Scene {
    private bg!: Phaser.GameObjects.Graphics;
    private borders!: Phaser.GameObjects.Graphics;
    private elapsed = 0;
    private leaving = false;
    private hoverId = 0;
    private cleared = new Set<number>();
=======
import { ATLAS } from '../assets';
import { EventBus } from '../EventBus';
import { levelsIn, totalStars, ZONES, type ZoneInfo } from '../levels';
import { windyPainting, type WindAreas } from '../map-wind';
import { approach, Blend, clamp01, diveInto, ensureSoft, everyFrame, outBack, settleFrom } from '../motion';
import type { StarMap } from '../progress';
import { play, playMusic } from '../sfx';
import { DISPLAY, FONT, GOLD_HEX, H, MUTED_HEX, W, WHITE_HEX } from '../theme';
import { createButton, onKey } from '../widgets';
import { zoneBefore, zoneOpen } from '../unlock';

/**
 * The chapters as a living map of the farm at night, laid out the way a
 * real farm is: the route starts at the gate and the well in front, crosses the yard past the barn
 * and the house (its cellar hatch and barred cellar window in the house's own footing, the pantry
 * built on), climbs the hill to the windmill and ends at the old shed by the woods. Eight round
 * clearings joined by a trail of paw prints, in play order; each holds a brass ring with the
 * chapter's own still picture (the rings do not move). The rest lives at the screen's own
 * rate: now and then a breath of wind runs through the leaves and crowns, the windmill turns, smoke
 * curls up from the chimney, lamps and windows breathe warm light, stars twinkle, fireflies drift
 * and a slow wave of light runs along the trail. The badges pop up one after another when the map opens; a chapter that has
 * just opened drops its padlock and its trail lights up.
 *
 * Pictures and their places come from map-motion.json, in the map's own pixels (1664x936).
 */

export const MAP = 'map-bg';
export const MAP_BASE = 'assets/map/';
const BASE = MAP_BASE;
const MAP_W = 1664;
/** Map pixels to world pixels: the map fills the 1280x720 view. */
const K = W / MAP_W;
/** The ring drawn over a clearing (map pixels), and the shares the badge sheets were painted at. */
const RING = 150;
const SHEET_CELL = 256;
const SHEET_RING = 241;
const SHEET_PICTURE = 190;
const BADGE_FRAMES = 8;
const LOCK_FRAMES = 12;
const LOCK_FRAME_MS = 42;
const PRINT_FRAME_MS = 42;
const PRINT_STAGGER_MS = 70;
/** Badges pop up one after another when the map opens from the menu. */
const POP_DELAY_MS = 120;
const POP_STAGGER_MS = 70;
const POP_MS = 520;
/** The camera flies into a chapter's badge, and comes back out of it. */
const DIVE_MS = 560;
const SETTLE_MS = 460;
const BACK_FROM = 2.2;
/** Chapters whose opening has been shown on the map (the padlock dropping), kept between visits. */
const SEEN_KEY = 'rats.map.opened';
/** The chapter last entered: the way back to the map comes out of its badge. */
const FROM_KEY = 'mapFrom';

const BADGES = ['tutorial', 'yard', 'yard-traps', 'cellar', 'cellar-traps', 'trials', 'machines', 'nightmare'];
/**
 * Every badge's picture stays still: first the
 * windmill's turning sails were too busy, then the others' loops too.
 */
/** Paw prints of the trail between two badges: this far apart along the way, and this far off its line. */
const PRINT_STEP = 30;
const PRINT_SIDE = 6;
/** Prints are drawn this big (map pixels), so each reads as a paw and not a dot. */
const PRINT_SIZE = 34;
/** A print not lit yet is a faint mark trodden into the ground. */
const PRINT_TINT = 0xcdb89a;
const PRINT_DIM = 0.42;

/** Where the painting's foliage is (map pixels): bushes, ivy and ferns flutter, crowns sway. */
export const WIND: WindAreas = {
    crowns: [
        // The big tree at the top left, the treeline behind the house, the trees round the windmill.
        { x: 0, y: 0, w: 640, h: 150 },
        { x: 0, y: 150, w: 120, h: 190 },
        { x: 140, y: 100, w: 130, h: 70 },
        { x: 560, y: 110, w: 700, h: 120 },
        { x: 1150, y: 80, w: 260, h: 150 },
        { x: 1590, y: 150, w: 74, h: 90 },
    ],
    leaves: [
        // Bushes on the left and under the well, ivy and flowers on the house, the garden, the hill
        // grass, and the ferns along the bottom and the right edge.
        { x: 0, y: 330, w: 110, h: 170 },
        { x: 0, y: 500, w: 60, h: 220 },
        { x: 625, y: 320, w: 75, h: 170 },
        { x: 770, y: 420, w: 60, h: 110 },
        { x: 940, y: 410, w: 50, h: 100 },
        { x: 1060, y: 280, w: 80, h: 130 },
        { x: 215, y: 600, w: 250, h: 120 },
        { x: 1160, y: 250, w: 280, h: 70 },
        { x: 0, y: 800, w: 360, h: 136 },
        { x: 1080, y: 820, w: 584, h: 116 },
        { x: 1540, y: 540, w: 124, h: 300 },
    ],
};

type Range = [number, number];
interface Sheet { file: string; cell: [number, number]; frames: number; columns: number }
interface Placed { x: number; y: number; width?: number; height?: number; origin?: [number, number]; phase?: number }
interface Light extends Placed {
    type: 'lamp' | 'window';
    periodSeconds?: number;
    /** The warm patch of ground or wall the light falls on. */
    pool?: { x: number; y: number; width: number; height: number };
}
interface Smoke extends Sheet {
    emitters: Array<{ x: number; y: number }>;
    meanSpawnIntervalMs: number;
    lifeMs: Range;
    startDiameterPx: Range;
    endDiameterPx: Range;
    risePx: Range;
    driftRightPx: Range;
    peakAlpha: number;
    curlDegrees: Range;
    /** Puffs are born this far inside the chimney's mouth, so they rise out of it. */
    depthPx: number;
}
type Label = 'below' | 'above' | 'right' | 'left';
interface MotionData {
    /** Each badge stands by the thing its picture shows; its name goes where there is room. */
    chapters: Array<{ index: number; x: number; y: number; diameter: number; label?: Label }>;
    layers: {
        windmill: { file: string; instances: Placed[]; degreesPerSecond: number };
        smoke: Smoke;
        lanterns: Sheet & { instances: Light[] };
        stars: { instances: Array<{ x: number; y: number; phase: number; periodSeconds: number; size: number; peakAlpha: number }> };
        fireflies: Sheet & { size: number; curves: Array<{ x: number; y: number; radiusX: number; radiusY: number; periodSeconds: number; phase: number }> };
        path: Sheet & { size: number };
    };
}

/** The painted wisps are drawn this much bigger than the puff they stand for (they fill most of a cell). */
const WISP_CELL = 1.3;
const between = ([from, to]: Range) => from + Math.random() * (to - from);

type Tick = (t: number, delta: number) => void;

function seenOpened(): Set<number> {
    try {
        const list: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
        return new Set(Array.isArray(list) ? list.filter((n): n is number => typeof n === 'number') : []);
    } catch {
        return new Set();
    }
}

export class ZoneSelect extends Phaser.Scene {
    private leaving = false;
    private notice!: Phaser.GameObjects.Text;
    private ticks: Tick[] = [];
    /** Chapters opened since the last visit to the map: their padlock drops and their trail lights up. */
    private fresh = new Set<number>();
    private spots: Array<{ x: number; y: number }> = [];
    private hover = -1;
    private clock = 0;
    /** Badges pop up on the way in from the menu; back from a chapter they are simply there. */
    private popIn = true;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

    constructor() {
        super('ZoneSelect');
    }

<<<<<<< HEAD
    create() {
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(240, 0, 0, 0);
        this.leaving = false;
        this.hoverId = 0;
        this.cleared = new Set<number>((this.registry.get('cleared') as number[] | undefined) ?? []);
        this.bg = this.add.graphics().setDepth(0);
        this.borders = this.add.graphics().setDepth(3);

        const title = this.add.text(W / 2, 118, 'ЗОНЫ', {
            fontFamily: DISPLAY,
            fontSize: '42px',
            color: GOLD_HEX,
        }).setOrigin(0.5).setDepth(6);
        title.setResolution(2);
        title.setLetterSpacing(6);

        createButton(this, 118, 48, 160, 40, '← меню', () => this.leave(), { fontSize: 18, depth: 6 });

        const cardW = 460;
        const cardH = 280;
        const gap = 48;
        const left0 = (W - (cardW * 2 + gap)) / 2;
        const top = 210;

        ZONES.forEach((zone, index) => {
            const left = left0 + index * (cardW + gap);
            const cx = left + cardW / 2;
            const levels = levelsIn(zone.id);
            const done = levels.filter((level) => this.cleared.has(level.id)).length;

            const head = this.add.text(cx, top + 78, `ЗОНА ${zone.id}`, {
                fontFamily: DISPLAY,
                fontSize: '28px',
                color: GOLD_HEX,
            }).setOrigin(0.5).setDepth(4);
            head.setResolution(2);
            head.setLetterSpacing(3);

            const name = this.add.text(cx, top + 128, zone.name.toUpperCase(), {
                fontFamily: DISPLAY,
                fontSize: '36px',
                color: WHITE_HEX,
            }).setOrigin(0.5).setDepth(4);
            name.setResolution(2);
            name.setLetterSpacing(2);

            const progress = this.add.text(cx, top + 188, `${done} / ${levels.length}`, {
                fontFamily: FONT,
                fontSize: '18px',
                color: MUTED_HEX,
                fontStyle: 'bold',
            }).setOrigin(0.5).setDepth(4);
            progress.setResolution(2);

            const hit = this.add.zone(cx, top + cardH / 2, cardW, cardH)
                .setInteractive({ useHandCursor: true })
                .setDepth(5);
            hit.on('pointerover', () => {
                this.hoverId = zone.id;
                this.paint(left0, top, cardW, cardH, gap);
            });
            hit.on('pointerout', () => {
                if (this.hoverId === zone.id) this.hoverId = 0;
                this.paint(left0, top, cardW, cardH, gap);
            });
            hit.on('pointerup', () => this.open(zone.id));
        });

        this.paint(left0, top, cardW, cardH, gap);

        this.add.text(W / 2, H - 48, 'подвал злее двора · на каждом уровне одна живая сборка', {
            fontFamily: FONT,
            fontSize: '15px',
            color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.75).setDepth(4);
=======
    preload() {
        // The painting itself comes with Boot (its wind is worked out there); the rest on first visit.
        if (this.textures.exists('badge-0')) return;
        if (!this.textures.exists(MAP)) this.load.image(MAP, `${BASE}bg-map.jpg`);
        this.load.json('map-motion', `${BASE}map-motion.json`);
        const sheet = (key: string, file: string, w: number, h: number) => this.load.spritesheet(key, `${BASE}${file}`, { frameWidth: w, frameHeight: h });
        this.load.image('map-rotor', `${BASE}map-rotor.png`);
        sheet('map-smoke', 'map-smoke.png', 128, 128);
        sheet('map-lantern-glow', 'map-lantern-glow.png', 96, 96);
        sheet('map-path-glow', 'map-path-glow.png', 48, 48);
        sheet('zone-lock-open', 'zone-lock-open.png', 192, 192);
        BADGES.forEach((name, i) => sheet(`badge-${i}`, `badge-${i + 1}-${name}.png`, SHEET_CELL, SHEET_CELL));
    }

    private open(zone: ZoneInfo): boolean {
        return zoneOpen(zone, (this.registry.get('stars') as StarMap | undefined) ?? {});
    }

    create() {
        playMusic('menu');
        this.cameras.main.setBackgroundColor('#000000');
        this.leaving = false;
        this.ticks = [];
        this.fresh = new Set();
        this.spots = [];
        this.hover = -1;
        this.clock = 0;
        ensureSoft(this);
        const from = this.registry.get(FROM_KEY) as number | undefined;
        this.registry.remove(FROM_KEY);
        this.popIn = from === undefined;
        const stars = (this.registry.get('stars') as StarMap | undefined) ?? {};
        const cleared = new Set<number>(Object.keys(stars).map(Number));
        const data = this.cache.json.get('map-motion') as MotionData | undefined;

        const wind = windyPainting(this, MAP, W, H, WIND, -10);
        if (wind) this.ticks.push((_t, delta) => wind.update(delta));
        else this.add.image(0, 0, MAP).setOrigin(0, 0).setDisplaySize(W, H).setDepth(-10);
        if (data) this.buildLayers(data);

        createButton(this, 118, 48, 160, 40, '← меню', () => this.leave(), { fontSize: 18, depth: 6, sound: null });
        createButton(this, W - 330, 48, 170, 40, 'Книга подвохов', () => this.go('TrapBook'), { fontSize: 16, depth: 6 });
        createButton(this, W - 140, 48, 170, 40, 'Лавка', () => this.go('Shop'), { fontSize: 18, depth: 6 });
        this.add.text(W / 2, 48, `★ ${totalStars(stars)}`, { fontFamily: FONT, fontSize: '22px', color: GOLD_HEX, fontStyle: 'bold' })
            .setOrigin(0.5).setDepth(6).setStroke('#120c08', 5);

        const seen = seenOpened();
        const firstVisit = seen.size === 0;
        const opened = ZONES.map((zone) => this.open(zone));
        const current = opened.lastIndexOf(true);
        ZONES.forEach((zone, index) => {
            const spot = data?.chapters.find((chapter) => chapter.index === index + 1);
            if (!spot) return;
            const fresh = opened[index] && !seen.has(zone.id) && !firstVisit && index > 0;
            this.spots[index] = { x: spot.x * K, y: spot.y * K };
            this.chapter(zone, index, spot.x * K, spot.y * K, spot.label ?? 'below', opened[index], fresh, index === current, cleared, stars);
            if (opened[index]) seen.add(zone.id);
        });
        try {
            localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
        } catch {
            // Storage full or blocked: the padlock simply drops again next time.
        }
        this.trail(opened);

        this.notice = this.add.text(W / 2, H - 30, '', {
            fontFamily: FONT, fontSize: '17px', color: WHITE_HEX, align: 'center',
        }).setOrigin(0.5).setDepth(8).setStroke('#120c08', 5);

        // Back from a chapter the view comes out of its badge; from the menu it fades in.
        const back = from !== undefined ? this.spots[ZONES.findIndex((zone) => zone.id === from)] : undefined;
        if (back) settleFrom(this, BACK_FROM, back.x, back.y, SETTLE_MS);
        else this.cameras.main.fadeIn(320, 0, 0, 0);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

        onKey(this, 'ESC', () => this.leave());
        EventBus.emit('current-scene-ready', this);
    }

<<<<<<< HEAD
    private paint(left0: number, top: number, cardW: number, cardH: number, gap: number) {
        const g = this.borders;
        g.clear();
        ZONES.forEach((zone, index) => {
            const left = left0 + index * (cardW + gap);
            const hot = this.hoverId === zone.id;
            g.lineStyle(2, hot ? GOLD : WHITE, 1);
            g.strokeRoundedRect(left, top, cardW, cardH, 6);
        });
    }

    private open(zoneId: number) {
        if (this.leaving) return;
        this.leaving = true;
        tone(560, 0.06);
        this.registry.set('zoneId', zoneId);
        this.cameras.main.fadeOut(160, 0, 0, 0);
        this.time.delayedCall(160, () => this.scene.start('LevelSelect'));
=======
    /** The map's moving parts, laid where map-motion.json puts them. */
    private buildLayers(data: MotionData) {
        const L = data.layers;
        const soft = ensureSoft(this);

        // The windmill: one painted rotor turned by code, smoothly, with the breeze swelling and
        // settling (clockwise, a full turn about every 12 seconds).
        for (const at of L.windmill.instances) {
            if (!this.textures.exists('map-rotor')) break;
            const [ox, oy] = at.origin ?? [0.5, 0.5];
            const w = (at.width ?? 218) * K;
            const h = (at.height ?? 218) * K;
            const rotor = this.add.image(at.x * K + (0.5 - ox) * w, at.y * K + (0.5 - oy) * h, 'map-rotor').setDisplaySize(w, h).setDepth(-9);
            const perSecond = Phaser.Math.DegToRad(L.windmill.degreesPerSecond);
            this.ticks.push((t) => {
                const s = t / 1000;
                rotor.setRotation(perSecond * (s + 0.35 * Math.sin(s * 0.5)));
            });
        }

        // Chimney smoke: painted wisps leave the chimney, grow, curl, drift with the wind and fade.
        if (this.textures.exists('map-smoke')) {
            for (const at of L.smoke.emitters) this.smoke(at.x, at.y + L.smoke.depthPx, L.smoke);
        }

        // Stars over the farm glint now and then, each in its own time.
        for (const star of L.stars.instances) {
            const size = (star.size * 2.4 * K) / 64;
            const glint = this.add.image(star.x * K, star.y * K, soft).setBlendMode(Phaser.BlendModes.ADD).setTint(0xdfe8ff).setDepth(-9.8).setAlpha(0);
            this.ticks.push((t) => {
                const u = (t / 1000 / star.periodSeconds + star.phase) % 1;
                const shine = Math.max(0, Math.sin(u * Math.PI * 2)) ** 3;
                glint.setAlpha(star.peakAlpha * shine).setScale(size * (0.7 + 0.5 * shine));
            });
        }

        // Lamps and windows: the painted glow flows frame to frame and breathes, a soft halo
        // round it flickers, and its light falls on a warm patch of ground or wall below.
        if (this.textures.exists('map-lantern-glow')) {
            L.lanterns.instances.forEach((at, n) => {
                const x = at.x * K;
                const y = at.y * K;
                const lamp = at.type === 'lamp';
                const size = Math.max(at.width ?? 64, at.height ?? 64) * K;
                const seed = n * 1.93 + at.x * 0.01;
                const period = at.periodSeconds ?? 3;
                const halo = this.add.image(x, y, soft).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffb04a).setDepth(-8.2).setScale((size * (lamp ? 3.2 : 2.4)) / 64);
                const pool = at.pool
                    ? this.add.image(at.pool.x * K, at.pool.y * K, soft).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a3c).setDepth(-8.3)
                        .setScale((at.pool.width * 1.6 * K) / 64, (at.pool.height * 1.6 * K) / 64)
                    : null;
                const glow = new Blend(this, x, y, 'map-lantern-glow', L.lanterns.frames, true);
                glow.each((s) => s.setOrigin(...(at.origin ?? [0.5, 0.5])).setDisplaySize((at.width ?? 64) * K, (at.height ?? 64) * K).setDepth(-8));
                const sx = glow.a.scaleX;
                const sy = glow.a.scaleY;
                this.ticks.push((t) => {
                    const s = t / 1000;
                    const flicker = 0.84 + 0.09 * Math.sin(s * 2.3 + seed) + 0.07 * Math.sin(s * 6.1 + seed * 3);
                    glow.alpha = flicker;
                    glow.show((s / period + (at.phase ?? 0)) * L.lanterns.frames);
                    const k = 1 + 0.04 * Math.sin(s * 1.7 + seed);
                    glow.each((p) => p.setScale(sx * k, sy * k));
                    halo.setAlpha((lamp ? 0.2 : 0.14) * flicker + 0.04 * Math.sin(s * 3.7 + seed));
                    pool?.setAlpha((lamp ? 0.12 : 0.08) * flicker);
                });
            });
        }

        // Fireflies wander round their loops, glowing up and dimming, two to each loop.
        L.fireflies.curves.forEach((curve, i) => {
            for (let j = 0; j < 2; j++) {
                const ph = curve.phase + j * 0.47;
                const seed = i * 1.37 + j * 2.11;
                const halo = this.add.image(0, 0, soft).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd36b).setScale(0.42).setDepth(-7);
                const core = this.add.image(0, 0, soft).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff5c8).setScale(0.12).setDepth(-7);
                this.ticks.push((t) => {
                    const s = t / 1000;
                    const a = (s / (curve.periodSeconds * 1.3) + ph) * Math.PI * 2;
                    const x = curve.x + Math.cos(a) * curve.radiusX + 14 * Math.sin(s * 0.7 + seed * 3);
                    const y = curve.y + Math.sin(a * 2) * curve.radiusY * 0.5 + 10 * Math.sin(s * 1.1 + seed);
                    const glow = Math.max(0, Math.sin(s * 1.3 + seed * 5)) ** 1.6;
                    halo.setPosition(x * K, y * K).setAlpha(0.15 + 0.6 * glow);
                    core.setPosition(x * K, y * K).setAlpha(0.3 + 0.7 * glow);
                });
            }
        });
    }

    /**
     * Smoke from the chimney top at (x, y), map pixels: a puff every so often, each a painted wisp
     * it keeps all its life, with its own life, size, rise, drift and curl.
     */
    private smoke(x: number, y: number, cfg: Smoke) {
        const every = cfg.meanSpawnIntervalMs;
        const count = Math.ceil(cfg.lifeMs[1] / every) + 1;
        const puffs = Array.from({ length: count }, (_, i) => ({
            image: this.add.image(0, 0, 'map-smoke', 0).setDepth(-9.5).setAlpha(0),
            born: -i * every,
            life: 0, from: 0, to: 0, rise: 0, drift: 0, curl: 0, sway: 0,
        }));
        type Puff = (typeof puffs)[number];
        const renew = (puff: Puff) => {
            puff.life = between(cfg.lifeMs);
            puff.from = between(cfg.startDiameterPx);
            puff.to = between(cfg.endDiameterPx);
            puff.rise = between(cfg.risePx);
            puff.drift = between(cfg.driftRightPx);
            puff.curl = Phaser.Math.DegToRad(between(cfg.curlDegrees));
            puff.sway = Math.random() * Math.PI * 2;
            puff.image.setFrame(Math.floor(Math.random() * cfg.frames)).setFlipX(Math.random() < 0.3);
        };
        puffs.forEach(renew);
        this.ticks.push((t) => {
            const s = t / 1000;
            for (const puff of puffs) {
                if (t - puff.born >= puff.life) {
                    puff.born += count * every;
                    renew(puff);
                }
                const u = (t - puff.born) / puff.life;
                if (u < 0) {
                    puff.image.setAlpha(0);
                    continue;
                }
                // Up and away to the right with the breeze, curling as it goes, growing as it thins.
                const rise = puff.rise * u ** 0.85;
                const drift = puff.drift * u ** 1.6 + 6 * Math.sin(s * 0.8 + puff.sway) * u;
                const size = (puff.from + (puff.to - puff.from) * u ** 0.8) * WISP_CELL * K;
                const alpha = cfg.peakAlpha * (1 - Math.exp(-28 * u)) * (1 - u) ** 1.45;
                puff.image.setPosition((x + drift) * K, (y - rise) * K)
                    .setDisplaySize(size, size)
                    .setRotation(puff.curl * u)
                    .setAlpha(alpha);
            }
        });
    }

    /**
     * The trail of paw prints from each badge to the next, along a gentle curve between their rings.
     * Every print is trodden faintly into the ground; the way to an open chapter glows, a slow wave
     * of light running along it, and the way to a chapter that has just opened lights up print by print.
     */
    private trail(opened: boolean[]) {
        if (!this.textures.exists('map-path-glow')) return;
        const size = PRINT_SIZE * K;
        const gap = (RING * K) / 2 + 8;
        let order = 0;
        let n = 0;
        for (let edge = 1; edge < this.spots.length; edge++) {
            const a = this.spots[edge - 1];
            const b = this.spots[edge];
            if (!a || !b) continue;
            const len = Math.hypot(b.x - a.x, b.y - a.y);
            // A quadratic curve sagging a little toward the front of the picture, where the open
            // ground is: the buildings stand behind the badges.
            let nx = -(b.y - a.y) / len;
            let ny = (b.x - a.x) / len;
            if (ny < 0) {
                nx = -nx;
                ny = -ny;
            }
            const bend = len * 0.14;
            const cx = (a.x + b.x) / 2 + nx * bend;
            const cy = (a.y + b.y) / 2 + ny * bend;
            const at = (t: number) => ({
                x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t ** 2 * b.x,
                y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t ** 2 * b.y,
            });
            const lit = opened[edge];
            const flashing = this.fresh.has(edge);
            let walked = PRINT_STEP * K;
            let side = 1;
            let last = at(0);
            for (let i = 1; i <= 200; i++) {
                const p = at(i / 200);
                walked += Math.hypot(p.x - last.x, p.y - last.y);
                const dx = p.x - last.x;
                const dy = p.y - last.y;
                last = p;
                if (walked < PRINT_STEP * K) continue;
                if (Math.hypot(p.x - a.x, p.y - a.y) < gap || Math.hypot(p.x - b.x, p.y - b.y) < gap) continue;
                walked = 0;
                side = -side;
                const d = Math.hypot(dx, dy) || 1;
                const x = p.x + (-dy / d) * PRINT_SIDE * K * side;
                const y = p.y + (dx / d) * PRINT_SIDE * K * side;
                const angle = Phaser.Math.RadToDeg(Math.atan2(dx, -dy));
                const k = n++;
                this.add.image(x, y, 'map-path-glow', 7).setDisplaySize(size, size).setAngle(angle).setTint(PRINT_TINT).setAlpha(PRINT_DIM).setDepth(-8.1);
                if (!lit) continue;
                const sprite = this.add.sprite(x, y, 'map-path-glow', 7).setDisplaySize(size, size).setAngle(angle).setDepth(-8);
                const lightAt = flashing ? 300 + order++ * PRINT_STAGGER_MS : -1e9;
                const appear = this.popIn ? 500 + k * 45 : -1e9;
                this.ticks.push((t) => {
                    const frame = Math.floor((t - lightAt) / PRINT_FRAME_MS);
                    sprite.setFrame(frame < 0 ? 0 : Math.min(7, frame)).setVisible(frame >= 0);
                    const wave = 0.5 + 0.5 * Math.sin((t / 1000) * 2.2 - k * 0.55);
                    sprite.setAlpha(clamp01((t - appear) / 220) * (0.55 + 0.45 * wave ** 2));
                });
            }
        }
    }

    private chapter(
        zone: ZoneInfo, index: number, x: number, y: number, label: Label, open: boolean, fresh: boolean, current: boolean,
        cleared: Set<number>, stars: StarMap,
    ) {
        const ringSize = RING * K;
        const pictureSize = (ringSize * SHEET_PICTURE) / SHEET_RING;
        const cellSize = (pictureSize * SHEET_CELL) / SHEET_PICTURE;
        const soft = ensureSoft(this);
        const group = this.add.container(x, y).setDepth(3);
        // The chapter to play next glows softly from under its ring.
        const glow = current ? this.add.image(0, 0, soft).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc75a).setScale((ringSize * 1.9) / 64) : null;
        if (glow) group.add(glow);
        const badge = new Blend(this, 0, 0, `badge-${index}`, BADGE_FRAMES);
        badge.each((s) => {
            s.setDisplaySize(cellSize, cellSize);
            if (!open) s.setTint(0x55505e);
        });
        group.add([badge.a, badge.b]);
        const ring = this.add.image(0, 0, ATLAS, 'zone-badge');
        ring.setScale(ringSize / Math.max(ring.frame.realWidth, ring.frame.realHeight));
        if (!open) ring.setTint(0x8a8494);
        group.add(ring);

        if (fresh) this.fresh.add(index);

        const lockSize = ringSize * 0.42;
        let dropping: Phaser.GameObjects.Sprite | null = null;
        if (!open && this.textures.get(ATLAS).has('zone-lock')) {
            const lock = this.add.image(0, 0, ATLAS, 'zone-lock');
            lock.setScale(lockSize / lock.frame.realHeight);
            group.add(lock);
        } else if (fresh && this.textures.exists('zone-lock-open')) {
            dropping = this.add.sprite(0, 0, 'zone-lock-open', 0).setDisplaySize(lockSize * 1.6, lockSize * 1.6);
            group.add(dropping);
        }

        const levels = levelsIn(zone.id);
        const done = levels.filter((level) => cleared.has(level.id)).length;
        const starCount = levels.reduce((sum, level) => sum + (stars[level.id] ?? 0), 0);
        // The name and the stars sit under the ring, or beside or over it where the picture is busy.
        const name = this.add.text(0, 0, zone.name, { fontFamily: DISPLAY, fontSize: '19px', color: open ? WHITE_HEX : MUTED_HEX })
            .setStroke('#120c08', 5);
        const score = open
            ? this.add.text(0, 0, `★ ${starCount} / ${levels.length * 3}`, { fontFamily: FONT, fontSize: '15px', color: GOLD_HEX, fontStyle: 'bold' })
                .setStroke('#120c08', 4)
            : null;
        const tall = score ? 44 : 22;
        const across = label === 'right' ? 0 : label === 'left' ? 1 : 0.5;
        const lx = label === 'right' ? ringSize / 2 + 6 : label === 'left' ? -ringSize / 2 - 6 : 0;
        const ly = label === 'below' ? ringSize / 2 + 4 : label === 'above' ? -ringSize / 2 - 4 - tall : -tall / 2;
        name.setOrigin(across, 0).setPosition(lx, ly);
        score?.setOrigin(across, 0).setPosition(lx, ly + 22);
        group.add(score ? [name, score] : [name]);

        const before = zoneBefore(zone);
        const hit = this.add.circle(x, y, ringSize / 2 + 6).setInteractive({ useHandCursor: true }).setDepth(6).setAlpha(0.001);
        hit.on('pointerover', () => {
            this.hover = index;
            this.notice.setText(open
                ? `${zone.label} · ${zone.name} — ${zone.blurb} · пройдено ${done} из ${levels.length}`
                : `${zone.label} · ${zone.name} — откроется после «${before?.name ?? ''}»${zone.supporter ? ' или с «Поддержать»' : ''}`);
        });
        hit.on('pointerout', () => {
            if (this.hover === index) this.hover = -1;
        });
        hit.on('pointerup', () => {
            if (open) {
                this.enter(zone.id, x, y);
                return;
            }
            play('ui-back');
            const left = before ? levelsIn(before.id).filter((level) => !cleared.has(level.id)).length : 0;
            this.notice.setText(`Откроется, когда будет пройдена «${before?.name ?? ''}»: осталось уровней — ${left}`);
        });

        let lift = 0;
        badge.show(0);
        const popAt = this.popIn ? POP_DELAY_MS + index * POP_STAGGER_MS : -1e9;
        this.ticks.push((t, delta) => {
            if (dropping) {
                const frame = Math.floor((t - 350) / LOCK_FRAME_MS);
                if (frame >= LOCK_FRAMES) dropping.setVisible(false);
                else dropping.setFrame(Math.max(0, frame));
            }
            // The ring under the pointer rises toward the player like a spring.
            lift = approach(lift, this.hover === index ? 1 : 0, delta, 260);
            const pop = outBack((t - popAt) / POP_MS);
            group.setScale((0.4 + 0.6 * pop) * (1 + 0.08 * lift));
            group.setAlpha(clamp01((t - popAt) / 260));
            group.setY(y - 3 * lift);
            glow?.setAlpha(0.24 + 0.2 * lift);
        });
    }

    update(_time: number, delta: number) {
        this.clock += delta;
        for (const tick of this.ticks) tick(this.clock, delta);
    }

    private enter(zoneId: number, x: number, y: number) {
        if (this.leaving) return;
        this.leaving = true;
        play('ui-select');
        this.registry.set('zoneId', zoneId);
        diveInto(this, x, y, () => this.scene.start('LevelSelect'), DIVE_MS);
    }

    private go(scene: string) {
        if (this.leaving) return;
        this.leaving = true;
        play('ui-select');
        this.fadeTo(scene);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    }

    private leave() {
        if (this.leaving) return;
        this.leaving = true;
<<<<<<< HEAD
        tone(420, 0.06);
        this.scene.start('MainMenu');
    }

    update(_time: number, delta: number) {
        this.elapsed += delta;
        this.bg.clear();
        drawStars(this.bg, SKY, this.elapsed / 1000);
        drawCrescent(this.bg, 1180, 78, 22);
    }
}
=======
        play('ui-back');
        this.fadeTo('MainMenu');
    }

    private fadeTo(scene: string) {
        let t = 0;
        this.cameras.main.fadeOut(220, 0, 0, 0);
        everyFrame(this, (delta) => {
            t += delta;
            if (t < 220) return false;
            this.scene.start(scene);
            return true;
        });
    }
}

/** LevelSelect calls this on its way back, so the map comes out of the chapter's badge. */
export function markMapReturn(scene: Phaser.Scene, zoneId: number) {
    scene.registry.set(FROM_KEY, zoneId);
}
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
