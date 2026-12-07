import { COLS, ROWS } from './theme';
import { LevelDef } from './levels';
<<<<<<< HEAD

export type Dir = 1 | -1;
export const TOOLS = ['block', 'spring', 'ladder', 'ramp', 'fan', 'gate'] as const;
=======
import { hasTraps, plainTile, Traps } from './traps';

export type Dir = 1 | -1;
export const TOOLS = ['block', 'spring', 'ladder', 'ramp', 'fan', 'gate', 'hay', 'plank', 'catapult', 'lantern', 'umbrella', 'hourglass', 'cheese'] as const;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
export type Tool = (typeof TOOLS)[number];
export type Item =
    | { kind: 'block' }
    | { kind: 'ladder' }
<<<<<<< HEAD
    | { kind: 'spring'; dir: Dir }
    | { kind: 'ramp'; dir: Dir }
    | { kind: 'fan'; dir: Dir }
    | { kind: 'gate'; dir: Dir };
export type PlaceResult = 'placed' | 'removed' | 'flipped' | 'nope';

export function makeItem(tool: Tool, dir: Dir = 1): Item {
    if (tool === 'block') return { kind: 'block' };
    if (tool === 'ladder') return { kind: 'ladder' };
    return { kind: tool, dir };
}

export function itemDir(item: Item): Dir {
    return item.kind === 'block' || item.kind === 'ladder' ? 1 : item.dir;
}

export const WALK_MS = 220;
export const FALL_MS = 90;
export const HOP_MS = 110;
=======
    | { kind: 'hay' }
    | { kind: 'plank' }
    | { kind: 'lantern' }
    | { kind: 'umbrella' }
    | { kind: 'hourglass' }
    | { kind: 'cheese' }
    | { kind: 'spring'; dir: Dir }
    | { kind: 'ramp'; dir: Dir }
    | { kind: 'fan'; dir: Dir }
    | { kind: 'gate'; dir: Dir }
    | { kind: 'catapult'; dir: Dir };
export type PlaceResult = 'placed' | 'removed' | 'flipped' | 'nope';

/** Pieces with no way to face: they act the same whichever side a rat comes from. */
export const UNDIRECTED: ReadonlyArray<Tool> = ['block', 'ladder', 'hay', 'plank', 'lantern', 'umbrella', 'hourglass', 'cheese'];

export function makeItem(tool: Tool, dir: Dir = 1): Item {
    if (UNDIRECTED.includes(tool)) return { kind: tool } as Item;
    return { kind: tool, dir } as Item;
}

export function itemDir(item: Item): Dir {
    return 'dir' in item ? item.dir : 1;
}

/** Does this piece point a way the player can flip? */
export function hasDir(item: Item): item is Extract<Item, { dir: Dir }> {
    return 'dir' in item;
}

/**
 * One step of the world. The game, the hints and the level checker all step by exactly this, never
 * by the frame time: timed traps (doors, vents, clocks, belts) end the same way on every screen.
 */
export const SIM_STEP_MS = 16;
export const WALK_MS = 220;
export const FALL_MS = 90;
export const HOP_MS = 110;
/** A rat under an open umbrella drifts down a cell in this long, and lands safely from any height. */
export const GLIDE_MS = 300;
/** A rat stops at the hourglass for this long while the sand runs through. */
export const HOURGLASS_MS = 1000;
/** The cheese lure: smelt this many cells along the floor with nothing in between. */
export const CHEESE_RANGE = 4;
/** A rat that smells cheese stops to sniff, then turns; eating it takes a moment more. */
export const SNIFF_MS = 260;
export const NIBBLE_MS = 640;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

/** Arc of a spring: four tiles forward, up and back down to the same height. */
export const HOP_STEPS: ReadonlyArray<readonly [number, number]> = [
    [1, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [1, 1],
];

/** Fan shove: three tiles straight ahead, no rise. Stops cold under a low beam. */
export const FAN_STEPS: ReadonlyArray<readonly [number, number]> = [
    [1, 0],
    [1, 0],
    [1, 0],
];

<<<<<<< HEAD
=======
/** Catapult throw: up three, along two, down three — eight cells forward. */
export const CATAPULT_STEPS: ReadonlyArray<readonly [number, number]> = [
    [1, -1], [1, -1], [1, -1], [1, 0], [1, 0], [1, 1], [1, 1], [1, 1],
];

>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
export interface Hole {
    c: number;
    r: number;
    dir: Dir;
}

export interface Rat {
    id: number;
    c: number;
    r: number;
    dir: Dir;
    fromC: number;
    fromR: number;
    toC: number;
    toR: number;
    t: number;
    moving: boolean;
    kind: 'walk' | 'fall' | 'hop' | 'climb';
    hopLeft: Array<[number, number]>;
<<<<<<< HEAD
    hold: number;
    /** Launcher already refused this visit, so the rat can step off instead of looping. */
    skip: boolean;
=======
    /** Cells in the current hop or launch, so its animation can spread over the whole arc. */
    hopTotal: number;
    /** The cells of the current launch, starting with the cell it began on, for drawing a smooth arc. */
    hopPath: Array<[number, number]>;
    hold: number;
    /** Launcher already refused this visit, so the rat can step off instead of looping. */
    skip: boolean;
    /** Going down a ladder: it was boxed in at the top, so it climbs back down instead of waiting there. */
    down?: boolean;
    /** Carries an umbrella: its next fall is a slow, safe glide, after which the umbrella is spent. */
    umbrella?: boolean;
    /** The current (or last) fall was under an open umbrella. */
    glided?: boolean;
    /** The hourglass cell it has already waited at, so it walks on once the sand has run. */
    waited?: string;
    /** Cheese cells it has had a bite of: it smells those no more. */
    fed?: Set<string>;
    /** What it is doing at a piece, for the drawing: waiting, sniffing or nibbling, since world time `at`. */
    busy?: { what: 'wait' | 'sniff' | 'nibble'; at: number };
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    saved: boolean;
    died: boolean;
    exit: number;
}

/** A brick rectangle that drops down its shaft and seals the walk, unless a block props it. */
export interface Slab {
    c0: number;
    c1: number;
    home: number;
    h: number;
    top: number;
    seal: number;
    acc: number;
}

<<<<<<< HEAD
const SLAB_HANG = 480;
=======
export const SLAB_HANG = 480;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
const SLAB_STEP = 220;
const SAW_RANGE = 3;
const SAW_RISE_MS = 240;

/** Semicircular blade in the floor. `r` is the walk cell it cuts once it has risen. */
export interface Saw {
    c: number;
    r: number;
    rise: number;
    armed: boolean;
}

/** `>` `<` `v` `^` lunge at a rat. `F` flees ahead of her. Touching copies of one mark move together. */
export const SLIDE_CHARS = ['>', 'v', '<', '^'] as const;
export type SlideKind = 'meet' | 'flee';

export function slideKind(ch: string): SlideKind | null {
    if (ch === 'F') return 'flee';
    if (ch === '>' || ch === '<' || ch === 'v' || ch === '^') return 'meet';
    return null;
}

export interface SlideCell {
    c: number;
    r: number;
}

export interface Slide {
    cells: SlideCell[];
    homes: SlideCell[];
    kind: SlideKind;
    dc: -1 | 0 | 1;
    dr: -1 | 0 | 1;
    acc: number;
}

const SLIDE_STEP = 220;
/** A fleeing brick starts this many cells before the rat reaches it. */
const FLEE_AHEAD = 4;

export function slideVector(ch: string): { dc: -1 | 0 | 1; dr: -1 | 0 | 1 } | null {
    if (ch === '>') return { dc: 1, dr: 0 };
    if (ch === '<') return { dc: -1, dr: 0 };
    if (ch === 'v') return { dc: 0, dr: 1 };
    if (ch === '^') return { dc: 0, dr: -1 };
    return null;
}

export interface World {
    level: LevelDef;
    items: (Item | null)[][];
    holes: Hole[];
    slabs: Slab[];
    saws: Saw[];
    slides: Slide[];
    rats: Rat[];
    left: Record<Tool, number>;
    spawned: number;
    saved: number;
    dead: number;
    spawnAcc: number;
    time: number;
    running: boolean;
    finished: null | 'win' | 'lose';
<<<<<<< HEAD
    nextId: number;
}

export function createWorld(level: LevelDef): World {
=======
    /** Why a run was lost when no rat died: the rats went round in circles (see LOOP_MS). */
    lostBy: null | 'loop';
    /** Spawned, saved and lost at the last change, and the world time of that change. */
    progress: string;
    quietSince: number;
    nextId: number;
    /** Hidden traps and level machines, when the level has any (traps.ts). */
    traps: Traps | null;
    /** World time of «Пуск»: the falling walls hang for a moment counted from it, not from the level opening. */
    runAt: number;
    /** Pieces in use this run, keyed "c,r": when an umbrella was last taken or a cheese last bitten, and how often. */
    used: Map<string, { at: number; count: number }>;
}

export function createWorld(source: LevelDef): World {
    // The run works on its own copy: traps open floors and drop bricks into these rows.
    const marks = source.rows;
    const level: LevelDef = { ...source, rows: marks.map((row) => [...row].map(plainTile).join('')) };
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    const items: (Item | null)[][] = [];
    for (let r = 0; r < ROWS; r++) {
        const row: (Item | null)[] = [];
        for (let c = 0; c < COLS; c++) row.push(null);
        items.push(row);
    }

    const holes: Hole[] = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const ch = level.rows[r][c];
            if (ch === 'H') holes.push({ c, r, dir: 1 });
            if (ch === 'h') holes.push({ c, r, dir: -1 });
        }
    }
    if (holes.length === 0) {
        throw new Error(`${level.name} has no rat hole`);
    }

<<<<<<< HEAD
    return {
=======
    const world: World = {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        level,
        items,
        holes,
        slabs: findSlabs(level.rows),
        saws: findSaws(level.rows),
        slides: findSlides(level.rows),
        rats: [],
        left: { ...level.kit },
        spawned: 0,
        saved: 0,
        dead: 0,
        spawnAcc: 0,
        time: 0,
        running: false,
        finished: null,
<<<<<<< HEAD
        nextId: 1,
    };
=======
        lostBy: null,
        progress: '',
        quietSince: 0,
        nextId: 1,
        traps: null,
        used: new Map(),
        runAt: 0,
    };
    if (hasTraps(marks, source.traps)) world.traps = new Traps(world, marks, source.traps);
    return world;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
}

export function startRun(world: World) {
    if (world.running || world.finished) return;
    world.running = true;
<<<<<<< HEAD
=======
    world.runAt = world.time;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    world.spawnAcc = world.level.spawnEvery - 260;
}

export function slabCovers(slab: Slab, c: number, r: number): boolean {
    return c >= slab.c0 && c <= slab.c1 && r >= slab.top && r < slab.top + slab.h;
}

function slabSealed(slab: Slab): boolean {
    return slab.top + slab.h - 1 >= slab.seal;
}

export function isSolid(world: World, c: number, r: number): boolean {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    if (world.level.rows[r][c] === '#') return true;
    if (world.items[r][c]?.kind === 'block') return true;
    if (world.slides.some((slide) => slideCovers(slide, c, r))) return true;
    return world.slabs.some((slab) => slabCovers(slab, c, r));
}

export function slideCovers(slide: Slide, c: number, r: number): boolean {
    return slide.cells.some((cell) => cell.c === c && cell.r === r);
}

/** 0..1 shift toward the next cell while the block is stepping. */
export function slideTravel(slide: Slide): number {
    if (slide.acc <= 0) return 0;
    return Math.min(1, slide.acc / SLIDE_STEP);
}

function wallSeals(world: World, c: number, r: number): boolean {
    return world.slabs.some((slab) => slabSealed(slab) && slabCovers(slab, c, r));
}

/** Pixel shift in tiles: a hover before the run, then a slide toward the next row. */
export function slabSlide(world: World, slab: Slab, elapsed: number): number {
    if (!world.running) return Math.sin(elapsed / 240) * 0.07;
<<<<<<< HEAD
    if (slabSealed(slab) || world.time < SLAB_HANG || slab.acc <= 0) return 0;
=======
    if (slabSealed(slab) || world.time - world.runAt < SLAB_HANG || slab.acc <= 0) return 0;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    return Math.min(1, slab.acc / SLAB_STEP);
}

function rowIs(rows: string[], r: number, c0: number, c1: number, ch: string): boolean {
    for (let c = c0; c <= c1; c++) if (rows[r][c] !== ch) return false;
    return true;
}

/** `W` is the hanging rectangle. `w` under it is the shaft, down to the walk it can seal. */
function findSlabs(rows: string[]): Slab[] {
    const seen: boolean[][] = Array.from({ length: ROWS }, () => Array<boolean>(COLS).fill(false));
    const slabs: Slab[] = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (rows[r][c] !== 'W' || seen[r][c]) continue;
            let c1 = c;
            while (c1 + 1 < COLS && rows[r][c1 + 1] === 'W') c1++;
            let r1 = r;
            while (r1 + 1 < ROWS && rowIs(rows, r1 + 1, c, c1, 'W')) r1++;
            for (let y = r; y <= r1; y++) {
                for (let x = c; x <= c1; x++) seen[y][x] = true;
            }
            let seal = r1;
            for (let y = r1 + 1; y < ROWS && rowIs(rows, y, c, c1, 'w'); y++) seal = y;
            if (seal === r1) continue;
            slabs.push({ c0: c, c1, home: r, h: r1 - r + 1, top: r, seal, acc: 0 });
        }
    }
    return slabs;
}

<<<<<<< HEAD
function canDrop(world: World, slab: Slab): boolean {
=======
export function canDrop(world: World, slab: Slab): boolean {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    const next = slab.top + slab.h;
    if (next > slab.seal || next >= ROWS) return false;
    for (let c = slab.c0; c <= slab.c1; c++) {
        if (isSolid(world, c, next)) return false;
    }
    return true;
}

function crush(world: World, slab: Slab) {
    for (const rat of world.rats) {
        if (rat.saved || rat.died) continue;
        const here = slabCovers(slab, rat.c, rat.r);
        const into = rat.moving && slabCovers(slab, rat.toC, rat.toR);
        if (here || into) killRat(world, rat);
    }
}

function findSaws(rows: string[]): Saw[] {
    const saws: Saw[] = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (rows[r][c] === 'Z') saws.push({ c, r, rise: 0, armed: false });
        }
    }
    return saws;
}

function sawReady(saw: Saw): boolean {
    return saw.rise >= 1;
}

function sawKills(world: World, c: number, r: number): boolean {
    return world.saws.some((saw) => sawReady(saw) && saw.c === c && saw.r === r);
}

function nearSaw(world: World, saw: Saw): boolean {
    return world.rats.some((rat) => {
        if (rat.saved || rat.died) return false;
        return Math.max(Math.abs(rat.c - saw.c), Math.abs(rat.r - saw.r)) <= SAW_RANGE;
    });
}

function findSlides(rows: string[]): Slide[] {
    const seen: boolean[][] = Array.from({ length: ROWS }, () => Array<boolean>(COLS).fill(false));
    const slides: Slide[] = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const kind = slideKind(rows[r][c]);
            if (!kind || seen[r][c]) continue;
            const vec = slideVector(rows[r][c]) ?? { dc: 0 as const, dr: 0 as const };
            const cells: SlideCell[] = [];
            const stack: SlideCell[] = [{ c, r }];
            seen[r][c] = true;
            const mark = rows[r][c];
            while (stack.length > 0) {
                const cell = stack.pop();
                if (!cell) break;
                cells.push({ c: cell.c, r: cell.r });
                for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
                    const nc = cell.c + dc;
                    const nr = cell.r + dr;
                    if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || seen[nr][nc]) continue;
                    if (rows[nr][nc] !== mark) continue;
                    seen[nr][nc] = true;
                    stack.push({ c: nc, r: nr });
                }
            }
            slides.push({
                cells,
                homes: cells.map((cell) => ({ c: cell.c, r: cell.r })),
                kind,
                dc: vec.dc,
                dr: vec.dr,
                acc: 0,
            });
        }
    }
    return slides;
}

function oppositeStep(dc: number, dr: number): { dc: -1 | 0 | 1; dr: -1 | 0 | 1 } {
    return {
        dc: dc > 0 ? -1 : dc < 0 ? 1 : 0,
        dr: dr > 0 ? -1 : dr < 0 ? 1 : 0,
    };
}

/** The cell this rat will enter next, and the way it is heading. */
<<<<<<< HEAD
function ratApproach(world: World, rat: Rat): { c: number; r: number; dc: -1 | 0 | 1; dr: -1 | 0 | 1 } | null {
=======
/** `plankFloor`: a plank in the rat's own cell holds it up, as it does in the walk rules. */
function ratApproach(world: World, rat: Rat, plankFloor = false): { c: number; r: number; dc: -1 | 0 | 1; dr: -1 | 0 | 1 } | null {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    if (rat.saved || rat.died) return null;
    if (rat.moving) {
        const dc = Math.sign(rat.toC - rat.fromC) as -1 | 0 | 1;
        const dr = Math.sign(rat.toR - rat.fromR) as -1 | 0 | 1;
        if (dc === 0 && dr === 0) return null;
        return { c: rat.toC, r: rat.toR, dc, dr };
    }
    const below = rat.r + 1;
<<<<<<< HEAD
    if (below >= ROWS || !isSolid(world, rat.c, below)) {
=======
    const onPlank = plankFloor && world.items[rat.r]?.[rat.c]?.kind === 'plank';
    if (below >= ROWS || (!isSolid(world, rat.c, below) && !onPlank)) {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        if (below >= ROWS) return null;
        return { c: rat.c, r: below, dc: 0, dr: 1 };
    }
    const nc = rat.c + rat.dir;
    if (nc < 0 || nc >= COLS) return null;
    return { c: nc, r: rat.r, dc: rat.dir, dr: 0 };
}

function slidePush(world: World, slide: Slide): { dc: -1 | 0 | 1; dr: -1 | 0 | 1 } | null {
    for (const rat of world.rats) {
<<<<<<< HEAD
        const step = ratApproach(world, rat);
=======
        // A rat waiting on a plank faces the brick: it lunges, as at a rat on the floor.
        const step = ratApproach(world, rat, true);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        if (!step || !slideCovers(slide, step.c, step.r)) continue;
        const back = oppositeStep(step.dc, step.dr);
        if (back.dc === 0 && back.dr === 0) continue;
        return back;
    }
    return null;
}

function canSlide(world: World, slide: Slide, dc: number, dr: number, blockRats = false): boolean {
    for (const cell of slide.cells) {
        const nc = cell.c + dc;
        const nr = cell.r + dr;
        if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) return false;
        if (slideCovers(slide, nc, nr)) continue;
        if (isSolid(world, nc, nr)) return false;
        if (blockRats && occupied(world, nc, nr)) return false;
    }
    return true;
}

function slideAim(world: World, slide: Slide): { dc: -1 | 0 | 1; dr: -1 | 0 | 1 } | null {
    for (const rat of world.rats) {
        if (rat.saved || rat.died) continue;
        const step = ratApproach(world, rat);
        if (!step) continue;
        let c = rat.c;
        let r = rat.r;
        if (step.dr === 0 && r + 1 < ROWS && slideCovers(slide, c, r + 1)) return { dc: step.dc, dr: 0 };
        for (let i = 1; i <= FLEE_AHEAD; i++) {
            c += step.dc;
            r += step.dr;
            if (c < 0 || r < 0 || c >= COLS || r >= ROWS) break;
            if (slideCovers(slide, c, r)) return { dc: step.dc, dr: step.dr };
            if (step.dr === 0 && r + 1 < ROWS && slideCovers(slide, c, r + 1)) return { dc: step.dc, dr: 0 };
            if (isSolid(world, c, r)) break;
        }
    }
    return null;
}

/** Step the brick can actually take: ahead, or up into the corridor when the floor blocks it. */
function fleeMove(world: World, slide: Slide): { dc: -1 | 0 | 1; dr: -1 | 0 | 1 } | null {
    const aim = slideAim(world, slide);
    if (!aim) return null;
    if (canSlide(world, slide, aim.dc, aim.dr, true)) return aim;
    if (aim.dr === 0 && canSlide(world, slide, aim.dc, -1, true)) return { dc: aim.dc, dr: -1 };
    if (aim.dr === 0 && canSlide(world, slide, 0, -1, true)) return { dc: 0, dr: -1 };
    return null;
}

function crushSlide(world: World, slide: Slide) {
    for (const rat of world.rats) {
        if (rat.saved || rat.died) continue;
        const here = slideCovers(slide, rat.c, rat.r);
        const into = rat.moving && slideCovers(slide, rat.toC, rat.toR);
        if (here || into) killRat(world, rat);
    }
}

function tickSlides(world: World, dt: number) {
    for (const slide of world.slides) {
        const flee = slide.kind === 'flee';
        const push = flee ? fleeMove(world, slide) : slidePush(world, slide);
        if (!push || !canSlide(world, slide, push.dc, push.dr, flee)) {
            slide.acc = 0;
            continue;
        }
        slide.dc = push.dc;
        slide.dr = push.dr;
        slide.acc += dt;
        while (slide.acc >= SLIDE_STEP) {
            const next = flee ? fleeMove(world, slide) : slidePush(world, slide);
            if (!next || next.dc !== push.dc || next.dr !== push.dr || !canSlide(world, slide, next.dc, next.dr, flee)) break;
            slide.acc -= SLIDE_STEP;
            for (const cell of slide.cells) {
                cell.c += next.dc;
                cell.r += next.dr;
            }
            if (!flee) crushSlide(world, slide);
        }
    }
}

function tickSaws(world: World, dt: number) {
    for (const saw of world.saws) {
        if (!saw.armed && nearSaw(world, saw)) saw.armed = true;
        if (!saw.armed || sawReady(saw)) continue;
        saw.rise = Math.min(1, saw.rise + dt / SAW_RISE_MS);
        if (!sawReady(saw)) continue;
        for (const rat of world.rats) {
            if (rat.saved || rat.died) continue;
            const here = rat.c === saw.c && rat.r === saw.r;
            const into = rat.moving && rat.toC === saw.c && rat.toR === saw.r;
            if (here || into) killRat(world, rat);
        }
    }
}

function tickSlabs(world: World, dt: number) {
<<<<<<< HEAD
    if (world.time < SLAB_HANG) return;
=======
    if (world.time - world.runAt < SLAB_HANG) return;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    for (const slab of world.slabs) {
        if (slabSealed(slab)) continue;
        if (!canDrop(world, slab)) {
            slab.acc = 0;
            continue;
        }
        slab.acc += dt;
        while (slab.acc >= SLAB_STEP && canDrop(world, slab)) {
            slab.acc -= SLAB_STEP;
            slab.top += 1;
            crush(world, slab);
        }
    }
}

export function computeLaunch(
    world: World,
    c: number,
    r: number,
    dir: Dir,
    steps: ReadonlyArray<readonly [number, number]>,
): Array<[number, number]> {
    const path: Array<[number, number]> = [];
    let x = c;
    let y = r;
    for (const [dx, dy] of steps) {
        const nx = x + dx * dir;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) break;
        if (isSolid(world, nx, ny)) break;
        path.push([nx, ny]);
        x = nx;
        y = ny;
        const ch = world.level.rows[ny][nx];
        if (ch === 'G' || ch === 'g' || ch === 'X') break;
    }
    return path;
}

export function computeHop(world: World, c: number, r: number, dir: Dir): Array<[number, number]> {
    return computeLaunch(world, c, r, dir, HOP_STEPS);
}

export function previewCells(world: World, c: number, r: number, item: Item): Array<[number, number]> {
    if (item.kind === 'spring') return computeLaunch(world, c, r, item.dir, HOP_STEPS);
    if (item.kind === 'fan') return computeLaunch(world, c, r, item.dir, FAN_STEPS);
<<<<<<< HEAD
=======
    if (item.kind === 'catapult') return computeLaunch(world, c, r, item.dir, CATAPULT_STEPS);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    if (item.kind === 'ramp') {
        const nx = c + item.dir;
        const ny = r - 1;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || isSolid(world, nx, ny)) return [];
        return [[nx, ny]];
    }
    if (item.kind === 'ladder') {
        const stacked = r > 0 && world.items[r - 1][c]?.kind === 'ladder';
        if (stacked) return [];
        const exits: Array<[number, number]> = [];
        for (const dir of [1, -1] as const) {
            const nx = c + dir;
            if (nx < 0 || nx >= COLS || isSolid(world, nx, r)) continue;
            if (world.level.rows[r][nx] === 'X') continue;
            exits.push([nx, r]);
        }
        return exits;
    }
    return [];
}

function occupied(world: World, c: number, r: number): boolean {
    return world.rats.some((rat) => {
        if (rat.saved || rat.died) return false;
        if (rat.c === c && rat.r === r) return true;
        return rat.moving && rat.toC === c && rat.toR === r;
    });
}

function cellOpen(world: World, c: number, r: number): boolean {
    const ch = world.level.rows[r][c];
    if (ch === '.' || ch === 'w' || ch === 'Z') return true;
    if (slideKind(ch) && !world.slides.some((slide) => slideCovers(slide, c, r))) return true;
    return false;
}

export function canPlace(world: World, c: number, r: number): boolean {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    if (!cellOpen(world, c, r)) return false;
    if (world.slabs.some((slab) => slabCovers(slab, c, r))) return false;
    if (world.items[r][c]) return false;
    if (occupied(world, c, r)) return false;
<<<<<<< HEAD
=======
    if (world.traps?.blocksPlacement(c, r)) return false;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    return true;
}

export function placeItem(world: World, c: number, r: number, item: Item): boolean {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    if (!cellOpen(world, c, r)) return false;
    if (world.slabs.some((slab) => slabCovers(slab, c, r))) return false;
    if (world.items[r][c]) return false;
    if (world.left[item.kind] <= 0) return false;
    world.items[r][c] = item;
    world.left[item.kind]--;
    return true;
}

function removeItem(world: World, c: number, r: number): boolean {
    const item = world.items[r]?.[c];
    if (!item) return false;
    world.items[r][c] = null;
    world.left[item.kind]++;
    return true;
}

export function handleCell(world: World, c: number, r: number, tool: Tool, button: 'left' | 'right'): PlaceResult {
    if (world.finished) return 'nope';
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return 'nope';
    const item = world.items[r][c];
    if (button === 'right') {
        return removeItem(world, c, r) ? 'removed' : 'nope';
    }
<<<<<<< HEAD
    if (item && item.kind !== 'block' && item.kind !== 'ladder') {
=======
    if (item && hasDir(item)) {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        item.dir = item.dir === 1 ? -1 : 1;
        return 'flipped';
    }
    if (item) {
        return removeItem(world, c, r) ? 'removed' : 'nope';
    }
    if (!canPlace(world, c, r)) return 'nope';
    if (world.left[tool] <= 0) return 'nope';
    world.items[r][c] = makeItem(tool, 1);
    world.left[tool]--;
    return 'placed';
}

function duration(rat: Rat): number {
<<<<<<< HEAD
    if (rat.kind === 'fall') return FALL_MS;
=======
    if (rat.kind === 'fall') return rat.glided ? GLIDE_MS : FALL_MS;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    if (rat.kind === 'hop') return HOP_MS;
    return WALK_MS;
}

function launch(rat: Rat, path: Array<[number, number]>, dir: Dir) {
    rat.dir = dir;
    rat.skip = false;
    rat.hopLeft = path.slice(1);
<<<<<<< HEAD
=======
    rat.hopTotal = path.length;
    rat.hopPath = [[rat.c, rat.r], ...path];
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    startMove(rat, path[0][0], path[0][1], 'hop');
}

function refuse(rat: Rat) {
    rat.skip = true;
    rat.dir = rat.dir === 1 ? -1 : 1;
    rat.hold = WALK_MS * 0.45;
}

function startMove(rat: Rat, c: number, r: number, kind: Rat['kind']) {
    rat.fromC = rat.c;
    rat.fromR = rat.r;
    rat.toC = c;
    rat.toR = r;
    rat.kind = kind;
    rat.t = 0;
    rat.moving = true;
<<<<<<< HEAD
=======
    if (kind === 'fall') rat.glided = !!rat.umbrella;
    rat.busy = undefined;
}

/** Floor under the rat here: solid ground, or a plank laid in its own cell. */
function standing(world: World, rat: Rat): boolean {
    const below = rat.r + 1;
    return below < ROWS && (isSolid(world, rat.c, below) || world.items[rat.r][rat.c]?.kind === 'plank');
}

function markUsed(world: World, key: string) {
    const was = world.used.get(key);
    world.used.set(key, { at: world.time, count: (was?.count ?? 0) + 1 });
}

/** Cheese a rat standing here can smell: on its floor, within range, nothing solid in between, not yet tasted. */
export function smeltCheese(world: World, c0: number, r: number, fed?: Set<string>): number | null {
    for (let d = 1; d <= CHEESE_RANGE; d++) {
        for (const side of [-1, 1] as const) {
            const c = c0 + side * d;
            if (c < 0 || c >= COLS) continue;
            if (world.items[r][c]?.kind !== 'cheese' || fed?.has(`${c},${r}`)) continue;
            let clear = true;
            for (let x = Math.min(c0, c) + 1; x < Math.max(c0, c); x++) if (isSolid(world, x, r)) clear = false;
            if (clear) return c;
        }
    }
    return null;
}

/**
 * The umbrella, the hourglass and the cheese, for a rat that has just reached a cell. True when the
 * rat stops here for now (it waits, sniffs or eats); the usual rules run once it is done.
 */
function newPieces(world: World, rat: Rat, item: Item | null): boolean {
    const key = `${rat.c},${rat.r}`;
    // Each rat takes an umbrella from the stand in passing (even falling past it); another rises in its place.
    if (item?.kind === 'umbrella' && !rat.umbrella) {
        markUsed(world, key);
        rat.umbrella = true;
        rat.glided = false;
    }
    const floor = standing(world, rat);
    // Down safely under the umbrella: it folds and is gone.
    if (floor && rat.umbrella && rat.glided) rat.umbrella = false;
    if (item?.kind !== 'hourglass') rat.waited = undefined;
    if (!floor) return false;
    if (item?.kind === 'hourglass' && rat.waited !== key) {
        rat.waited = key;
        rat.hold = HOURGLASS_MS;
        rat.busy = { what: 'wait', at: world.time };
        return true;
    }
    // A bite of each cheese for each rat: then it walks on the way it came, no longer drawn by it.
    if (item?.kind === 'cheese' && !rat.fed?.has(key)) {
        rat.fed = new Set([...(rat.fed ?? []), key]);
        markUsed(world, key);
        rat.hold = NIBBLE_MS;
        rat.busy = { what: 'nibble', at: world.time };
        return true;
    }
    const cheese = smeltCheese(world, rat.c, rat.r, rat.fed);
    if (cheese !== null) {
        const toward: Dir = cheese > rat.c ? 1 : -1;
        if (rat.dir !== toward) {
            rat.dir = toward;
            rat.hold = SNIFF_MS;
            rat.busy = { what: 'sniff', at: world.time };
            return true;
        }
    }
    return false;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
}

function saveRat(world: World, rat: Rat) {
    if (rat.saved || rat.died) return;
    rat.saved = true;
    rat.moving = false;
    rat.hopLeft = [];
    rat.exit = 0;
    world.saved++;
}

function killRat(world: World, rat: Rat) {
    if (rat.saved || rat.died) return;
    rat.died = true;
    rat.moving = false;
    rat.hopLeft = [];
    rat.exit = 0;
    world.dead++;
}

function decide(world: World, rat: Rat) {
    if (rat.saved || rat.died) return;
    const ch = world.level.rows[rat.r][rat.c];
    if (ch === 'G' || ch === 'g') {
        saveRat(world, rat);
        return;
    }
    if (ch === 'X' || wallSeals(world, rat.c, rat.r) || sawKills(world, rat.c, rat.r)) {
        killRat(world, rat);
        return;
    }

    const item = world.items[rat.r][rat.c];
<<<<<<< HEAD
    const launcher = item?.kind === 'spring' || item?.kind === 'fan' || item?.kind === 'ramp';
    if (!launcher) rat.skip = false;

    if ((item?.kind === 'spring' || item?.kind === 'fan') && !rat.skip) {
        const steps = item.kind === 'spring' ? HOP_STEPS : FAN_STEPS;
=======
    if (newPieces(world, rat, item)) return;
    const launcher = item?.kind === 'spring' || item?.kind === 'fan' || item?.kind === 'ramp' || item?.kind === 'catapult';
    if (!launcher) rat.skip = false;

    if ((item?.kind === 'spring' || item?.kind === 'fan' || item?.kind === 'catapult') && !rat.skip) {
        const steps = item.kind === 'spring' ? HOP_STEPS : item.kind === 'catapult' ? CATAPULT_STEPS : FAN_STEPS;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        const path = computeLaunch(world, rat.c, rat.r, item.dir, steps);
        if (path.length === 0) {
            refuse(rat);
            return;
        }
        launch(rat, path, item.dir);
        return;
    }

<<<<<<< HEAD
    if (item?.kind === 'ladder') {
        const aboveR = rat.r - 1;
        const above = aboveR >= 0 ? world.items[aboveR][rat.c] : null;
        if (above?.kind === 'ladder' && !isSolid(world, rat.c, aboveR)) {
=======
    if (item?.kind !== 'ladder') rat.down = false;
    if (item?.kind === 'ladder') {
        const aboveR = rat.r - 1;
        const above = aboveR >= 0 ? world.items[aboveR][rat.c] : null;
        if (!rat.down && above?.kind === 'ladder' && !isSolid(world, rat.c, aboveR)) {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            startMove(rat, rat.c, aboveR, 'climb');
            return;
        }
        const back: Dir = rat.dir === 1 ? -1 : 1;
        for (const dir of [rat.dir, back]) {
            const nx = rat.c + dir;
            if (nx >= 0 && nx < COLS && !isSolid(world, nx, rat.r)) {
                rat.dir = dir;
<<<<<<< HEAD
=======
                rat.down = false;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
                startMove(rat, nx, rat.r, 'walk');
                return;
            }
        }
<<<<<<< HEAD
=======
        // Walls on both sides: down the ladder again, and off its foot if there is air below.
        const belowR = rat.r + 1;
        if (belowR < ROWS && !isSolid(world, rat.c, belowR)) {
            rat.down = true;
            startMove(rat, rat.c, belowR, world.items[belowR][rat.c]?.kind === 'ladder' ? 'climb' : 'fall');
            return;
        }
        rat.down = false;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        rat.hold = WALK_MS * 0.45;
        return;
    }

    if (item?.kind === 'ramp' && !rat.skip) {
        const nx = rat.c + item.dir;
        const ny = rat.r - 1;
        if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && !isSolid(world, nx, ny)) {
            rat.dir = item.dir;
<<<<<<< HEAD
=======
            rat.hopTotal = 1;
            rat.hopPath = [[rat.c, rat.r], [nx, ny]];
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            startMove(rat, nx, ny, 'hop');
            return;
        }
        refuse(rat);
        return;
    }

    if (item?.kind === 'gate') rat.dir = item.dir;

    const below = rat.r + 1;
    if (below >= ROWS) {
        killRat(world, rat);
        return;
    }
<<<<<<< HEAD
    if (!isSolid(world, rat.c, below)) {
=======
    // A plank laid in the cell is a floor: no fall, and a belt under it does nothing.
    if (!isSolid(world, rat.c, below) && item?.kind !== 'plank') {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        startMove(rat, rat.c, below, 'fall');
        return;
    }

    const nc = rat.c + rat.dir;
    const ahead = nc >= 0 && nc < COLS ? world.slides.find((slide) => slideCovers(slide, nc, rat.r)) : undefined;
    const floorAhead = nc >= 0 && nc < COLS && rat.r + 1 < ROWS
        ? world.slides.find((slide) => slide.kind === 'flee' && slideCovers(slide, nc, rat.r + 1))
        : undefined;
    if (ahead?.kind === 'meet' && canSlide(world, ahead, rat.dir === 1 ? -1 : 1, 0)) {
        rat.hold = WALK_MS * 0.35;
        return;
    }
    if ((ahead?.kind === 'flee' && fleeMove(world, ahead)) || (floorAhead && fleeMove(world, floorAhead))) {
        rat.hold = WALK_MS * 0.35;
        return;
    }
    if (nc >= 0 && nc < COLS && (wallSeals(world, nc, rat.r) || sawKills(world, nc, rat.r))) {
        killRat(world, rat);
        return;
    }
    if (nc < 0 || nc >= COLS || isSolid(world, nc, rat.r)) {
        rat.dir = rat.dir === 1 ? -1 : 1;
        rat.hold = WALK_MS * 0.45;
        return;
    }
    startMove(rat, nc, rat.r, 'walk');
}

function tickRat(world: World, rat: Rat, dt: number) {
    if (rat.saved || rat.died) return;

    if (rat.moving) {
        rat.t += dt / duration(rat);
        if (rat.t < 1) return;
        rat.c = rat.toC;
        rat.r = rat.toR;
        rat.t = 0;
        rat.moving = false;
        if (world.level.rows[rat.r][rat.c] === 'X' || wallSeals(world, rat.c, rat.r) || sawKills(world, rat.c, rat.r)) {
            killRat(world, rat);
            return;
        }
        if (isSolid(world, rat.c, rat.r)) {
            rat.c = rat.fromC;
            rat.r = rat.fromR;
            rat.hopLeft = [];
            rat.dir = rat.dir === 1 ? -1 : 1;
            rat.hold = 120;
            return;
        }
        if (rat.hopLeft.length > 0) {
            const next = rat.hopLeft[0];
            if (!isSolid(world, next[0], next[1]) && next[1] >= 0 && next[1] < ROWS && next[0] >= 0 && next[0] < COLS) {
                rat.hopLeft.shift();
                startMove(rat, next[0], next[1], 'hop');
                return;
            }
            rat.hopLeft = [];
        }
        decide(world, rat);
        return;
    }

    if (rat.hold > 0) {
        rat.hold -= dt;
        if (rat.hold > 0) return;
        rat.hold = 0;
<<<<<<< HEAD
=======
        rat.busy = undefined;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    }
    decide(world, rat);
}

function spawn(world: World): boolean {
    const hole = world.holes[world.spawned % world.holes.length];
    if (isSolid(world, hole.c, hole.r)) return false;
    if (occupied(world, hole.c, hole.r)) return false;
    const rat: Rat = {
        id: world.nextId++,
        c: hole.c,
        r: hole.r,
        dir: hole.dir,
        fromC: hole.c,
        fromR: hole.r,
        toC: hole.c,
        toR: hole.r,
        t: 0,
        moving: false,
        kind: 'walk',
        hopLeft: [],
<<<<<<< HEAD
=======
        hopTotal: 0,
        hopPath: [],
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        hold: 0,
        skip: false,
        saved: false,
        died: false,
        exit: 0,
    };
    world.rats.push(rat);
    world.spawned++;
    return true;
}

export function tick(world: World, dt: number) {
    world.time += dt;
    for (const rat of world.rats) {
        if (rat.saved || rat.died) rat.exit += dt;
    }
    if (!world.running || world.finished) return;

<<<<<<< HEAD
=======
    world.traps?.before(dt);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    tickSlabs(world, dt);
    tickSaws(world, dt);
    tickSlides(world, dt);

    if (world.spawned < world.level.quota) {
        world.spawnAcc += dt;
        while (world.spawnAcc >= world.level.spawnEvery && world.spawned < world.level.quota) {
            if (!spawn(world)) break;
            world.spawnAcc -= world.level.spawnEvery;
        }
    }

    for (const rat of world.rats) tickRat(world, rat, dt);
<<<<<<< HEAD

    if (world.saved >= world.level.quota) world.finished = 'win';
    else if (world.dead > 0) world.finished = 'lose';
=======
    world.traps?.after();

    if (world.saved >= world.level.quota) world.finished = 'win';
    else if (world.dead > 0) world.finished = 'lose';
    else noticeLoop(world);
}

/**
 * Every rat is out, and for this long none has reached the cage or been lost: they are going round
 * in circles and never will. No winning build of any level is quiet for more than about 10.5 s.
 */
export const LOOP_MS = 20000;

function noticeLoop(world: World) {
    const progress = `${world.spawned}/${world.saved}/${world.dead}`;
    if (progress !== world.progress) {
        world.progress = progress;
        world.quietSince = world.time;
        return;
    }
    if (world.spawned < world.level.quota || world.time - world.quietSince < LOOP_MS) return;
    world.finished = 'lose';
    world.lostBy = 'loop';
}

/**
 * Plays the level through with these pieces, off screen, and returns the ways rats
 * actually stepped off each ladder cell, keyed `"c,r"`. A ladder no rat reached has no entry.
 * The run carries on past a lost rat so ladders further along are still seen.
 */
export function traceLadderExits(level: LevelDef, items: (Item | null)[][]): Map<string, Set<Dir>> {
    const sim = createWorld(level);
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const item = items[r][c];
            if (item) sim.items[r][c] = { ...item };
        }
    }
    startRun(sim);
    const exits = new Map<string, Set<Dir>>();
    const seen = new Map<number, string>();
    for (let frame = 0; frame < 20000; frame++) {
        sim.finished = null;
        tick(sim, 16);
        for (const rat of sim.rats) {
            if (rat.saved || rat.died || !rat.moving || rat.kind !== 'walk') continue;
            const move = `${rat.fromC},${rat.fromR}>${rat.toC},${rat.toR}`;
            if (seen.get(rat.id) === move) continue;
            seen.set(rat.id, move);
            if (sim.items[rat.fromR][rat.fromC]?.kind !== 'ladder') continue;
            const key = `${rat.fromC},${rat.fromR}`;
            const dirs = exits.get(key) ?? new Set<Dir>();
            dirs.add(rat.toC > rat.fromC ? 1 : -1);
            exits.set(key, dirs);
        }
        const done = sim.spawned >= level.quota && sim.rats.every((rat) => rat.saved || rat.died);
        if (done) break;
    }
    return exits;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
}

export function ratProgress(rat: Rat): { c: number; r: number; lift: number } {
    if (!rat.moving) return { c: rat.c, r: rat.r, lift: 0 };
    const t = Math.max(0, Math.min(1, rat.t));
<<<<<<< HEAD
    const e = rat.kind === 'walk' ? t * t * (3 - 2 * t) : t;
=======
    // Even speed: with a run cycle playing, easing inside each cell reads as a stutter.
    const e = t;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    const lift = rat.kind === 'hop' ? Math.sin(t * Math.PI) : 0;
    return {
        c: rat.fromC + (rat.toC - rat.fromC) * e,
        r: rat.fromR + (rat.toR - rat.fromR) * e,
        lift,
    };
}
