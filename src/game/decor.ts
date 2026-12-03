import * as Phaser from 'phaser';
import type { ZoneLookId } from './levels';
import { ChainPainter, chainScale, hasChainArt, linkStep, Pendulum, plateDrop, Rope } from './chains';
import { Blend, ensureSoft } from './motion';
import { ORIGIN_X, ORIGIN_Y, TILE, W } from './theme';

/**
 * Living decor beside the board: each zone's props stand at the foot of the margins and hang from
 * their top, each playing its own quiet loop (a dripping barrel, a guttering candle, a swaying
 * chain). Decor is the room, not the puzzle: it sits outside the board, a little darker and
 * cooler than the pieces, so nothing of it reads as a piece or a trap.
 *
 * The sheets are 192x192 cells, 4 columns, 8 frames: standing props
 * on the bottom edge, hanging ones from the top edge, the corner web from the top-left corner.
 * Neighbouring frames flow into each other, so the eight-frame loops play smoothly; a candle's flame
 * also breathes a soft warm light round it.
 *
 * The chain with its hook and the horseshoe on its nail are built from still parts instead and
 * swing by code (chains.ts): the old eight-frame sheets bent them instead of swinging them. They
 * answer the room: a slab crashing down, a spring or catapult throwing, a fan's gust sets them going.
 */

const SHEETS = [
    'barrel-anim', 'bottles-anim', 'candle-anim', 'chain-anim', 'cobweb-corner-anim', 'crates-anim',
    'gears-anim', 'hay-pile-anim', 'watering-can', 'flowerpot', 'horseshoe', 'pitchfork', 'roots',
    'mushrooms', 'sausages', 'jam-jars', 'flour-sack', 'gauge', 'oilcan', 'steam-valve',
] as const;
type DecorSheet = (typeof SHEETS)[number];

const CELL = 192;
const FRAMES = 8;
const FRAME_MS = 133;
/** Drawn size of a 192 cell in game pixels; the margins beside the board are 112 wide. */
const SIZE = 104;
/** Pushes decor back: darker and a touch cooler than the pieces, whose brass is the player's colour. */
const TINT = 0xa9a3bb;
/** A candle's flame in its cell, from the foot of the prop (shares of SIZE), and its light. */
const FLAME = { dx: -0.05, up: 0.62 };
const FLAME_LIGHT = 0xffb347;
/** The hanging chain: link width and count, the hook's weight below its eye (source px). */
const CHAIN_WIDTH = 9;
const CHAIN_LINKS = 4;
const HOOK_WEIGHT = 470;
/** The horseshoe: game px per source px, the nail's drop below the margin's top, its weight's reach. */
const HORSESHOE_K = 0.058;
const NAIL_DROP = -2;
/**
 * The level screen's top signs («← уровни», «Подсказка») end 52 px down, right over the margins:
 * the chain's plate and the horseshoe's nail are fixed just behind their lower edge, so both hang
 * from the signs instead of from the open sky.
 */
const SIGN_BOTTOM = 52;
const HANG_FROM = SIGN_BOTTOM - 4;
const HORSESHOE_REACH = 40;

/** Something that swings in place of a sheet, and how a jolt from x reaches it. */
interface Swinger {
    x: number;
    nudge(dir: number, strength: number): void;
    step(ms: number): void;
    draw(painter: ChainPainter): void;
}

function hangingChain(x: number, top: number, seed: number): Swinger {
    const k = chainScale(CHAIN_WIDTH);
    const step = linkStep(k);
    const ring = top + plateDrop(k);
    const lengths = [...Array<number>(CHAIN_LINKS).fill(step), HOOK_WEIGHT * k];
    let y = ring;
    const points = [{ x, y }];
    for (const length of lengths) points.push({ x, y: (y += length) });
    const rope = new Rope(lengths, points, true);
    rope.pins.set(0, { x, y: ring });
    rope.keep = 0.6;
    // A breath of air, slow and different for each chain.
    rope.wind = (i, t) => 9 * (Math.sin(t * 0.7 + seed) + 0.6 * Math.sin(t * 1.9 + seed * 3)) * (i / lengths.length);
    return {
        x,
        nudge: (dir, strength) => rope.push(dir * strength * 110, -strength * 20),
        step: (ms) => rope.step(ms),
        draw: (painter) => {
            painter.plate(x, top, k);
            painter.chain(rope.x, rope.y, 0, CHAIN_LINKS, k, seed & 1);
            const last = CHAIN_LINKS;
            const rot = Math.atan2(-(rope.x[last + 1] - rope.x[last]), rope.y[last + 1] - rope.y[last]);
            painter.hook(rope.x[last], rope.y[last], rot, k);
        },
    };
}

function horseshoe(x: number, top: number, seed: number): Swinger {
    const swing = new Pendulum(HORSESHOE_REACH, 1.3, seed);
    return {
        x,
        nudge: (dir, strength) => swing.push(dir * strength * 1.4),
        step: (ms) => swing.step(ms, 0.6),
        draw: (painter) => painter.horseshoe(x, top + NAIL_DROP, swing.angle, HORSESHOE_K),
    };
}

/** Per zone look: props that stand at the foot of a margin, and props that hang from its top. */
const SETS: Record<ZoneLookId, { stand: DecorSheet[]; hang: DecorSheet[] }> = {
    yard: { stand: ['barrel-anim', 'watering-can', 'flowerpot', 'crates-anim'], hang: ['chain-anim', 'horseshoe'] },
    barn: { stand: ['pitchfork', 'hay-pile-anim', 'crates-anim', 'barrel-anim'], hang: ['horseshoe', 'chain-anim'] },
    cellar: { stand: ['bottles-anim', 'candle-anim', 'mushrooms', 'barrel-anim'], hang: ['roots', 'cobweb-corner-anim', 'chain-anim'] },
    pantry: { stand: ['jam-jars', 'flour-sack', 'bottles-anim', 'candle-anim'], hang: ['sausages', 'chain-anim'] },
    machines: { stand: ['gears-anim', 'gauge', 'oilcan', 'steam-valve'], hang: ['chain-anim', 'roots'] },
};

const key = (sheet: DecorSheet) => `decor-${sheet}`;

export function loadDecor(scene: Phaser.Scene) {
    for (const sheet of SHEETS) {
        scene.load.spritesheet(key(sheet), `assets/decor/decor-${sheet}.png`, { frameWidth: CELL, frameHeight: CELL });
    }
}

/** Small stable number from a level name, so each level always gets the same props. */
function seedOf(text: string): number {
    let h = 7;
    for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
}

export class DecorView {
    private props: Array<{ frames: Blend; phase: number; light: Phaser.GameObjects.Image | null }> = [];
    private swingers: Swinger[] = [];
    private painter: ChainPainter | null = null;
    private last = -1;

    constructor(scene: Phaser.Scene, look: ZoneLookId, levelName: string, depth = -5) {
        const set = SETS[look];
        const seed = seedOf(levelName);
        const left = ORIGIN_X / 2;
        const right = W - ORIGIN_X / 2;
        const foot = ORIGIN_Y + 12 * TILE;
        const parts = hasChainArt(scene);
        const place = (sheet: DecorSheet, x: number, y: number, oy: number, flip: boolean) => {
            if (parts && (sheet === 'chain-anim' || sheet === 'horseshoe')) {
                if (!this.painter) {
                    this.painter = new ChainPainter(scene, depth);
                    this.painter.tint = TINT;
                }
                this.swingers.push((sheet === 'horseshoe' ? horseshoe : hangingChain)(x, HANG_FROM, seed + this.swingers.length * 5));
                return;
            }
            if (!scene.textures.exists(key(sheet))) return;
            // The corner web is painted in its cell's top-left corner: it hangs from the margin's corner.
            const corner = sheet === 'cobweb-corner-anim';
            const at = corner ? x + (flip ? SIZE / 2 : -SIZE / 2) : x;
            const frames = new Blend(scene, at, y, key(sheet), FRAMES);
            frames.each((image) => image.setOrigin(corner ? (flip ? 1 : 0) : 0.5, oy).setDepth(depth).setScale(SIZE / CELL).setTint(TINT).setFlipX(flip));
            const light = sheet === 'candle-anim'
                ? scene.add.image(x + (flip ? -1 : 1) * FLAME.dx * SIZE, y - FLAME.up * SIZE, ensureSoft(scene))
                    .setBlendMode(Phaser.BlendModes.ADD).setTint(FLAME_LIGHT).setScale((SIZE * 1.2) / 64).setDepth(depth + 0.01)
                : null;
            this.props.push({ frames, phase: (seed + this.props.length * 3) % FRAMES, light });
        };
        const stand = set.stand;
        const hang = set.hang;
        place(stand[seed % stand.length], left, foot, 1, false);
        place(stand[(seed + 1 + (seed >> 3) % (stand.length - 1)) % stand.length], right, foot, 1, true);
        place(hang[seed % hang.length], left, ORIGIN_Y, 0, false);
        place(hang[(seed + 1) % hang.length], right, ORIGIN_Y, 0, true);
    }

    /**
     * A jolt at x (game px) of strength 0..1: hanging things swing away from it, less the farther
     * they are.
     */
    nudge(x: number, strength: number) {
        for (const swinger of this.swingers) {
            const away = Math.sign(swinger.x - x) || 1;
            const reach = Math.max(0.3, 1 - Math.abs(swinger.x - x) / 1400);
            swinger.nudge(away, strength * reach);
        }
    }

    /** `elapsed`: scene time, so the loops keep playing before «Пуск» and after the run. */
    update(elapsed: number) {
        const ms = this.last < 0 ? 16 : Math.max(0, elapsed - this.last);
        this.last = elapsed;
        if (this.painter) {
            this.painter.begin();
            for (const swinger of this.swingers) {
                swinger.step(ms);
                swinger.draw(this.painter);
            }
            this.painter.end();
        }
        const s = elapsed / 1000;
        this.props.forEach((prop, i) => {
            prop.frames.show(elapsed / FRAME_MS + prop.phase);
            prop.light?.setAlpha(0.16 + 0.07 * Math.sin(s * 2.1 + i) + 0.04 * Math.sin(s * 6.3 + i * 2));
        });
    }
}
