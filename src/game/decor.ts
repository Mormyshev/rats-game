import * as Phaser from 'phaser';
import type { ZoneLookId } from './levels';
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

    constructor(scene: Phaser.Scene, look: ZoneLookId, levelName: string, depth = -5) {
        const set = SETS[look];
        const seed = seedOf(levelName);
        const left = ORIGIN_X / 2;
        const right = W - ORIGIN_X / 2;
        const foot = ORIGIN_Y + 12 * TILE;
        const place = (sheet: DecorSheet, x: number, y: number, oy: number, flip: boolean) => {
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

    /** `elapsed`: scene time, so the loops keep playing before «Пуск» and after the run. */
    update(elapsed: number) {
        const s = elapsed / 1000;
        this.props.forEach((prop, i) => {
            prop.frames.show(elapsed / FRAME_MS + prop.phase);
            prop.light?.setAlpha(0.16 + 0.07 * Math.sin(s * 2.1 + i) + 0.04 * Math.sin(s * 6.3 + i * 2));
        });
    }
}
