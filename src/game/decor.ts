import * as Phaser from 'phaser';
import type { ZoneLookId } from './levels';
import { ChainPainter, chainScale, hasChainArt, linkStep, Pendulum, plateDrop, Rope } from './chains';
import { ATLAS, SpritePool } from './assets';
import { ensureSoft } from './motion';
import { ORIGIN_X, ORIGIN_Y, TILE, W } from './theme';

/**
 * Living decor beside the board: each zone's props stand at the foot of the margins and hang from
 * their top, each playing its own quiet loop (a dripping barrel, a guttering candle, a swaying
 * chain). Decor is the room, not the puzzle: it sits outside the board, a little darker and
 * cooler than the pieces, so nothing of it reads as a piece or a trap.
 *
 * The sheets are 192x192 cells, 4 columns, 8 frames: standing props
 * on the bottom edge, hanging ones from the top edge, the corner web from the top-left corner.
 * Their eight frames were each painted anew, so played in a loop the props shimmered and boiled
 * instead of moving: only frame 0 is shown, still, and each prop gets its own life by code (LIFE):
 * a candle's flame flickers and breathes light, a valve lets off steam, a can drips, roots and
 * sausages swing on their tops, glass glints, mushrooms let spores go, a flour sack puffs.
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
/** Drawn size of a 192 cell in game pixels; the margins beside the board are 112 wide. */
const SIZE = 104;
/** Pushes decor back: darker and a touch cooler than the pieces, whose brass is the player's colour. */
const TINT = 0xa9a3bb;
/** A candle flame's light. */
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

/** A prop's own life, in its 192 cell (source px). */
type Life =
    | { kind: 'swing'; pivot: [number, number]; reach: number }
    | { kind: 'flame'; at: [number, number] }
    | { kind: 'steam'; at: [number, number] }
    | { kind: 'drip'; at: [number, number]; color: number; every: [number, number] }
    | { kind: 'glint'; box: [number, number, number, number]; every: [number, number] }
    | { kind: 'spores'; box: [number, number, number, number] }
    | { kind: 'puff'; at: [number, number]; every: [number, number] };

const LIFE: Partial<Record<DecorSheet, Life[]>> = {
    'candle-anim': [{ kind: 'flame', at: [86, 70] }],
    'steam-valve': [{ kind: 'steam', at: [145, 55] }],
    'watering-can': [{ kind: 'drip', at: [27, 114], color: 0xa9cde0, every: [2600, 5200] }],
    oilcan: [{ kind: 'drip', at: [164, 125], color: 0x4a3f28, every: [3800, 7600] }],
    'bottles-anim': [{ kind: 'glint', box: [32, 96, 164, 178], every: [2200, 4800] }],
    'jam-jars': [{ kind: 'glint', box: [32, 126, 164, 184], every: [2600, 5200] }],
    gauge: [{ kind: 'glint', box: [70, 50, 122, 100], every: [3000, 6000] }],
    'cobweb-corner-anim': [{ kind: 'glint', box: [12, 8, 138, 108], every: [3500, 7000] }],
    mushrooms: [{ kind: 'spores', box: [50, 42, 150, 70] }],
    'flour-sack': [{ kind: 'puff', at: [94, 58], every: [4500, 9000] }],
    roots: [{ kind: 'swing', pivot: [100, 0], reach: 60 }],
    sausages: [{ kind: 'swing', pivot: [114, 8], reach: 50 }],
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Props drawn from still parts instead of their sheet's first frame, so the
 * part that moves really moves: gears turn and mesh, a candle's flame flickers from its foot, a
 * gauge's needle trembles and jumps, a valve's wheel turns as steam bursts, flowers sway. Each part
 * is on the 192 cell at its place in frame 0; `pivot` is the point it turns about. The flowers go
 * between the pot and the pot's front (`cropFrom`: the front's rows), so their stems stay in it.
 */
type PartMove = 'still' | 'gear-big' | 'gear-small' | 'flame' | 'needle' | 'wheel' | 'bouquet';
const PARTS: Partial<Record<DecorSheet, Array<{ file: string; pivot: [number, number]; move: PartMove; cropFrom?: number }>>> = {
    'gears-anim': [
        { file: 'gears-frame', pivot: [76.5, 120.7], move: 'still' },
        { file: 'gear-big', pivot: [76.5, 120.7], move: 'gear-big' },
        { file: 'gear-small', pivot: [145.7, 155.2], move: 'gear-small' },
    ],
    'candle-anim': [
        { file: 'candle-stick', pivot: [85.5, 91.7], move: 'still' },
        { file: 'candle-flame', pivot: [85.5, 91.7], move: 'flame' },
    ],
    gauge: [
        { file: 'gauge-body', pivot: [94, 76], move: 'still' },
        { file: 'gauge-needle', pivot: [94, 76], move: 'needle' },
    ],
    'steam-valve': [
        { file: 'valve-pipe', pivot: [84.3, 125.8], move: 'still' },
        { file: 'valve-wheel', pivot: [84.3, 125.8], move: 'wheel' },
    ],
    flowerpot: [
        { file: 'flowerpot-pot', pivot: [97.5, 132.7], move: 'still' },
        { file: 'flowerpot-flowers', pivot: [97.5, 132.7], move: 'bouquet' },
        { file: 'flowerpot-pot', pivot: [97.5, 132.7], move: 'still', cropFrom: 138 },
    ],
};
const partKey = (file: string) => `decor-part-${file}`;
/** The big gear turns this fast (rad/s); the small one, with 6 teeth to its 10, 10/6 as fast back. */
const GEAR_SPEED = 0.45;
/** The gauge's needle rests 26° right of straight up (its frame 0). */
const NEEDLE_REST = (26 * Math.PI) / 180;

interface Part {
    image: Phaser.GameObjects.Image;
    move: PartMove;
    /** For the needle and the wheel: when the next jump or turn starts, and when this one did. */
    next: number;
    since: number;
}

/** A drop, a spore, a puff of steam or flour, or a glint, alive for a while. */
interface Mote {
    kind: 'drop' | 'spore' | 'steam' | 'puff' | 'glint';
    x: number; y: number; vx: number; vy: number;
    age: number; life: number; size: number; color: number; floor: number;
}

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
    const files = new Set(Object.values(PARTS).flatMap((parts) => parts.map((part) => part.file)));
    for (const file of files) scene.load.image(partKey(file), `assets/decor/parts/${file}.png`);
}

/** Small stable number from a level name, so each level always gets the same props. */
function seedOf(text: string): number {
    let h = 7;
    for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
}

export class DecorView {
    private props: Array<{
        image: Phaser.GameObjects.Image;
        light: Phaser.GameObjects.Image | null;
        flame: Phaser.GameObjects.Image | null;
        swing: Pendulum | null;
        x: number;
        flip: boolean;
        scale: number;
        parts: Part[];
        lives: Array<{ life: Life; next: number }>;
        /** Where a point of its cell is on screen now. */
        at: (sx: number, sy: number) => { x: number; y: number };
    }> = [];
    private motes: Mote[] = [];
    private dots: Phaser.GameObjects.Graphics;
    private soft: SpritePool;
    private shine: SpritePool;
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
        this.dots = scene.add.graphics().setDepth(depth + 0.02);
        this.soft = new SpritePool(scene, depth + 0.03);
        this.shine = new SpritePool(scene, depth + 0.04);
        const softKey = ensureSoft(scene);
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
            const k = SIZE / CELL;
            const lives = LIFE[sheet] ?? [];
            const swing = lives.find((life) => life.kind === 'swing');
            // The cell's left edge and top on screen (mirrored on the right margin).
            const ox = corner ? (flip ? at - CELL * k : at) : at - (CELL / 2) * k;
            const oyTop = oy === 1 ? y - CELL * k : y;
            const place0 = (sx: number, sy: number) => ({ x: flip ? ox + (CELL - sx) * k : ox + sx * k, y: oyTop + sy * k });
            const image = scene.add.image(at, y, key(sheet), 0).setOrigin(corner ? (flip ? 1 : 0) : 0.5, oy).setDepth(depth).setScale(k).setTint(TINT).setFlipX(flip);
            let pendulum: Pendulum | null = null;
            if (swing?.kind === 'swing') {
                // A hanging prop swings on its top: the picture turns about that point.
                const pivot = place0(swing.pivot[0], swing.pivot[1]);
                image.setOrigin((flip ? CELL - swing.pivot[0] : swing.pivot[0]) / CELL, swing.pivot[1] / CELL).setPosition(pivot.x, pivot.y);
                pendulum = new Pendulum(swing.reach * k, 1.2, seed + this.props.length);
            }
            const flameLife = lives.find((life) => life.kind === 'flame');
            const flameAt = flameLife?.kind === 'flame' ? place0(flameLife.at[0], flameLife.at[1]) : null;
            const light = flameAt
                ? scene.add.image(flameAt.x, flameAt.y + 0.1 * SIZE, softKey).setBlendMode(Phaser.BlendModes.ADD).setTint(FLAME_LIGHT).setScale((SIZE * 1.2) / 64).setDepth(depth + 0.01)
                : null;
            const partsDef = PARTS[sheet];
            const pieces: Part[] = [];
            if (partsDef && partsDef.every((part) => scene.textures.exists(partKey(part.file)))) {
                image.setVisible(false);
                partsDef.forEach((part, n) => {
                    const p = place0(part.pivot[0], part.pivot[1]);
                    const piece = scene.add.image(p.x, p.y, partKey(part.file))
                        .setOrigin((flip ? CELL - part.pivot[0] : part.pivot[0]) / CELL, part.pivot[1] / CELL)
                        .setScale(k).setTint(TINT).setFlipX(flip).setDepth(depth + n * 0.001);
                    if (part.cropFrom) piece.setCrop(0, part.cropFrom, CELL, CELL - part.cropFrom);
                    pieces.push({ image: piece, move: part.move, next: rnd(2000, 5000), since: -1e9 });
                });
            }
            // Without its own flame picture a candle gets a soft hot core over the painted flame.
            const flame = flameAt && pieces.length === 0
                ? scene.add.image(flameAt.x, flameAt.y, softKey).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd37a).setScale(14 / 64, 20 / 64).setDepth(depth + 0.015)
                : null;
            this.props.push({
                image, light, flame, swing: pendulum, x: at, flip, scale: k, parts: pieces,
                lives: lives.filter((life) => life.kind !== 'swing' && life.kind !== 'flame').map((life) => ({ life, next: rnd(400, 2500) })),
                at: place0,
            });
        };
        const stand = set.stand;
        const hang = set.hang;
        place(stand[seed % stand.length], left, foot, 1, false);
        place(stand[(seed + 1 + (seed >>> 3) % (stand.length - 1)) % stand.length], right, foot, 1, true);
        place(hang[seed % hang.length], left, ORIGIN_Y, 0, false);
        place(hang[(seed + 1) % hang.length], right, ORIGIN_Y, 0, true);
    }

    /**
     * A jolt at x (game px) of strength 0..1: hanging things swing away from it, less the farther
     * they are.
     */
    nudge(x: number, strength: number) {
        for (const prop of this.props) {
            if (!prop.swing) continue;
            const away = Math.sign(prop.x - x) || 1;
            prop.swing.push(away * strength * Math.max(0.3, 1 - Math.abs(prop.x - x) / 1400) * 1.1);
        }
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
            if (prop.swing) {
                prop.swing.step(ms, 0.5);
                prop.image.setRotation(prop.swing.angle);
            }
            // The flame gutters: its light breathes, and a hot core flickers over the painted flame.
            const flicker = Math.sin(s * 2.1 + i) * 0.5 + Math.sin(s * 6.3 + i * 2) * 0.3 + Math.sin(s * 13.7 + i) * 0.2;
            prop.light?.setAlpha(0.17 + 0.07 * flicker);
            prop.flame?.setAlpha(0.5 + 0.18 * flicker).setScale((13 + 1.5 * flicker) / 64, (19 + 3 * Math.sin(s * 9.1 + i)) / 64);
            this.moveParts(prop, s, i, elapsed);
            for (const live of prop.lives) {
                live.next -= ms;
                if (live.next > 0) continue;
                this.spawn(prop, live.life);
                const every = 'every' in live.life ? live.life.every : live.life.kind === 'steam' ? [380, 650] : [700, 1400];
                live.next = rnd(every[0], every[1]);
            }
        });
        this.drawMotes(ms);
    }

    /** The moving parts of a prop built from parts (PARTS). */
    private moveParts(prop: DecorView['props'][number], s: number, i: number, elapsed: number) {
        const turn = prop.flip ? -1 : 1;
        const k = prop.scale;
        for (const part of prop.parts) {
            switch (part.move) {
                case 'gear-big':
                    part.image.setRotation(turn * s * GEAR_SPEED);
                    break;
                case 'gear-small':
                    part.image.setRotation((-turn * s * GEAR_SPEED * 10) / 6);
                    break;
                case 'flame': {
                    // The flame leans, stretches and gutters from its foot on the wick.
                    const lean = 0.07 * Math.sin(s * 2.3 + i) + 0.03 * Math.sin(s * 7.1 + i * 2);
                    const tall = 1 + 0.07 * Math.sin(s * 5.3 + i) + 0.05 * Math.sin(s * 11.7 + 1);
                    part.image.setRotation(turn * lean).setScale(k * (1 - 0.04 * Math.sin(s * 5.3 + i)), k * tall);
                    break;
                }
                case 'needle': {
                    // It trembles at rest; now and then the pressure kicks it up and it sinks back.
                    if (elapsed >= part.next) {
                        part.since = elapsed;
                        part.next = elapsed + rnd(4500, 9000);
                    }
                    const u = (elapsed - part.since) / 1000;
                    const kick = u >= 0 && u < 3 ? 0.55 * (1 - Math.exp(-u * 9)) * Math.exp(-u * 1.6) * (1 + 0.15 * Math.sin(u * 14)) : 0;
                    part.image.setRotation(turn * (NEEDLE_REST + 0.025 * Math.sin(s * 17 + i) + 0.012 * Math.sin(s * 29) + kick));
                    break;
                }
                case 'wheel': {
                    // Every few seconds the wheel turns a quarter and the steam bursts out.
                    if (elapsed >= part.next) {
                        part.since = elapsed;
                        part.next = elapsed + rnd(5000, 8500);
                        for (const live of prop.lives) if (live.life.kind === 'steam') live.next = 350;
                        part.image.setData('turns', ((part.image.getData('turns') as number | undefined) ?? 0) + 1);
                    }
                    const u = Math.min(1, Math.max(0, (elapsed - part.since) / 900));
                    const eased = u * u * (3 - 2 * u);
                    const turns = (part.image.getData('turns') as number | undefined) ?? 0;
                    part.image.setRotation(turn * (Math.PI / 2) * (turns - 1 + eased));
                    if (u < 1 && u > 0.35) for (const live of prop.lives) if (live.life.kind === 'steam') live.next = Math.min(live.next, 120);
                    break;
                }
                case 'bouquet':
                    part.image.setRotation(turn * (0.035 * Math.sin(s * 1.25 + i) + 0.012 * Math.sin(s * 3.3 + i * 2)));
                    break;
            }
        }
    }

    private spawn(prop: DecorView['props'][number], life: Life) {
        const foot = ORIGIN_Y + 12 * TILE;
        const inBox = (box: [number, number, number, number]) => prop.at(rnd(box[0], box[2]), rnd(box[1], box[3]));
        switch (life.kind) {
            case 'drip': {
                const p = prop.at(life.at[0], life.at[1]);
                this.motes.push({ kind: 'drop', x: p.x, y: p.y, vx: 0, vy: 0, age: 0, life: 2200, size: 2.3, color: life.color, floor: foot });
                break;
            }
            case 'steam': {
                const p = prop.at(life.at[0], life.at[1]);
                this.motes.push({ kind: 'steam', x: p.x, y: p.y, vx: rnd(-4, 4), vy: rnd(-22, -14), age: 0, life: rnd(1800, 2600), size: rnd(9, 12), color: 0xeef3f8, floor: 0 });
                break;
            }
            case 'glint': {
                const p = inBox(life.box);
                this.motes.push({ kind: 'glint', x: p.x, y: p.y, vx: 0, vy: 0, age: 0, life: 420, size: rnd(8, 11), color: 0xffffff, floor: 0 });
                break;
            }
            case 'spores': {
                const p = inBox(life.box);
                this.motes.push({ kind: 'spore', x: p.x, y: p.y, vx: rnd(-3, 3), vy: rnd(-9, -5), age: 0, life: rnd(2200, 3200), size: rnd(0.8, 1.3), color: 0xd9f0c2, floor: 0 });
                break;
            }
            case 'puff': {
                const p = prop.at(life.at[0], life.at[1]);
                for (let n = 0; n < 3; n++) {
                    this.motes.push({ kind: 'puff', x: p.x + rnd(-3, 3), y: p.y, vx: rnd(-6, 6), vy: rnd(-10, -5), age: 0, life: rnd(1100, 1600), size: rnd(4, 6), color: 0xf1eadb, floor: 0 });
                }
                break;
            }
        }
    }

    private drawMotes(ms: number) {
        const dt = Math.min(ms, 50) / 1000;
        const g = this.dots;
        g.clear();
        this.soft.begin();
        this.shine.begin();
        const glint = this.dots.scene.textures.get(ATLAS).has('fx-glint-5');
        for (const m of this.motes) {
            m.age += ms;
            const k = m.age / m.life;
            if (m.kind === 'drop') {
                // It swells at the spout for a moment, then falls and splashes at the foot.
                if (m.age < 600) {
                    g.fillStyle(m.color, 0.85);
                    g.fillEllipse(m.x, m.y + m.age / 300, m.size * (0.6 + m.age / 1000), m.size * (0.8 + m.age / 600));
                    continue;
                }
                if (m.y < m.floor - 1) {
                    m.vy += 700 * dt;
                    m.y = Math.min(m.floor - 1, m.y + m.vy * dt);
                    g.fillStyle(m.color, 0.85);
                    g.fillEllipse(m.x, m.y, m.size, m.size * 1.6);
                    if (m.y >= m.floor - 1) m.age = Math.max(m.age, m.life - 300);
                } else {
                    const u = Math.max(0, 1 - (m.life - m.age) / 300);
                    g.fillStyle(m.color, 0.6 * (1 - u));
                    g.fillCircle(m.x - 2 - u * 3, m.floor - 1 - u * 2, 0.9);
                    g.fillCircle(m.x + 2 + u * 3, m.floor - 1 - u * 2, 0.9);
                }
                continue;
            }
            m.x += m.vx * dt + (m.kind === 'steam' || m.kind === 'spore' ? Math.sin(m.age / 400 + m.y) * 4 * dt : 0);
            m.y += m.vy * dt;
            if (m.kind === 'spore') {
                g.fillStyle(m.color, 0.55 * Math.sin(Math.PI * k));
                g.fillCircle(m.x, m.y, m.size);
            } else if (m.kind === 'steam' || m.kind === 'puff') {
                const image = this.soft.take(ensureSoft(this.dots.scene));
                const grow = m.kind === 'steam' ? 1 + k * 2.2 : 1 + k * 1.4;
                image.setPosition(m.x, m.y).setScale((m.size * grow) / 32).setTint(m.color)
                    .setAlpha((m.kind === 'steam' ? 0.95 : 0.6) * Math.min(1, k * 5) * (1 - k));
            } else if (m.kind === 'glint' && glint) {
                const image = this.shine.take(`fx-glint-${Math.min(5, Math.floor(k * 6))}`);
                image.setPosition(m.x, m.y).setScale(m.size / image.frame.realWidth).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.95);
            }
        }
        this.motes = this.motes.filter((m) => m.age < m.life);
        this.soft.end();
        this.shine.end();
    }
}
