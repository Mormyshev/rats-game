import * as Phaser from 'phaser';
import { goalCages, launchArc } from './art';
import { ART_SCALE, ATLAS, FAN_CENTER, SpritePool, wallKeys } from './assets';
import { hasChainArt } from './chains';
import { hatFrame, placeHat } from './hat-fit';
import { ensureSoft } from './motion';
import { SlabChains } from './slab-chains';
import type { Pose } from './piece-juice';
import type { HatId } from './wallet';
import type { LevelDef } from './levels';
import { isSolid, ratProgress, slabSlide, slideTravel, WALK_MS, type Dir, type Rat, type Tool, type World } from './logic';
import { COLS, ORIGIN_X, ORIGIN_Y, ROWS, TILE } from './theme';

const BOARD_KEY = 'board';
/** Falling-wall parts, in game pixels: the frame's border, a chain's width, a mount's width. */
const SLAB_BORDER = 10;
const SLAB_CHAIN_W = 12;
const SLAB_MOUNT_W = 18;
/**
 * The burrow the rats run to: the same burrow they come out of, standing over the goal's cells.
 * `x`,`y` is the middle of its mouth at the floor.
 */
interface GoalBurrow {
    x: number;
    y: number;
    /** The warm light inside: the burrow they come from is dark, the one they run to is home. */
    glow: Phaser.GameObjects.Image | null;
    /** How strong the light breathes (softer over the painted tunnel's own light). */
    dim: number;
    c0: number;
    c1: number;
    r0: number;
    r1: number;
}

/** A rat diving into the goal burrow: how long, when it starts to fade, how small it ends. */
export const CAGE_ENTRY_MS = 320;
const ENTRY_FADE_FROM = 0.35;
const ENTRY_END_SCALE = 0.55;
/** How far up the mouth the rat runs in, in px above the floor. */
const ENTRY_RISE = 7;
/** The goal burrow's warm light: how high in the mouth, its size and colour. */
const HOME_GLOW = { up: 10, w: 34, h: 28, tint: 0xffa640 };
/**
 * With the painted home burrow the light is drawn in its tunnel; only a small flicker breathes on
 * the bend where it comes from (702,733 of its 1254 canvas: right of the middle, a third up).
 */
const HOME_FLICKER = { dx: 3.8, up: 11, w: 16, h: 12, tint: 0xffb24d };
/** The goal burrow's name on the board, for the traps that hide or lock it (trap-view.ts). */
export const GOAL_BURROW = 'goal-burrow';
/** The lantern's flame loop: 8 frames at 10 a second. */
const LANTERN_FRAMES = 8;
const LANTERN_FRAME_MS = 100;

/** A frame of an animation sheet: 'ref' is the visible box of the sheet's first frame. */
export function animRef(scene: Phaser.Scene, frame: string): { x: number; y: number; w: number; h: number } | null {
    const texture = scene.textures.get(ATLAS);
    if (!texture.has(frame)) return null;
    const data = texture.get(frame).customData as { ref?: { x: number; y: number; w: number; h: number } };
    return data?.ref ?? null;
}

/** Painted piece for each tool. All face right; a piece set to the left is mirrored. */
export const PIECE_FRAME: Record<Tool, string> = {
    block: 'tool-block',
    spring: 'tool-spring',
    ladder: 'tool-ladder',
    ramp: 'tool-ramp',
    fan: 'tool-fan',
    gate: 'tool-gate',
    hay: 'tool-hay',
    plank: 'tool-plank',
    catapult: 'tool-catapult',
    lantern: 'tool-lantern',
    umbrella: 'tool-umbrella',
    hourglass: 'tool-hourglass',
    cheese: 'tool-cheese',
};

const RAT_WIDTH = 46;
/** The folded umbrella on a rat's back: its height in game pixels and its lean. */
const CARRIED_H = 26;
/** Run and jump frames are 120x72 with the rat standing on the bottom edge. */
const RUN_SCALE = 0.42;

/**
 * The umbrella stand (umbrella-animation-v2): the holder, and the open umbrella standing in
 * it, its handle down inside the socket, stirring about the socket in the draught. A new umbrella
 * grows up out of the socket after one is taken. The parts share one canvas, in 144 px frames: the
 * shaft's line, the socket where it enters the holder (the umbrella is drawn only down to there, so
 * its crook never shows under the holder), the centre of the umbrella, and on the folding sheet
 * (192 px cells drawn at 144) the tip-to-crook length.
 */
const UMBRELLA = { shaftX: 72, socket: 116, middle: 80, foldLength: 125 };
/** A taken umbrella hops out of its holder and flies onto the rat's back in this long. */
export const UMBRELLA_FLIGHT_MS = 380;
/** Carried along the back, tilted nearly flat, the crook toward the tail. */
const CARRIED_FLAT = 1.25;
const RUN_FRAMES = 8;
/** Climb frames are 96x112, pivot at 48,88, drawn at half size over the ladder. */
const CLIMB_FRAMES = 24;
const CLIMB_SCALE = 0.5;
const CLIMB_PIVOT_Y = 88 / 112;
/** Height of a running rat's body above its feet (the golden lights run at this height). */
const RAT_BODY = 13;
/** In flight the rat turns about its body, which sits at this height of the 72px frame. */
const BODY_PIVOT = 0.72;
/** The jump frames are already drawn nose-up and nose-down, so only a light extra lean is added. */
const TILT = 0.2;
const MAX_TILT = 0.14;
/** Share of a launch over which the take-off stretch eases out. */
const STRETCH_ARC = 0.2;
/** Jump poses: push-off for this share of a launch, landing reach after this share (if ground). */
const TAKEOFF_SHARE = 0.12;
const LANDING_SHARE = 0.94;
/** Climbing or dropping steeper than this (cells per cell) reads as rising or falling, else gliding. */
const RISE_SLOPE = 0.45;
/** Centres of the three stakes across the spikes picture. */
const STAKES = [0.172, 0.495, 0.818];
const GLINT_MS = 1400;
/** The highlight slides up during this share of the glint; the tip flare starts a little before it ends. */
const SWEEP_END = 0.42;
const FLARE_START = 0.32;
const FLARE_ALPHA = 0.9;
/** Flare texture is 192 px wide; at this scale its long streak spans about one and a half cells. */
const FLARE_SCALE = 0.38;
const GLINT_FLARE = 'glint-flare';
const GLINT_SWEEP = 'glint-sweep';

const smooth = (k: number) => {
    const s = Math.max(0, Math.min(1, k));
    return s * s * (3 - 2 * s);
};

/**
 * Builds the glint pictures once: a lens-style flare (warm bloom, long thin horizontal streak,
 * short faint vertical one, white-hot point) and a soft vertical highlight for the metal.
 */
function makeGlintTextures(scene: Phaser.Scene) {
    if (!scene.textures.exists(GLINT_FLARE)) {
        const w = 192;
        const h = 96;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            const cx = w / 2;
            const cy = h / 2;
            const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26);
            bloom.addColorStop(0, 'rgba(255, 236, 196, 0.55)');
            bloom.addColorStop(0.4, 'rgba(255, 196, 120, 0.18)');
            bloom.addColorStop(1, 'rgba(255, 180, 100, 0)');
            ctx.fillStyle = bloom;
            ctx.fillRect(0, 0, w, h);
            // Streaks: thin, brightest at the centre, fading to nothing toward the ends.
            const streak = (length: number, thickness: number, vertical: boolean, alpha: number) => {
                const g = vertical
                    ? ctx.createLinearGradient(cx, cy - length, cx, cy + length)
                    : ctx.createLinearGradient(cx - length, cy, cx + length, cy);
                g.addColorStop(0, 'rgba(255, 214, 150, 0)');
                g.addColorStop(0.5, `rgba(255, 248, 230, ${alpha})`);
                g.addColorStop(1, 'rgba(255, 214, 150, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                if (vertical) ctx.ellipse(cx, cy, thickness, length, 0, 0, Math.PI * 2);
                else ctx.ellipse(cx, cy, length, thickness, 0, 0, Math.PI * 2);
                ctx.fill();
            };
            streak(94, 2.2, false, 0.9);
            streak(60, 6, false, 0.18);
            streak(30, 1.6, true, 0.6);
            const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 7);
            core.addColorStop(0, 'rgba(255, 255, 255, 1)');
            core.addColorStop(0.5, 'rgba(255, 246, 222, 0.7)');
            core.addColorStop(1, 'rgba(255, 230, 180, 0)');
            ctx.fillStyle = core;
            ctx.fillRect(cx - 8, cy - 8, 16, 16);
        }
        scene.textures.addCanvas(GLINT_FLARE, canvas);
    }
    if (!scene.textures.exists(GLINT_SWEEP)) {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            const g = ctx.createRadialGradient(12, 32, 0, 12, 32, 12);
            g.addColorStop(0, 'rgba(255, 244, 220, 0.85)');
            g.addColorStop(1, 'rgba(255, 220, 170, 0)');
            ctx.fillStyle = g;
            ctx.save();
            ctx.translate(12, 32);
            ctx.scale(0.55, 2.6);
            ctx.translate(-12, -32);
            ctx.fillRect(0, 0, 24, 64);
            ctx.restore();
        }
        scene.textures.addCanvas(GLINT_SWEEP, canvas);
    }
}
/** One glint at a time for the whole board: the first after 3–8 s, then one every 8–16 s. */
const GLINT_FIRST = 3000;
const GLINT_FIRST_SPREAD = 5000;
const GLINT_GAP = 8000;
const GLINT_SPREAD = 8000;

/** One brick picture spans this many cells, so bricks stay a readable size. */
const BRICK_SPAN = 3;
/**
 * The board's sides are walls: a rat that walks to the edge turns there. A strip of the level's own
 * brick this wide (game pixels) stands just outside each side, so the turn is at a wall you can see.
 */
const SIDE_WALL = 14;
/** A plank propping a loose brick: its posts this far in from the cell's sides, and its thickness (scale of the plank picture's height). */
const PROP_POST = 6;
const PROP_THICK = 0.5;

function isBrick(level: LevelDef, c: number, r: number): boolean {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    return level.rows[r][c] === '#';
}

/** The bricks of a level as one picture: textured cells, a light ledge on top, shade on the sides. */
function paintBricks(scene: Phaser.Scene, level: LevelDef): string {
    const cell = TILE * ART_SCALE;
    const side = SIDE_WALL * ART_SCALE;
    const canvas = document.createElement('canvas');
    canvas.width = COLS * cell + 2 * side;
    canvas.height = ROWS * cell;
    const ctx = canvas.getContext('2d');
    if (!ctx) return BOARD_KEY;
    // Board cells are drawn from the first column on; the side walls sit left of it and right of the last.
    ctx.translate(side, 0);
    const keys = wallKeys(scene);
    const brick = scene.textures.get(keys.brick).getSourceImage() as CanvasImageSource;
    const ledge = scene.textures.get(keys.ledge).getSourceImage() as HTMLImageElement;
    const pattern = ctx.createPattern(brick, 'repeat');
    const span = BRICK_SPAN * cell;
    const ledgeH = Math.round((ledge.height * span) / ledge.width);

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (!isBrick(level, c, r)) continue;
            const x = c * cell;
            const y = r * cell;
            if (pattern) {
                ctx.fillStyle = pattern;
                ctx.fillRect(x, y, cell, cell);
            }
            if (!isBrick(level, c, r + 1)) {
                const shade = ctx.createLinearGradient(0, y + cell - 22, 0, y + cell);
                shade.addColorStop(0, 'rgba(0,0,0,0)');
                shade.addColorStop(1, 'rgba(0,0,0,0.55)');
                ctx.fillStyle = shade;
                ctx.fillRect(x, y + cell - 22, cell, 22);
            }
            for (const side of [-1, 1] as const) {
                if (isBrick(level, c + side, r)) continue;
                const edgeX = side === -1 ? x : x + cell - 16;
                const shade = ctx.createLinearGradient(edgeX, 0, edgeX + 16, 0);
                shade.addColorStop(side === -1 ? 0 : 1, 'rgba(0,0,0,0.5)');
                shade.addColorStop(side === -1 ? 1 : 0, 'rgba(0,0,0,0)');
                ctx.fillStyle = shade;
                ctx.fillRect(edgeX, y, 16, cell);
            }
            if (!isBrick(level, c, r - 1)) {
                const sx = ((c % BRICK_SPAN) * ledge.width) / BRICK_SPAN;
                ctx.drawImage(ledge, sx, 0, ledge.width / BRICK_SPAN, ledge.height, x, y, cell, ledgeH);
                ctx.fillStyle = 'rgba(0,0,0,0.35)';
                ctx.fillRect(x, y + ledgeH, cell, 3);
            }
        }
    }

    for (const [x, inner, edgeCol] of [[-side, side - 16, 0], [COLS * cell, 0, COLS - 1]] as const) {
        if (pattern) {
            ctx.fillStyle = pattern;
            ctx.fillRect(x, 0, side, ROWS * cell);
        }
        // Where the board's edge cell is open, the strip faces the room: shade its inner side.
        for (let r = 0; r < ROWS; r++) {
            if (isBrick(level, edgeCol, r)) continue;
            const sx = x + inner;
            const shade = ctx.createLinearGradient(sx, 0, sx + 16, 0);
            shade.addColorStop(inner === 0 ? 0 : 1, 'rgba(0,0,0,0.5)');
            shade.addColorStop(inner === 0 ? 1 : 0, 'rgba(0,0,0,0)');
            ctx.fillStyle = shade;
            ctx.fillRect(sx, r * cell, 16, cell);
        }
    }

    if (scene.textures.exists(BOARD_KEY)) scene.textures.remove(BOARD_KEY);
    scene.textures.addCanvas(BOARD_KEY, canvas);
    return BOARD_KEY;
}

/** A still picture of a piece for the toolbar, centred on `x`,`y` inside a `box`-sized square. */
export function addPieceIcon(scene: Phaser.Scene, kind: Tool, x: number, y: number, box: number, depth: number): Phaser.GameObjects.Image[] {
    const frame = PIECE_FRAME[kind];
    const image = (scene.textures.get(ATLAS).has(frame) ? scene.add.image(x, y, ATLAS, frame) : scene.add.image(x, y, frame)).setDepth(depth);
    const k = Math.min(box / image.frame.realWidth, box / image.frame.realHeight);
    image.setScale(k);
    if (kind !== 'fan') return [image];
    const w = image.frame.realWidth * k;
    const h = image.frame.realHeight * k;
    const rotor = scene.add.image(x - w / 2 + FAN_CENTER.x * w, y - h / 2 + FAN_CENTER.y * h, ATLAS, 'fan-rotor')
        .setScale(k)
        .setDepth(depth + 0.1);
    return [image, rotor];
}

/**
 * Where a launched rat is: constant horizontal speed from the launch cell to the landing cell,
 * height from the throw curve through the cells it flies. `u` is 0..1 over the whole launch. Cell units.
 */
function flightAt(path: Array<[number, number]>, u: number): { c: number; r: number } {
    const arc = launchArc(path);
    const c = path[0][0] + (path[path.length - 1][0] - path[0][0]) * u;
    return { c, r: arc(c) };
}

/** Top of the spring's platform in each frame of its 96x96 push sheet, in sheet pixels from the top. */
const SPRING_PLATFORM_TOP = [30, 33, 38, 43, 48, 50, 45, 38, 28, 23, 25, 29, 32, 31, 29, 30];
const SPRING_SHEET = 96;

/** How far above the cell floor a rat stands when it is on a spring showing this frame. */
export function springStandHeight(frame: number): number {
    const top = SPRING_PLATFORM_TOP[Math.max(0, Math.min(SPRING_PLATFORM_TOP.length - 1, frame))];
    return ((SPRING_SHEET - top) * (TILE - 6)) / SPRING_SHEET - 1;
}

/**
 * Height of a ramp's sloped top at `dx` game pixels from its cell centre, for a ramp rising
 * toward `dir`. Matches how drawPiece fits the ramp picture into its cell.
 */
export function rampSurface(scene: Phaser.Scene, dir: Dir, dx: number): number {
    const frame = scene.textures.getFrame(ATLAS, PIECE_FRAME.ramp);
    const box = TILE - 6;
    const k = Math.min(box / frame.realWidth, box / frame.realHeight);
    const w = frame.realWidth * k;
    const h = frame.realHeight * k;
    const along = Math.max(0, Math.min(1, (dir * dx + w / 2) / w));
    return along * h;
}

/** Bottom-centre of a cell, in game pixels. */
function cellFoot(c: number, r: number): { x: number; y: number } {
    return { x: ORIGIN_X + c * TILE + TILE / 2, y: ORIGIN_Y + (r + 1) * TILE };
}

/**
 * Draws a level with the painted art. Static parts (bricks, spikes, holes, cage)
 * are built once; moving parts are redrawn from pools every frame.
 */
export class BoardView {
    private saws: SpritePool;
    private things: SpritePool;
    private pieces: SpritePool;
    private rotors: SpritePool;
    private rats: SpritePool;
    private hats: SpritePool;
    /** The folded umbrella a rat carries on its back. */
    private carried: SpritePool;
    private arrows: SpritePool;
    /** Chain mounts on top of a falling wall's frame. */
    private slabTops: SpritePool;
    /** The falling walls' chains from the ceiling, built of links, that snap as a wall drops. */
    private slabChains: SlabChains | null = null;
    /** Nine-slice frames of the falling walls, one per wall drawn this frame. */
    private slabFrames: Phaser.GameObjects.Image[] = [];
    private slabFramesUsed = 0;
    /** The burrows the rats run to. */
    private goals: GoalBurrow[] = [];
    /** Spike groups on the board, each with its own schedule for a passing glint. */
    private spikes: Array<{
        x: number;
        bottom: number;
        w: number;
        h: number;
        stake: number;
        start: number;
        sweep: Phaser.GameObjects.Image;
        flare: Phaser.GameObjects.Image;
    }> = [];
    /** Scene time of the next glint anywhere on the board; -1 until the first update. */
    private nextGlint = -1;

    constructor(private scene: Phaser.Scene, level: LevelDef) {
        scene.add.image(ORIGIN_X - SIDE_WALL, ORIGIN_Y, paintBricks(scene, level)).setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1);
        this.saws = new SpritePool(scene, 0.9);
        this.things = new SpritePool(scene, 2);
        this.pieces = new SpritePool(scene, 3);
        this.rotors = new SpritePool(scene, 3.1);
        this.rats = new SpritePool(scene, 4);
        this.hats = new SpritePool(scene, 4.03);
        this.carried = new SpritePool(scene, 3.98);
        this.arrows = new SpritePool(scene, 3.5);
        this.slabTops = new SpritePool(scene, 2.02);
        if (hasChainArt(scene) && level.rows.some((row) => row.includes('W'))) this.slabChains = new SlabChains(scene, 1.95);

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const ch = level.rows[r][c];
                const foot = cellFoot(c, r);
                if (ch === 'X') {
                    const image = this.fixed('spikes', foot.x, foot.y, TILE - 2, TILE - 6);
                    makeGlintTextures(scene);
                    this.spikes.push({
                        sweep: scene.add.image(0, 0, GLINT_SWEEP).setBlendMode(Phaser.BlendModes.ADD).setDepth(2.6).setScale(0.6).setVisible(false),
                        flare: scene.add.image(0, 0, GLINT_FLARE).setBlendMode(Phaser.BlendModes.ADD).setDepth(2.6).setVisible(false),
                        x: foot.x,
                        bottom: foot.y,
                        w: image.displayWidth,
                        h: image.displayHeight,
                        stake: 0,
                        start: -1,
                    });
                }
                if (ch === 'H' || ch === 'h') {
                    const hole = this.fixed('hole', foot.x, foot.y + 1, TILE + 8, TILE - 6);
                    hole.setFlipX(ch === 'h');
                }
            }
        }
        // The goal: the same burrow the rats come out of, over the middle of its two cells.
        for (const goal of goalCages(level)) {
            const x = ORIGIN_X + ((goal.c0 + goal.c1 + 1) / 2) * TILE;
            const y = ORIGIN_Y + (goal.r1 + 1) * TILE;
            // Its own picture once drawn (burrow-home); until then the burrow with a warm light inside.
            const home = this.has('burrow-home');
            this.fixed(home ? 'burrow-home' : 'hole', x, y + 1, TILE + 8, TILE - 6).setName(GOAL_BURROW).setFlipX(goal.face === -1);
            const light = home ? HOME_FLICKER : HOME_GLOW;
            const dx = home ? HOME_FLICKER.dx * (goal.face === -1 ? -1 : 1) : 0;
            const glow = scene.add.image(x + dx, y - light.up, ensureSoft(scene)).setDepth(1.51)
                .setBlendMode(Phaser.BlendModes.ADD).setTint(light.tint).setScale(light.w / 64, light.h / 64);
            this.goals.push({ x, y, glow, dim: home ? 0.55 : 1, c0: goal.c0, c1: goal.c1, r0: goal.r0, r1: goal.r1 });
        }
    }

    /** The burrow has no door to shut: kept for the win wait in Game. */
    setCageDoor(_frame: number) {}

    hasCageDoor(): boolean {
        return false;
    }

    /**
     * A rat that has reached the goal dives into the burrow: from its cell to the middle of the
     * mouth and a little up into the dark, shrinking and fading as it goes deeper.
     */
    private drawEntering(rat: Rat): void {
        // The burrow the rat reached: the one its cell belongs to (else the nearest).
        const near = (item: GoalBurrow) => Math.abs(item.x - (ORIGIN_X + rat.c * TILE)) + Math.abs(item.y - (ORIGIN_Y + rat.r * TILE));
        const goal = this.goals.find((item) => rat.c >= item.c0 && rat.c <= item.c1 && rat.r >= item.r0 && rat.r <= item.r1)
            ?? [...this.goals].sort((a, b) => near(a) - near(b))[0];
        if (!goal) return;
        const k = Math.min(1, rat.exit / CAGE_ENTRY_MS);
        if (k >= 1) return;
        const ease = k * k * (3 - 2 * k);
        const x0 = ORIGIN_X + rat.c * TILE + TILE / 2;
        const y0 = ORIGIN_Y + (rat.r + 1) * TILE - 1;
        const x1 = goal.x;
        const y1 = goal.y - ENTRY_RISE;
        const alpha = k < ENTRY_FADE_FROM ? 1 : 1 - (k - ENTRY_FADE_FROM) / (1 - ENTRY_FADE_FROM);
        const image = this.rats.take(`rat-run-${Math.floor(rat.exit / (WALK_MS / RUN_FRAMES)) % RUN_FRAMES}`);
        image.setOrigin(0.5, 1).setFlipX(x1 < x0 || (x1 === x0 && rat.dir === -1)).setAlpha(alpha);
        image.setScale(RUN_SCALE * (1 - (1 - ENTRY_END_SCALE) * ease)).setPosition(x0 + (x1 - x0) * ease, y0 + (y1 - y0) * ease);
    }

    private fixed(frame: string, x: number, y: number, maxW: number, maxH: number): Phaser.GameObjects.Image {
        const image = this.scene.add.image(x, y, ATLAS, frame).setOrigin(0.5, 1).setDepth(1.5);
        image.setScale(Math.min(maxW / image.frame.realWidth, maxH / image.frame.realHeight));
        return image;
    }

    begin() {
        this.saws.begin();
        this.things.begin();
        this.pieces.begin();
        this.rotors.begin();
        this.rats.begin();
        this.hats.begin();
        this.carried.begin();
        this.arrows.begin();
        this.slabTops.begin();
        this.slabFramesUsed = 0;
    }

    end() {
        this.saws.end();
        this.things.end();
        this.pieces.end();
        this.rotors.end();
        this.rats.end();
        this.hats.end();
        this.carried.end();
        this.arrows.end();
        this.slabTops.end();
        for (let i = this.slabFramesUsed; i < this.slabFrames.length; i++) this.slabFrames[i].setVisible(false);
    }

    private has(frame: string): boolean {
        return this.scene.textures.get(ATLAS).has(frame);
    }

    /**
     * A falling wall built from parts, so a wall of any size keeps its look: stone laid a tile a
     * cell, an iron frame in nine slices (its corners never stretch), and two chains on mounts.
     */
    private drawSlab(left: number, top: number, width: number, height: number, chains?: (xs: number[]) => void) {
        for (let x = 0; x < width; x += TILE) {
            for (let y = 0; y < height; y += TILE) {
                const stone = this.things.take('slab-stone');
                stone.setOrigin(0, 0).setScale(TILE / stone.frame.realWidth).setPosition(left + x, top + y);
            }
        }
        const inset = Math.min(width / 4, 14);
        chains?.([left + inset, left + width - inset]);
        for (const cx of [left + inset, left + width - inset]) {
            if (!chains) {
                const chain = this.things.take('slab-chain');
                chain.setOrigin(0.5, 1).setScale(SLAB_CHAIN_W / chain.frame.realWidth).setPosition(cx, top + 3);
            }
            const mount = this.slabTops.take('slab-mount');
            mount.setOrigin(0.5, 1).setScale(SLAB_MOUNT_W / mount.frame.realWidth).setPosition(cx, top + SLAB_BORDER - 1);
        }
        const key = this.slabFrameKey(width, height);
        let frame = this.slabFrames[this.slabFramesUsed];
        if (!frame) {
            frame = this.scene.add.image(0, 0, key).setDepth(2.01);
            this.slabFrames.push(frame);
        }
        this.slabFramesUsed++;
        if (frame.texture.key !== key) frame.setTexture(key);
        frame.setVisible(true).setOrigin(0, 0).setScale(1 / ART_SCALE).setPosition(left, top);
    }

    /**
     * The iron frame of a wall this size (game pixels), made once per size: the corners as painted,
     * and one painted bar per cell along each edge. Stretching one picture over a wide wall smeared
     * its bars.
     */
    private slabFrameKey(width: number, height: number): string {
        const key = `slab-frame-${width}x${height}`;
        if (this.scene.textures.exists(key)) return key;
        const frame = this.scene.textures.getFrame(ATLAS, 'slab-frame');
        const source = frame.source.image as CanvasImageSource;
        const w = width * ART_SCALE;
        const h = height * ART_SCALE;
        const b = SLAB_BORDER * ART_SCALE;
        const fw = frame.cutWidth;
        const fh = frame.cutHeight;
        const canvas = this.scene.textures.createCanvas(key, w, h);
        if (!canvas) return 'slab-frame';
        const ctx = canvas.getContext();
        const part = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw = sw, dh = sh) => {
            if (dw > 0 && dh > 0) ctx.drawImage(source, frame.cutX + sx, frame.cutY + sy, sw, sh, dx, dy, dw, dh);
        };
        // Bars: one painted bar per cell of stone, so their joints fall on the stones' joints.
        const cell = TILE * ART_SCALE;
        for (let x = 0; x < w; x += cell) {
            const from = Math.max(b, x);
            const to = Math.min(w - b, x + cell);
            part(b, 0, fw - 2 * b, b, from, 0, to - from, b);
            part(b, fh - b, fw - 2 * b, b, from, h - b, to - from, b);
        }
        for (let y = 0; y < h; y += cell) {
            const from = Math.max(b, y);
            const to = Math.min(h - b, y + cell);
            part(0, b, b, fh - 2 * b, 0, from, b, to - from);
            part(fw - b, b, b, fh - 2 * b, w - b, from, b, to - from);
        }
        part(0, 0, b, b, 0, 0);
        part(fw - b, 0, b, b, w - b, 0);
        part(0, fh - b, b, b, 0, h - b);
        part(fw - b, fh - b, b, b, w - b, h - b);
        canvas.refresh();
        return key;
    }

    /**
     * Now and then light catches one stake of a spike group: a soft highlight slides up the
     * metal, then the tip flares like a lens glint (bloom, a long thin horizontal streak, a faint
     * vertical one) and fades. Runs on scene time, so it plays before the run starts too.
     */
    updateGlints(elapsed: number) {
        if (this.nextGlint < 0) this.nextGlint = elapsed + GLINT_FIRST + Math.random() * GLINT_FIRST_SPREAD;
        const busy = this.spikes.some((spike) => spike.start >= 0);
        if (!busy && this.spikes.length > 0 && elapsed >= this.nextGlint) {
            const spike = this.spikes[Math.floor(Math.random() * this.spikes.length)];
            spike.start = elapsed;
            spike.stake = Math.floor(Math.random() * STAKES.length);
        }
        for (const spike of this.spikes) {
            if (spike.start < 0) continue;
            const k = (elapsed - spike.start) / GLINT_MS;
            if (k >= 1) {
                spike.start = -1;
                this.nextGlint = elapsed + GLINT_GAP + Math.random() * GLINT_SPREAD;
                spike.sweep.setVisible(false);
                spike.flare.setVisible(false);
                continue;
            }
            const left = spike.x - spike.w / 2;
            const top = spike.bottom - spike.h;
            const x = left + STAKES[spike.stake] * spike.w;

            // Highlight gliding up the stake toward the tip.
            const s = Math.min(1, k / SWEEP_END);
            const sweepAlpha = k < SWEEP_END ? Math.sin(s * Math.PI) * 0.9 : 0;
            spike.sweep.setVisible(sweepAlpha > 0.01).setAlpha(sweepAlpha);
            spike.sweep.setPosition(x, top + spike.h * (0.68 - 0.6 * smooth(s)));

            // The flare at the tip: gentle rise and a long, slow fade.
            const f = (k - FLARE_START) / (1 - FLARE_START);
            const flare = f <= 0 ? 0 : f < 0.25 ? smooth(f / 0.25) : 1 - smooth((f - 0.25) / 0.75);
            spike.flare.setVisible(flare > 0.01).setAlpha(flare * FLARE_ALPHA);
            spike.flare.setScale((0.55 + 0.45 * flare) * FLARE_SCALE);
            spike.flare.setPosition(x, top + spike.h * 0.04);
        }
    }
    /**
     * A gold arrow in the cell a rat will step out to, pointing the way it goes.
     * It breathes and nudges toward the exit so the direction reads at a glance.
     */
    drawExitArrow(c: number, r: number, dir: Dir, elapsed: number, alpha = 1) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsed / 220);
        const arrow = this.arrows.take('icon-back');
        arrow.setFlipX(dir === 1);
        arrow.setScale(30 / arrow.frame.realWidth);
        arrow.setAlpha(alpha * (0.7 + 0.3 * pulse));
        arrow.setPosition(ORIGIN_X + c * TILE + TILE / 2 + dir * (pulse * 5 - 4), ORIGIN_Y + r * TILE + TILE * 0.55);
    }

    /** Traps that move: saws rising out of the floor, falling walls, sliding bricks. */
    drawTraps(world: World, elapsed: number) {
        // The home burrow's light breathes like a fire inside.
        for (const goal of this.goals) {
            goal.glow?.setAlpha(goal.dim * (0.95 + 0.12 * Math.sin(elapsed / 480 + goal.x) + 0.05 * Math.sin(elapsed / 170 + goal.y)));
        }
        for (const saw of world.saws) {
            const image = this.saws.take('saw');
            const size = 44;
            image.setScale(size / image.frame.realWidth);
            const floor = ORIGIN_Y + (saw.r + 1) * TILE;
            image.setPosition(ORIGIN_X + saw.c * TILE + TILE / 2, floor + 14 - saw.rise * 34);
            image.setRotation(elapsed / (saw.rise > 0.15 ? 45 : 160));
        }

        this.slabChains?.begin(world, elapsed);
        world.slabs.forEach((slab, index) => {
            const shift = slabSlide(world, slab, elapsed);
            const left = ORIGIN_X + slab.c0 * TILE;
            const top = ORIGIN_Y + (slab.top + shift) * TILE;
            const width = (slab.c1 - slab.c0 + 1) * TILE;
            const height = slab.h * TILE;
            if (this.has('slab-frame')) {
                const chains = this.slabChains;
                this.drawSlab(left, top, width, height, chains ? (xs) => chains.slab(world, index, slab, xs, top, left, width) : undefined);
                return;
            }
            // The stone is the lower part of the picture; the chains above it stay in proportion.
            const stone = this.things.take('slab');
            const fw = stone.frame.realWidth;
            const fh = stone.frame.realHeight;
            const cut = fh * 0.44;
            const sx = width / fw;
            const sy = height / (fh - cut);
            stone.setOrigin(0, 0).setCrop(0, cut, fw, fh - cut).setScale(sx, sy).setPosition(left, top - cut * sy);
            const chains = this.things.take('slab');
            chains.setOrigin(0, 0).setCrop(0, 0, fw, cut).setScale(sx, sx).setPosition(left, top - cut * sx);
        });
        this.slabChains?.end();

        for (const slide of world.slides) {
            const travel = slideTravel(slide);
            for (const cell of slide.cells) {
                const image = this.things.take(slide.kind === 'flee' ? 'flee' : 'slide');
                image.setScale((TILE - 2) / Math.max(image.frame.realWidth, image.frame.realHeight));
                image.setPosition(
                    ORIGIN_X + (cell.c + slide.dc * travel) * TILE + TILE / 2,
                    ORIGIN_Y + (cell.r + slide.dr * travel) * TILE + TILE / 2,
                );
            }
        }
    }

    /**
     * A player piece in a cell, standing on the cell floor. `alpha` below 1 draws a ghost.
     * `springFrame` picks a frame of the spring's push animation (0 is at rest).
     */
    drawPiece(kind: Tool, dir: Dir, c: number, r: number, alpha: number, elapsed: number, spinning: boolean, springFrame = 0, anim?: { frame: string; mirror?: boolean; grow?: number }, pose?: Pose) {
        if (kind === 'umbrella' && this.has('umbrella-open-0') && this.has('umbrella-holder-0')) {
            this.drawUmbrellaStand(c, r, alpha, elapsed, anim?.grow ?? 1);
            return;
        }
        const foot = cellFoot(c, r);
        const box = kind === 'ladder' ? TILE : kind === 'block' ? TILE - 2 : TILE - 6;
        // An animation frame (a catapult throw, a gate nod, hay squashing...) is sized and placed so
        // its first frame covers the still picture exactly: same width, same bottom centre.
        const lantern = kind === 'lantern' ? `lantern-${Math.floor(elapsed / LANTERN_FRAME_MS) % LANTERN_FRAMES}` : null;
        const moving = anim && this.has(anim.frame) ? anim.frame : lantern && this.has(lantern) ? lantern : null;
        const ref = moving ? animRef(this.scene, moving) : null;
        if (moving && ref) {
            const still = this.scene.textures.getFrame(ATLAS, PIECE_FRAME[kind]);
            const shown = Math.min(box / still.realWidth, box / still.realHeight) * still.realWidth;
            const image = this.pieces.take(moving);
            const flip = anim?.mirror ?? dir === -1;
            const ox = (ref.x + ref.w / 2) / image.frame.realWidth;
            image.setOrigin(flip ? 1 - ox : ox, (ref.y + ref.h) / image.frame.realHeight).setFlipX(flip).setAlpha(alpha);
            image.setScale(shown / ref.w).setPosition(foot.x, foot.y);
            if (pose) this.applyPose(image, pose);
            return;
        }
        const frame = kind === 'spring' ? `spring-${springFrame}` : kind === 'catapult' && springFrame > 0 ? 'tool-catapult-fire' : PIECE_FRAME[kind];
        const image = this.pieces.take(frame);
        image.setOrigin(0.5, 1).setAlpha(alpha).setFlipX(dir === -1);
        const k = Math.min(box / image.frame.realWidth, box / image.frame.realHeight);
        image.setScale(k).setPosition(foot.x, foot.y);
        if (pose) this.applyPose(image, pose);
        if (kind !== 'fan') return;
        const w = image.frame.realWidth * k;
        const h = image.frame.realHeight * k;
        const rotor = this.rotors.take('fan-rotor');
        const fx = dir === -1 ? 1 - FAN_CENTER.x : FAN_CENTER.x;
        rotor.setScale(k).setAlpha(alpha).setPosition(foot.x - w / 2 + fx * w, foot.y - h + FAN_CENTER.y * h);
        // Running it whirs; idle, its blades only stir in the draught, to and fro.
        rotor.setRotation(spinning ? (elapsed / 70) * dir : (0.22 * Math.sin(elapsed / 1100 + c) + 0.07 * Math.sin(elapsed / 430 + r)) * dir);
    }

    /** A piece's little life on top of where it stands: shifted, turned and squashed about its foot. */
    private applyPose(image: Phaser.GameObjects.Image, pose: Pose) {
        image.setPosition(image.x + pose.dx, image.y + pose.dy).setRotation(image.rotation + pose.rot);
        image.setScale(image.scaleX * pose.sx, image.scaleY * pose.sy);
    }

    /**
     * A plank set under a loose ceiling brick, drawn as what it does there: a timber prop, like a
     * mine's, its board across the top of the cell holding the brick up and two posts at the sides.
     * Rats run through it as before; the posts stand against the back wall.
     */
    drawProp(c: number, r: number, alpha: number) {
        const top = ORIGIN_Y + r * TILE;
        const left = ORIGIN_X + c * TILE;
        const length = this.scene.textures.getFrame(ATLAS, PIECE_FRAME.plank).realWidth;
        for (const x of [left + PROP_POST, left + TILE - PROP_POST]) {
            const post = this.pieces.take(PIECE_FRAME.plank);
            post.setOrigin(0.5, 0.5).setFlipX(false).setAlpha(alpha).setRotation(Math.PI / 2);
            post.setScale((TILE - 4) / length, PROP_THICK).setPosition(x, top + TILE / 2 + 2);
        }
        const beam = this.pieces.take(PIECE_FRAME.plank);
        beam.setOrigin(0.5, 0).setFlipX(false).setAlpha(alpha).setRotation(0);
        beam.setScale(TILE / length, PROP_THICK).setPosition(left + TILE / 2, top);
    }

    /**
     * One frame of a rat sheet at the run scale, pinned at `originY` of its height
     * (the shaft-fall and trap-reaction sheets pin the rat's body, not its feet).
     */
    /** Rats are drawn from this texture (the atlas, or a recoloured copy for a fur colour). */
    setFur(texture: string) {
        this.rats.useTexture(texture);
    }

    /**
     * The worn hat on every rat drawn this frame, whatever it is doing (hat-fit.ts). Call after all
     * rats are drawn. False when the atlas has no picture for this hat (the caller draws it in code).
     */
    drawHats(id: HatId | null): boolean {
        if (!id) return true;
        if (!this.scene.textures.get(ATLAS).has(hatFrame(id))) return false;
        for (const rat of this.rats.active()) {
            if (!rat.visible) continue;
            const hat = this.hats.take(hatFrame(id));
            if (!placeHat(hat, rat, id)) hat.setVisible(false);
        }
        return true;
    }

    /** How big the umbrella parts are drawn in a cell, and where a 144 px frame's corner goes. */
    private umbrellaFit(c: number, r: number): { k: number; left: number; top: number } {
        const foot = cellFoot(c, r);
        const still = this.scene.textures.getFrame(ATLAS, PIECE_FRAME.umbrella);
        const ref = animRef(this.scene, 'umbrella-whole-0') ?? { x: 26, y: 18, w: 93, h: 126 };
        const box = TILE - 6;
        const k = (Math.min(box / still.realWidth, box / still.realHeight) * still.realWidth) / ref.w;
        return { k, left: foot.x - (ref.x + ref.w / 2) * k, top: foot.y - (ref.y + ref.h) * k };
    }

    /**
     * The umbrella standing in its holder by the handle. `grow` 0..1 is how far a new one has come
     * up out of the holder (0 just after one was taken); it stirs a little in the draught.
     */
    drawUmbrellaStand(c: number, r: number, alpha: number, elapsed: number, grow: number) {
        const { k, left, top } = this.umbrellaFit(c, r);
        if (grow > 0.02) {
            const sway = 0.035 * Math.sin(elapsed / 700) + 0.015 * Math.sin(elapsed / 260 + c);
            const size = 0.4 + 0.6 * grow;
            this.pieces.take('umbrella-open-0').setCrop(0, 0, 144, UMBRELLA.socket + 0.5)
                .setOrigin(UMBRELLA.shaftX / 144, UMBRELLA.socket / 144)
                .setPosition(left + UMBRELLA.shaftX * k, top + UMBRELLA.socket * k)
                .setRotation(sway).setAlpha(alpha)
                .setScale(k * size * (1 + 0.02 * Math.sin(elapsed / 330 + r)), k * size);
        }
        // The holder in front, so the shaft goes down into its socket.
        this.pieces.take('umbrella-holder-0').setOrigin(0, 0).setPosition(left, top).setScale(k).setAlpha(alpha);
    }

    /**
     * A taken umbrella on its way, `since` ms after it left the holder at c,r, to the back of a rat
     * running `dir` at `x`,`y`: it hops up, folds on the way (the folding sheet) and lies down along
     * the back, shrinking to the carried size.
     */
    drawUmbrellaFlight(c: number, r: number, x: number, y: number, dir: Dir, since: number) {
        if (since < 0 || since >= UMBRELLA_FLIGHT_MS || !this.has('umbrella-fold-0')) return;
        const { k, left, top } = this.umbrellaFit(c, r);
        const fromX = left + UMBRELLA.shaftX * k;
        const fromY = top + UMBRELLA.middle * k;
        const t = since / UMBRELLA_FLIGHT_MS;
        const hop = 1 - (1 - t) ** 3;
        const fold = Math.min(7, Math.floor((since / 240) * 8));
        const start = k * (121 / UMBRELLA.foldLength);
        const end = CARRIED_H / UMBRELLA.foldLength;
        const image = this.carried.take(`umbrella-fold-${fold}`);
        image.setOrigin(0.5, 0.5).setFlipX(dir === -1)
            .setPosition(fromX + (x - fromX) * hop, fromY + (y - fromY) * hop - 12 * Math.sin(Math.PI * hop))
            .setScale(start + (end - start) * hop).setRotation(-dir * CARRIED_FLAT * hop)
            .setAlpha(1 - Math.max(0, Math.min(1, (since - 260) / 120)));
    }

    /**
     * The folded umbrella on the back of a rat whose body is at `x`,`y`: lying along its back, the
     * crook toward the tail, bobbing with its stride. `shown` fades it in as it lands there.
     */
    drawCarried(x: number, y: number, dir: Dir, shown = 1, stride = 0) {
        if (!this.has('umbrella-closed')) return;
        const image = this.carried.take('umbrella-closed');
        image.setOrigin(0.5, 0.5).setFlipX(dir === -1).setScale(CARRIED_H / image.frame.realHeight).setAlpha(shown);
        image.setRotation(-dir * CARRIED_FLAT).setPosition(x - dir * 3, y - 5 + Math.sin(stride * Math.PI * 2) * 0.8);
    }

    /** After a glide the umbrella folds and swings off over the shoulder, `since` ms after landing. */
    drawFolding(x: number, y: number, dir: Dir, since: number) {
        if (since < 0 || since >= 260 || !this.has('umbrella-closed')) return;
        const image = this.carried.take('umbrella-closed');
        const s = 1 - (1 - since / 260) ** 3;
        image.setOrigin(0.5, 0.5).setFlipX(dir === -1).setScale(CARRIED_H / image.frame.realHeight).setAlpha(1 - s);
        image.setRotation(-dir * CARRIED_FLAT * s).setPosition(x - dir * 3 * s, y - 18 + 13 * s);
    }

    /** A rat picture hung from a point of it (`ox`,`oy` as shares of the frame) and turned about it. */
    drawRatHung(frame: string, x: number, y: number, flip: boolean, ox: number, oy: number, rotation: number, sx = 1, sy = 1) {
        const image = this.rats.take(frame);
        image.setOrigin(flip ? 1 - ox : ox, oy).setFlipX(flip).setRotation(rotation).setScale(RUN_SCALE * sx, RUN_SCALE * sy).setPosition(x, y);
    }

    drawRatFrame(frame: string, x: number, y: number, flip: boolean, alpha: number, originY: number) {
        const image = this.rats.take(frame);
        image.setOrigin(0.5, originY).setFlipX(flip).setAlpha(alpha).setScale(RUN_SCALE).setPosition(x, y);
    }

    /**
     * Rat poses from the animation sheets: an 8-frame run cycle per cell walked, 5 jump frames
     * spread over the whole arc, 24 climb frames per rung climbed, and the scared pose when lost.
     */
    /**
     * `stand` lifts a rat standing on a spring platform; `launchLift` is how high above the
     * floor its launch began (the spring platform), so the flight curve starts there smoothly.
     */
    drawRat(rat: Rat, world: World, stand = 0, launchLift = 0, squash = 0, poseFrame?: string): { x: number; y: number } | null {
        if (rat.saved && this.goals.length > 0) {
            this.drawEntering(rat);
            return null;
        }
        const progress = ratProgress(rat);
        let alpha = 1;
        let shrink = 1;
        let rise = stand;
        if (rat.saved) {
            const k = Math.min(1, rat.exit / 260);
            alpha = 1 - k;
            shrink = 1 - k * 0.6;
            rise += k * 8;
        } else if (rat.died) {
            const k = Math.min(1, rat.exit / 420);
            alpha = 1 - k;
            rise -= k * 14;
        }
        if (alpha <= 0) return null;

        let { c: cx, r: cy } = progress;
        // A multi-cell launch flies the same smooth curve the golden lights draw, not cell to cell.
        const flying = rat.moving && rat.kind === 'hop' && rat.hopPath.length > 2;
        const flightPath = rat.hopPath.map(([c, r], i): [number, number] => [c, i === 0 ? r - launchLift / TILE : r]);
        if (flying) {
            const step = Math.max(0, rat.hopTotal - rat.hopLeft.length - 1);
            const point = flightAt(flightPath, (step + Math.max(0, Math.min(1, rat.t))) / Math.max(1, rat.hopTotal));
            cx = point.c;
            cy = point.r;
        }
        const x = ORIGIN_X + cx * TILE + TILE / 2;
        const floor = ORIGIN_Y + (cy + 1) * TILE;
        const t = Math.max(0, Math.min(0.999, rat.t));

        if (rat.died) {
            const image = this.rats.take('rat-scared');
            image.setOrigin(0.5, 1).setFlipX(rat.dir === -1).setAlpha(alpha);
            image.setScale((RAT_WIDTH / image.frame.realWidth) * shrink).setPosition(x, floor - 2 - rise);
            return null;
        }

        if (rat.moving && rat.kind === 'climb') {
            // Facing the ladder: same picture whichever way the rat was going.
            // Going down a ladder plays the climb backwards.
            const step = rat.toR > rat.fromR ? 1 - t : t;
            const image = this.rats.take(`rat-climb-${Math.min(CLIMB_FRAMES - 1, Math.floor(step * CLIMB_FRAMES))}`);
            image.setOrigin(0.5, CLIMB_PIVOT_Y).setAlpha(alpha).setScale(CLIMB_SCALE * shrink);
            image.setPosition(x, floor - rise);
            return null;
        }

        let frame = 'rat-run-0';
        let lift = 0;
        if (rat.moving && rat.kind === 'walk') {
            frame = `rat-run-${Math.floor(t * RUN_FRAMES) % RUN_FRAMES}`;
        } else if (rat.moving && rat.kind === 'hop') {
            const total = Math.max(1, rat.hopTotal);
            const done = Math.max(0, total - rat.hopLeft.length - 1);
            const arc = Math.min(0.999, (done + t) / total);
            // Pose follows the motion: push-off, climbing, gliding near the top (or along a fan's
            // straight shove), dropping, and the landing reach only in the last moment before ground.
            let pose: number;
            if (flying) {
                const a = flightAt(flightPath, Math.max(0, arc - 0.03));
                const b = flightAt(flightPath, Math.min(1, arc + 0.03));
                const slope = (b.r - a.r) / (Math.abs(b.c - a.c) || 0.001);
                if (arc < TAKEOFF_SHARE) pose = 0;
                else if (slope < -RISE_SLOPE) pose = 1;
                else if (slope < RISE_SLOPE) pose = 2;
                else pose = 3;
            } else {
                pose = arc < 0.25 ? 0 : arc < 0.5 ? 1 : arc < 0.75 ? 2 : 3;
            }
            const end = rat.hopPath[rat.hopPath.length - 1];
            const ground = end && isSolid(world, end[0], end[1] + 1);
            if (arc > LANDING_SHARE && ground) pose = 4;
            frame = `rat-jump-${pose}`;
            lift = flying ? 0 : progress.lift * 14;
        } else if (rat.moving && rat.kind === 'fall') {
            frame = 'rat-jump-3';
        }
        if (poseFrame && !flying) frame = poseFrame;
        const image = this.rats.take(frame);
        image.setFlipX(rat.dir === -1).setAlpha(alpha);
        const feet = floor - 1 - lift - rise;
        let sx = 1;
        let sy = 1;
        if (flying) {
            // Lean along the flight: nose up while rising, down while falling; stretch on take-off.
            const step = Math.max(0, rat.hopTotal - rat.hopLeft.length - 1);
            const total = Math.max(1, rat.hopTotal);
            const a = flightAt(flightPath, Math.max(0, (step + t - 0.04) / total));
            const b = flightAt(flightPath, Math.min(1, (step + t + 0.04) / total));
            const tilt = Math.atan2(b.r - a.r, Math.abs(b.c - a.c) || 0.001) * rat.dir * TILT;
            const arc = (step + t) / Math.max(1, rat.hopTotal);
            const pull = Math.max(0, 1 - arc / STRETCH_ARC);
            sx = 1 - 0.05 * pull;
            sy = 1 + 0.08 * pull;
            // Turn about the body, not the feet, or the lean swings the rat sideways.
            image.setOrigin(0.5, BODY_PIVOT).setRotation(Math.max(-MAX_TILT, Math.min(MAX_TILT, tilt)));
            image.setScale(RUN_SCALE * shrink * sx, RUN_SCALE * shrink * sy);
            image.setPosition(x, feet - (1 - BODY_PIVOT) * image.frame.realHeight * RUN_SCALE);
            return { x, y: feet - RAT_BODY };
        }
        if (squash > 0) {
            sx = 1 + 0.12 * squash;
            sy = 1 - 0.16 * squash;
        }
        image.setOrigin(0.5, 1).setScale(RUN_SCALE * shrink * sx, RUN_SCALE * shrink * sy).setPosition(x, feet);
        return { x, y: feet - RAT_BODY };
    }
}