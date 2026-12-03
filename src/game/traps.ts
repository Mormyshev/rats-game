/**
 * Hidden traps and level machines: the rules only, no drawing. `tick` in logic.ts runs them
 * around every step, so the game, the hints and the level checker all see the same run.
 *
 * Level marks (in `LevelDef.rows`, translated to plain tiles for the core rules):
 *   C false floor        I invisible wall     P pressure plate     B bars the plate opens for good
 *   D bars the plate opens for a moment       N invisible bridge   T trapdoor (Q: the fake cage over it)
 *   L loose ceiling brick M mousetrap in hay  V turnstile          K oil slick       Y cobweb
 *   A draught vent       J cloner             O rhythm platform    % domino slab     ! hidden burrow
 *   E belt floor         & scale pan          = bridge the scales lift              * rocks noise drops
 * Settings that do not fit in a cell (pipes, cat, timings, ...) live in `LevelDef.traps`.
 *
 * Every timing counts world time from «Пуск», so a run is the same every time it is played.
 */
import {
    CATAPULT_STEPS, computeLaunch, FALL_MS, FAN_STEPS, hasDir, HOP_MS, isSolid, ratProgress, WALK_MS,
    type Dir, type Item, type Rat, type World,
} from './logic';
import { COLS, ROWS } from './theme';

export interface PipeDef { mouth: [number, number]; exit: [number, number]; dir: Dir; rusty: boolean }

export interface TrapConfig {
    pipes?: PipeDef[];
    /** Unlit cellar: only light shows the board (a lantern piece lights it). Drawing only. */
    dark?: boolean;
    water?: { c0: number; c1: number; floor: number; rim: number };
    cat?: { c: number; r: number };
    rhythm?: { period: number; on: number; offset: number };
    draft?: { period: number; on: number; offset: number };
    sneakAfter?: number;
    belt?: { dir: Dir };
    scales?: { pan: [number, number] };
    magnet?: [number, number];
    noise?: { limit: number };
    bait?: [number, number];
    crow?: [number, number];
    cliff?: { deadly: number };
    rusty?: { c: number; r: number; uses: number };
    mirror?: { c0: number; c1: number; r0: number; r1: number };
    cageTimer?: number;
}

/** Marks that are solid for the core rules, and marks that are open. */
const SOLID_MARKS = 'CIBPNTLDO%E&';
const OPEN_MARKS = 'QMVKYAJ!=*';
export const TRAP_MARKS = SOLID_MARKS + OPEN_MARKS;

/** What the core rules see in a cell. */
export function plainTile(ch: string): string {
    if (SOLID_MARKS.includes(ch)) return '#';
    if (OPEN_MARKS.includes(ch)) return '.';
    return ch;
}

/** What the brick painter draws: pressure plates and belts sit on brick; other marks are drawn by the trap view. */
export function lookTile(ch: string): string {
    if (ch === 'P' || ch === 'E') return '#';
    if (TRAP_MARKS.includes(ch)) return '.';
    return ch;
}

export function hasTraps(rows: string[], config?: TrapConfig): boolean {
    if (config && Object.keys(config).length > 0) return true;
    return rows.some((row) => [...row].some((ch) => TRAP_MARKS.includes(ch)));
}

export type TrapEventKind =
    | 'crack' | 'collapse' | 'ghost' | 'press' | 'gate-open' | 'gate-shut' | 'bridge' | 'trapdoor'
    | 'loose-wobble' | 'loose-fall' | 'loose-land' | 'snare' | 'snare-safe' | 'turn' | 'slip' | 'web'
    | 'pipe-in' | 'pipe-out' | 'gust' | 'clone' | 'cat' | 'domino' | 'domino-land' | 'sneak'
    | 'scales-up' | 'scales-down' | 'magnet' | 'magnet-drop' | 'bang' | 'rocks' | 'sniff' | 'eat'
    | 'crow' | 'crow-take' | 'soft-landing' | 'splat' | 'creak' | 'rusty-break' | 'cage-shut'
    | 'catapult' | 'drown';

export interface TrapEvent { kind: TrapEventKind; c: number; r: number; at: number; trap?: string }

/** Timings, shared with the trap view. */
export const TRAP_TIMING = {
    signal: 420,
    timerSignal: 160,
    timerOpen: 1500,
    gateOpen: 760,
    gateShut: 240,
    looseDelay: 140,
    web: 1300,
    pipe: 650,
    slideCells: 2,
    slideSpeed: 1.8,
    waterSpeed: 5.4,
    catPeriod: 3600,
    catSleep: 1700,
    catWake: 400,
    catRange: 5,
    domino: 320,
    sneakDelay: 650,
    magnetStep: 140,
    crowSwoop: 520,
    crowAfter: 900,
    scales: 500,
    rocksDelay: 250,
    rustyBreak: 260,
} as const;

const T = TRAP_TIMING;

/** On cell `c`,`r`: standing there, or more than `share` of the way into it. */
export function ratOn(rat: Rat, c: number, r: number, share = 0.5): boolean {
    if (rat.saved || rat.died) return false;
    if (!rat.moving) return rat.c === c && rat.r === r;
    return rat.toC === c && rat.toR === r && rat.t >= share;
}

export function kill(world: World, rat: Rat) {
    if (rat.saved || rat.died) return;
    rat.died = true;
    rat.moving = false;
    rat.hopLeft = [];
    rat.exit = 0;
    world.dead++;
}

export function setCell(world: World, c: number, r: number, ch: string) {
    const row = world.level.rows[r];
    if (row[c] === ch) return;
    world.level.rows[r] = row.slice(0, c) + ch + row.slice(c + 1);
}

function stepMs(rat: Rat): number {
    return rat.kind === 'fall' ? FALL_MS : rat.kind === 'hop' ? HOP_MS : WALK_MS;
}

/** Finish a rat's step by hand, so a trap can take it before the core rules decide its next move. */
function land(rat: Rat) {
    rat.c = rat.toC;
    rat.r = rat.toR;
    rat.fromC = rat.c;
    rat.fromR = rat.r;
    rat.t = 0;
    rat.moving = false;
    rat.hopLeft = [];
}

/** Throw a rat along `path` from where it stands, like a spring does. */
function throwRat(rat: Rat, path: Array<[number, number]>, dir: Dir) {
    rat.dir = dir;
    rat.skip = false;
    rat.hopLeft = path.slice(1);
    rat.hopTotal = path.length;
    rat.hopPath = [[rat.c, rat.r], ...path];
    rat.fromC = rat.c;
    rat.fromR = rat.r;
    rat.toC = path[0][0];
    rat.toR = path[0][1];
    rat.kind = 'hop';
    rat.t = 0;
    rat.moving = true;
}

export class Traps {
    readonly marks: string[];
    readonly config: TrapConfig;
    events: TrapEvent[] = [];
    /** Trap ids revealed during this run (for «found traps cost no star»). */
    readonly found = new Set<string>();
    runStart = -1;
    private hidden: Array<{ c: number; r: number; item: Item }> = [];

    // State, read by the trap view.
    crumbles: Array<{ c: number; r: number; stage: 0 | 1 | 2; visitors: Set<number>; first: number; at: number }> = [];
    ghosts: Array<{ c: number; r: number; revealed: boolean; at: number }> = [];
    plate: null | { c: number; r: number; pressed: boolean; at: number; presses: number[]; on: Set<number> } = null;
    gate: null | { c: number; r0: number; r1: number; timed: boolean; k: number; open: boolean } = null;
    bridge: null | { cells: Array<[number, number]>; lit: Map<string, number> } = null;
    trapdoor: null | { cells: Array<[number, number]>; cage: Array<[number, number]>; open: boolean; at: number } = null;
    looses: Array<{ c: number; r: number; land: number; state: 'hang' | 'wait' | 'fall' | 'down'; at: number; under: number; wobble: number }> = [];
    snares: Array<{ c: number; r: number; sprung: boolean; at: number; harmless: boolean }> = [];
    turns: Array<{ c: number; r: number; dir: Dir; at: number; inside: Set<number> }> = [];
    water: null | { c0: number; c1: number; floor: number; rim: number; level: number; splashes: Array<{ c: number; at: number }> } = null;
    oils: Array<{ c: number; r: number }> = [];
    sliding = new Map<number, number>();
    webs: Array<{ c: number; r: number; caught: Map<number, number> }> = [];
    pipes: PipeDef[] = [];
    travel = new Map<number, { until: number; pipe: PipeDef }>();
    pipeFound = new Set<number>();
    drafts: Array<{ c: number; r: number; gusts: number[] }> = [];
    cloner: null | { c: number; r: number; done: Set<number>; flashes: number[] } = null;
    clones = new Set<number>();
    cat: null | { c: number; r: number; visible: Set<string>; caughtAt: number } = null;
    rhythm: null | { cells: Array<[number, number]>; period: number; on: number; offset: number; state: boolean } = null;
    dominoes: Array<{ c: number; top: number; bottom: number; state: 'stand' | 'fall' | 'down'; at: number }> = [];
    sneak: null | { c: number; r: number; after: number; armedAt: number; at: number; done: boolean } = null;
    belt: Array<[number, number]> = [];
    scales: null | { pan: [number, number]; bridge: Array<[number, number]>; up: boolean; k: number } = null;
    magnet: null | { c: number; r: number; acc: number; pulling: boolean; dropped: Array<{ kind: Item['kind']; dir: Dir; c: number; r: number; at: number }> } = null;
    noise: null | { level: number; limit: number; rocks: Array<[number, number]>; fallAt: number; fallen: boolean; seen: Map<number, Rat['hopPath']> } = null;
    bait: null | { c: number; r: number; eaten: boolean; at: number } = null;
    crow: null | { c: number; r: number; state: 'perch' | 'fly' | 'away'; at: number; target: { c: number; r: number; item: Item } | null } = null;
    cliff: null | { deadly: number; from: Map<number, number>; soft: Map<number, number> } = null;
    rusty: null | { c: number; r: number; uses: number; used: number; broken: boolean; at: number; launched: Set<number> } = null;
    mirror: null | { c0: number; c1: number; r0: number; r1: number; looks: Map<string, Dir> } = null;
    clock: null | { closesAt: number; shut: boolean } = null;
    catapults = new Map<string, number>();

    constructor(private world: World, marks: string[], config: TrapConfig = {}) {
        this.marks = marks.map((row) => row);
        this.config = config;
        const find = (ch: string) => {
            const cells: Array<[number, number]> = [];
            for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (marks[r][c] === ch) cells.push([c, r]);
            return cells;
        };
        this.crumbles = find('C').map(([c, r]) => ({ c, r, stage: 0, visitors: new Set(), first: -1, at: -1e9 }));
        this.ghosts = find('I').map(([c, r]) => ({ c, r, revealed: false, at: -1e9 }));
        const [plate] = find('P');
        if (plate) this.plate = { c: plate[0], r: plate[1], pressed: false, at: -1e9, presses: [], on: new Set() };
        const bars = [...find('B'), ...find('D')];
        if (bars.length > 0) {
            this.gate = {
                c: bars[0][0], r0: Math.min(...bars.map(([, r]) => r)), r1: Math.max(...bars.map(([, r]) => r)),
                timed: find('D').length > 0, k: 0, open: false,
            };
        }
        const bridge = find('N');
        if (bridge.length > 0) this.bridge = { cells: bridge, lit: new Map() };
        const flaps = find('T');
        if (flaps.length > 0) this.trapdoor = { cells: flaps, cage: find('Q'), open: false, at: -1e9 };
        this.looses = find('L').map(([c, r]) => {
            let land = r;
            while (land + 1 < ROWS && plainTile(marks[land + 1][c]) === '.') land++;
            return { c, r, land, state: 'hang' as const, at: -1e9, under: -1, wobble: -1e9 };
        });
        this.snares = find('M').map(([c, r]) => ({ c, r, sprung: false, at: -1e9, harmless: false }));
        this.turns = find('V').map(([c, r]) => ({ c, r, dir: 1 as Dir, at: -1e9, inside: new Set<number>() }));
        if (config.water) this.water = { ...config.water, level: config.water.floor, splashes: [] };
        this.oils = find('K').map(([c, r]) => ({ c, r }));
        this.webs = find('Y').map(([c, r]) => ({ c, r, caught: new Map() }));
        this.pipes = config.pipes ?? [];
        this.drafts = find('A').map(([c, r]) => ({ c, r, gusts: [] }));
        const [cloner] = find('J');
        if (cloner) this.cloner = { c: cloner[0], r: cloner[1], done: new Set(), flashes: [] };
        if (config.cat) this.cat = { ...config.cat, visible: new Set(), caughtAt: -1e9 };
        if (config.rhythm) this.rhythm = { cells: find('O'), ...config.rhythm, state: true };
        const domino = find('%');
        for (const c of new Set(domino.map(([x]) => x))) {
            const rows = domino.filter(([x]) => x === c).map(([, r]) => r);
            this.dominoes.push({ c, top: Math.min(...rows), bottom: Math.max(...rows), state: 'stand', at: -1e9 });
        }
        const [sneak] = find('!');
        if (sneak) this.sneak = { c: sneak[0], r: sneak[1], after: config.sneakAfter ?? COLS, armedAt: -1, at: -1e9, done: false };
        this.belt = find('E');
        if (config.scales) this.scales = { pan: config.scales.pan, bridge: find('='), up: false, k: 0 };
        if (config.magnet) this.magnet = { c: config.magnet[0], r: config.magnet[1], acc: 0, pulling: false, dropped: [] };
        if (config.noise) this.noise = { level: 0, limit: config.noise.limit, rocks: find('*'), fallAt: -1, fallen: false, seen: new Map() };
        if (config.bait) this.bait = { c: config.bait[0], r: config.bait[1], eaten: false, at: -1e9 };
        if (config.crow) this.crow = { c: config.crow[0], r: config.crow[1], state: 'perch', at: -1e9, target: null };
        if (config.cliff) this.cliff = { deadly: config.cliff.deadly, from: new Map(), soft: new Map() };
        if (config.rusty) {
            this.rusty = { ...config.rusty, used: 0, broken: false, at: -1e9, launched: new Set() };
            world.items[config.rusty.r][config.rusty.c] = { kind: 'spring', dir: 1 };
        }
        if (config.mirror) this.mirror = { ...config.mirror, looks: new Map() };
        if (config.cageTimer) this.clock = { closesAt: config.cageTimer, shut: false };
    }

    /** True for a cell a player piece may not be put on (the level's own spring, a mousetrap's bait is fine). */
    blocksPlacement(c: number, r: number): boolean {
        if (this.rusty && this.rusty.c === c && this.rusty.r === r) return true;
        return false;
    }

    /** World time since «Пуск», or 0 before it. */
    since(): number {
        return this.runStart < 0 ? 0 : this.world.time - this.runStart;
    }

    private emit(kind: TrapEventKind, c: number, r: number, trap?: string) {
        this.events.push({ kind, c, r, at: this.world.time, trap });
        if (trap) this.found.add(trap);
    }

    /** Pieces as they act: inside a mirror a piece's direction is turned round. */
    mirrored(c: number, r: number): boolean {
        const m = this.mirror;
        return !!m && c >= m.c0 && c <= m.c1 && r >= m.r0 && r <= m.r1;
    }

    /** Things that happen once, the moment the run starts. */
    private onStart() {
        const world = this.world;
        this.runStart = world.time;
        const mirror = this.mirror;
        if (mirror) {
            for (let r = mirror.r0; r <= mirror.r1; r++) {
                for (let c = mirror.c0; c <= mirror.c1; c++) {
                    const item = world.items[r][c];
                    if (!item || !hasDir(item)) continue;
                    mirror.looks.set(`${c},${r}`, item.dir);
                    item.dir = item.dir === 1 ? -1 : 1;
                }
            }
        }
        // A box dropped on a mousetrap springs it harmlessly.
        for (const snare of this.snares) {
            if (world.items[snare.r]?.[snare.c]?.kind !== 'block') continue;
            snare.sprung = true;
            snare.harmless = true;
            snare.at = world.time;
            this.emit('snare-safe', snare.c, snare.r);
        }
    }

    /**
     * Before the core step. `dt` is the step about to run: traps that must act before a rat's
     * arrival look one step ahead.
     */
    before(dt: number) {
        if (this.runStart < 0) this.onStart();
        this.rules(dt);
    }

    /** After the core step. */
    after() {
        const world = this.world;
        for (const h of this.hidden) world.items[h.r][h.c] = h.item;
        this.hidden = [];
        this.rules(0);
    }

    private arriving(rat: Rat, c: number, r: number, dt: number): boolean {
        if (rat.saved || rat.died || !rat.moving || rat.toC !== c || rat.toR !== r) return false;
        return (1 - rat.t) * stepMs(rat) <= dt * this.pace(rat) + 0.01;
    }

    /** How fast a rat walks this step: twice on a belt running its way, not at all against it. */
    private pace(rat: Rat): number {
        const belt = this.config.belt;
        if (!belt || rat.kind !== 'walk' || !this.belt.some(([c, r]) => c === rat.fromC && r === rat.fromR + 1)) return 1;
        if (this.world.items[rat.fromR]?.[rat.fromC]?.kind === 'plank') return 1;
        return rat.dir === belt.dir ? 2 : 0;
    }

    /** A new rat on the board (a clone, or one from the hidden burrow): the task grows by one. */
    private addRat(c: number, r: number, dir: Dir, hold: number): Rat {
        const world = this.world;
        const rat: Rat = {
            id: world.nextId++, c, r, dir, fromC: c, fromR: r, toC: c, toR: r, t: 0, moving: false, kind: 'walk',
            hopLeft: [], hopTotal: 0, hopPath: [], hold, skip: false, saved: false, died: false, exit: 0,
        };
        world.rats.push(rat);
        world.spawned++;
        world.level.quota++;
        return rat;
    }

    catEyes(): 'closed' | 'waking' | 'open' {
        const p = T.catPeriod;
        const phase = ((this.since() % p) + p) % p;
        if (this.runStart < 0 || phase < T.catSleep) return 'closed';
        if (phase < T.catSleep + T.catWake) return 'waking';
        return 'open';
    }

    catSees(c: number, r: number): boolean {
        const cat = this.cat;
        if (!cat) return false;
        let x = cat.c;
        let y = cat.r;
        const dx = Math.abs(c - x);
        const dy = Math.abs(r - y);
        const sx = c > x ? 1 : -1;
        const sy = r > y ? 1 : -1;
        let err = dx - dy;
        while (x !== c || y !== r) {
            const e2 = err * 2;
            if (e2 > -dy) {
                err -= dy;
                x += sx;
            }
            if (e2 < dx) {
                err += dx;
                y += sy;
            }
            if ((x !== c || y !== r) && isSolid(this.world, x, y)) return false;
        }
        return true;
    }

    /** Cells the cat sees from its shelf: left and down, by line of sight. */
    catView(): Set<string> {
        const out = new Set<string>();
        const cat = this.cat;
        if (!cat) return out;
        for (let dx = 1; dx <= T.catRange; dx++) {
            for (let dy = 0; dy <= Math.min(4, dx); dy++) {
                const c = cat.c - dx;
                const r = cat.r + dy;
                if (c < 0 || r >= ROWS || isSolid(this.world, c, r)) continue;
                if (this.catSees(c, r)) out.add(`${c},${r}`);
            }
        }
        return out;
    }

    draftOn(): boolean {
        const d = this.config.draft ?? { period: 1800, on: 700, offset: 0 };
        const phase = (((this.since() - d.offset) % d.period) + d.period) % d.period;
        return phase < d.on;
    }

    rhythmOn(): boolean {
        const rh = this.rhythm;
        if (!rh) return true;
        const phase = (((this.since() - rh.offset) % rh.period) + rh.period) % rh.period;
        return phase < rh.on;
    }

    private rules(dt: number) {
        const world = this.world;
        const now = world.time;
        const live = world.rats.filter((rat) => !rat.saved && !rat.died);

        for (const crumble of this.crumbles) {
            if (crumble.stage === 2) continue;
            const id = `crumble@${crumble.c},${crumble.r}`;
            const on = world.rats.filter((rat) => ratOn(rat, crumble.c, crumble.r - 1));
            if (crumble.stage === 0) {
                for (const rat of on) {
                    crumble.visitors.add(rat.id);
                    if (crumble.first < 0) crumble.first = rat.id;
                }
                // The first rat over it cracks it as it steps off.
                if (crumble.first >= 0 && on.length === 0) {
                    crumble.stage = 1;
                    crumble.at = now;
                    this.emit('crack', crumble.c, crumble.r);
                }
            } else if (on.some((rat) => !crumble.visitors.has(rat.id))) {
                crumble.stage = 2;
                crumble.at = now;
                setCell(world, crumble.c, crumble.r, '.');
                this.emit('collapse', crumble.c, crumble.r, id);
            }
        }

        for (const ghost of this.ghosts) {
            if (ghost.revealed) continue;
            const bump = live.some((rat) => !rat.moving && rat.hold > 0 && rat.r === ghost.r
                && ((rat.c === ghost.c - 1 && rat.dir === -1) || (rat.c === ghost.c + 1 && rat.dir === 1)));
            if (!bump) continue;
            ghost.revealed = true;
            ghost.at = now;
            this.emit('ghost', ghost.c, ghost.r, `ghost@${ghost.c},${ghost.r}`);
        }

        const plate = this.plate;
        if (plate) {
            const on = new Set(world.rats.filter((rat) => ratOn(rat, plate.c, plate.r - 1, 0.6)).map((rat) => rat.id));
            for (const id of on) {
                if (plate.on.has(id)) continue;
                plate.presses.push(now);
                if (!plate.pressed) {
                    plate.pressed = true;
                    plate.at = now;
                }
                this.emit('press', plate.c, plate.r);
            }
            plate.on = on;
        }
        const gate = this.gate;
        if (gate) {
            let want = false;
            if (!gate.timed) want = !!plate?.pressed && now - plate.at > T.signal;
            else want = !!plate?.presses.some((p) => now >= p + T.timerSignal && now < p + T.timerSignal + T.timerOpen);
            // A door never shuts on a rat standing in it.
            const inside = live.some((rat) => {
                for (let r = gate.r0; r <= gate.r1; r++) if (ratOn(rat, gate.c, r, 0) || (rat.moving && rat.fromC === gate.c && rat.fromR === r)) return true;
                return false;
            });
            if (inside && gate.k > 0.3) want = true;
            const before = gate.k;
            if (dt > 0) gate.k = want ? Math.min(1, gate.k + dt / T.gateOpen) : Math.max(0, gate.k - dt / T.gateShut);
            if (before === 0 && gate.k > 0) this.emit('gate-open', gate.c, gate.r1);
            if (before > 0 && gate.k === 0) this.emit('gate-shut', gate.c, gate.r1);
            const open = gate.k > 0.55;
            if (open !== gate.open) {
                gate.open = open;
                for (let r = gate.r0; r <= gate.r1; r++) setCell(world, gate.c, r, open ? '.' : '#');
            }
        }

        const bridge = this.bridge;
        if (bridge) {
            for (const [c, r] of bridge.cells) {
                const key = `${c},${r}`;
                if (bridge.lit.has(key)) continue;
                if (!world.rats.some((rat) => ratOn(rat, c, r - 1, 0.25))) continue;
                bridge.lit.set(key, now);
                this.emit('bridge', c, r, `bridge@${bridge.cells[0][0]},${bridge.cells[0][1]}`);
            }
        }

        const trapdoor = this.trapdoor;
        if (trapdoor && !trapdoor.open) {
            const hit = world.rats.some((rat) => trapdoor.cells.some(([c, r]) => this.marks[r - 1]?.[c] === 'Q' && ratOn(rat, c, r - 1, 0.45)));
            if (hit) {
                trapdoor.open = true;
                trapdoor.at = now;
                for (const [c, r] of trapdoor.cells) setCell(world, c, r, '.');
                this.emit('trapdoor', trapdoor.cells[0][0], trapdoor.cells[0][1], `trapdoor@${trapdoor.cells[0][0]},${trapdoor.cells[0][1]}`);
            }
        }

        for (const loose of this.looses) {
            const id = `loose@${loose.c},${loose.r}`;
            if (loose.state === 'hang') {
                const propped = !!world.items[loose.r + 1]?.[loose.c] || isSolid(world, loose.c, loose.r + 1);
                const below = live.find((rat) => rat.c === loose.c && rat.r === loose.land && !rat.moving);
                const passing = world.rats.find((rat) => ratOn(rat, loose.c, loose.land, 0.2));
                const under = below ?? passing;
                if (under && loose.under < 0) loose.under = under.id;
                const gone = loose.under >= 0 && !world.rats.some((rat) => rat.id === loose.under && (ratOn(rat, loose.c, loose.land, 0) || (rat.c === loose.c && rat.r === loose.land)));
                if (gone) {
                    loose.under = -1;
                    loose.wobble = now;
                    if (propped) {
                        this.emit('loose-wobble', loose.c, loose.r);
                    } else {
                        loose.state = 'wait';
                        loose.at = now;
                    }
                }
            } else if (loose.state === 'wait' && now - loose.at > T.looseDelay) {
                loose.state = 'fall';
                loose.at = now;
                setCell(world, loose.c, loose.r, '.');
                this.emit('loose-fall', loose.c, loose.r, id);
            } else if (loose.state === 'fall') {
                const y = 0.5 * 2600 * ((now - loose.at) / 1000) ** 2;
                if (y >= (loose.land - loose.r) * 48) {
                    loose.state = 'down';
                    loose.at = now;
                    setCell(world, loose.c, loose.land, '#');
                    for (const rat of world.rats) if (ratOn(rat, loose.c, loose.land, 0.3)) kill(world, rat);
                    this.emit('loose-land', loose.c, loose.land);
                }
            }
        }

        for (const snare of this.snares) {
            if (snare.sprung || world.items[snare.r]?.[snare.c]?.kind === 'block') continue;
            const victim = world.rats.find((rat) => ratOn(rat, snare.c, snare.r, 0.8));
            if (!victim) continue;
            snare.sprung = true;
            snare.at = now;
            kill(world, victim);
            this.emit('snare', snare.c, snare.r, `snare@${snare.c},${snare.r}`);
        }

        for (const turn of this.turns) {
            for (const rat of live) {
                const coming = rat.moving && rat.toC === turn.c && rat.toR === turn.r;
                if (!coming && rat.c !== turn.c) turn.inside.delete(rat.id);
                if (turn.inside.has(rat.id) || !this.arriving(rat, turn.c, turn.r, dt)) continue;
                turn.inside.add(rat.id);
                rat.dir = turn.dir;
                turn.dir = turn.dir === 1 ? -1 : 1;
                turn.at = now;
                this.emit('turn', turn.c, turn.r);
            }
        }

        this.cellar(dt, live);
        this.tricks(dt, live);
        this.machines(dt, live);
    }

    /** Water, oil, cobweb, pipes and the draught. */
    private cellar(dt: number, live: Rat[]) {
        const world = this.world;
        const now = world.time;

        const water = this.water;
        if (water) {
            if (dt > 0) water.level = Math.max(water.rim, water.level - (T.waterSpeed * dt) / 1000 / 48);
            for (const rat of live) {
                const p = ratProgress(rat);
                const col = Math.round(p.c);
                if (col < water.c0 || col > water.c1) continue;
                // `level` is the water's top, in rows; a rat drowns once it covers more than half of it.
                if (water.level < p.r + 1 - 0.55) {
                    kill(world, rat);
                    water.splashes.push({ c: p.c, at: now });
                    this.emit('drown', col, Math.round(p.r));
                }
            }
        }

        if (this.oils.length > 0 && dt > 0) {
            for (const rat of live) {
                const left = this.sliding.get(rat.id);
                if (left !== undefined && rat.moving && rat.kind === 'walk') rat.t += (dt / WALK_MS) * (T.slideSpeed - 1);
                if (left === undefined) {
                    const oil = this.oils.find((o) => this.arriving(rat, o.c, o.r, dt));
                    if (oil) {
                        this.sliding.set(rat.id, T.slideCells);
                        this.emit('slip', oil.c, oil.r, `oil@${oil.c},${oil.r}`);
                    }
                    continue;
                }
                if (!this.arriving(rat, rat.toC, rat.toR, dt)) continue;
                const next = left - 1;
                if (next <= 0 || isSolid(world, rat.toC + rat.dir, rat.toR)) {
                    this.sliding.delete(rat.id);
                    continue;
                }
                this.sliding.set(rat.id, next);
                const item = world.items[rat.toR][rat.toC];
                if (item) {
                    this.hidden.push({ c: rat.toC, r: rat.toR, item });
                    world.items[rat.toR][rat.toC] = null;
                }
            }
        }

        for (const web of this.webs) {
            for (const rat of live) {
                if (web.caught.has(rat.id) && rat.c !== web.c && !(rat.moving && rat.toC === web.c)) web.caught.delete(rat.id);
                if (dt === 0 || web.caught.has(rat.id) || !this.arriving(rat, web.c, web.r, dt)) continue;
                land(rat);
                rat.hold = T.web;
                web.caught.set(rat.id, now);
                this.emit('web', web.c, web.r, `web@${web.c},${web.r}`);
            }
        }

        if (this.pipes.length > 0) {
            for (const rat of live) {
                const trip = this.travel.get(rat.id);
                if (trip) {
                    if (now < trip.until) continue;
                    const [ec, er] = trip.pipe.exit;
                    this.travel.delete(rat.id);
                    rat.c = ec;
                    rat.r = er;
                    rat.fromC = ec;
                    rat.fromR = er;
                    rat.toC = ec;
                    rat.toR = er;
                    rat.dir = trip.pipe.dir;
                    rat.hold = 0;
                    rat.kind = 'walk';
                    const index = this.pipes.indexOf(trip.pipe);
                    if (trip.pipe.rusty) this.pipeFound.add(index);
                    this.emit('pipe-out', ec, er, trip.pipe.rusty ? `pipe@${index}` : undefined);
                    continue;
                }
                if (dt === 0) continue;
                const pipe = this.pipes.find((p) => this.arriving(rat, p.mouth[0], p.mouth[1], dt));
                if (!pipe) continue;
                land(rat);
                rat.hold = 1e9;
                this.travel.set(rat.id, { until: now + T.pipe, pipe });
                this.emit('pipe-in', pipe.mouth[0], pipe.mouth[1]);
            }
        }

        if (dt > 0) {
            for (const draft of this.drafts) {
                if (world.items[draft.r][draft.c] || !this.draftOn()) continue;
                for (const rat of live) {
                    if (rat.dir !== 1 || !this.arriving(rat, draft.c, draft.r, dt)) continue;
                    land(rat);
                    const path = computeLaunch(world, draft.c, draft.r, 1, FAN_STEPS);
                    if (path.length === 0) continue;
                    throwRat(rat, path, 1);
                    draft.gusts.push(now);
                    this.emit('gust', draft.c, draft.r);
                }
            }
        }
    }

    /** Clones, the cat, the rhythm bridge, dominoes and the hidden burrow. */
    private tricks(dt: number, live: Rat[]) {
        const world = this.world;
        const now = world.time;

        const cloner = this.cloner;
        if (cloner && dt === 0) {
            for (const rat of live) {
                if (this.clones.has(rat.id) || cloner.done.has(rat.id) || rat.c !== cloner.c || rat.r !== cloner.r) continue;
                cloner.done.add(rat.id);
                const clone = this.addRat(cloner.c, cloner.r, rat.dir === 1 ? -1 : 1, 260);
                this.clones.add(clone.id);
                cloner.flashes.push(now);
                this.emit('clone', cloner.c, cloner.r, `cloner@${cloner.c},${cloner.r}`);
            }
        }

        const cat = this.cat;
        if (cat) {
            cat.visible = this.catView();
            if (dt === 0 && this.catEyes() === 'open') {
                for (const rat of live) {
                    const p = ratProgress(rat);
                    if (!cat.visible.has(`${Math.round(p.c)},${Math.round(p.r)}`)) continue;
                    kill(world, rat);
                    cat.caughtAt = now;
                    this.emit('cat', Math.round(p.c), Math.round(p.r), `cat@${cat.c},${cat.r}`);
                }
            }
        }

        const rhythm = this.rhythm;
        if (rhythm) {
            const on = this.rhythmOn();
            rhythm.state = on;
            // A slab never lights up around a rat that is already falling through it.
            for (const [c, r] of rhythm.cells) {
                const taken = live.some((rat) => (rat.c === c && rat.r === r) || (rat.moving && rat.toC === c && rat.toR === r));
                setCell(world, c, r, on && !taken ? '#' : '.');
            }
        }

        for (const domino of this.dominoes) {
            if (domino.state === 'stand') {
                const bumped = live.some((rat) => !rat.moving && rat.hold > 0 && rat.r === domino.bottom && rat.c === domino.c - 1 && rat.dir === -1);
                if (bumped) {
                    domino.state = 'fall';
                    domino.at = now;
                    this.emit('domino', domino.c, domino.bottom, `domino@${domino.c},${domino.top}`);
                }
            } else if (domino.state === 'fall' && now - domino.at > T.domino) {
                domino.state = 'down';
                const h = domino.bottom - domino.top + 1;
                for (let r = domino.top; r <= domino.bottom; r++) setCell(world, domino.c, r, '.');
                for (let i = 1; i <= h; i++) setCell(world, domino.c + i, domino.bottom + 1, '#');
                this.emit('domino-land', domino.c + 1, domino.bottom + 1);
            }
        }

        const sneak = this.sneak;
        if (sneak && !sneak.done) {
            if (sneak.armedAt < 0 && live.some((rat) => rat.dir === 1 && rat.c >= sneak.after && rat.r === sneak.r)) sneak.armedAt = now;
            if (sneak.armedAt >= 0 && now - sneak.armedAt > T.sneakDelay) {
                sneak.done = true;
                sneak.at = now;
                this.addRat(sneak.c, sneak.r, -1, 200);
                this.emit('sneak', sneak.c, sneak.r, `sneak@${sneak.c},${sneak.r}`);
            }
        }
    }

    /** Belt, scales, magnet, noise, bait, crow, high falls, the rusty spring and the cage clock. */
    private machines(dt: number, live: Rat[]) {
        const world = this.world;
        const now = world.time;

        // Belt: walking against it, a rat runs on the spot; with it, twice as fast. A plank covers it.
        if (this.belt.length > 0 && dt > 0 && this.config.belt) {
            const dir = this.config.belt.dir;
            for (const rat of live) {
                if (!rat.moving || rat.kind !== 'walk') continue;
                if (!this.belt.some(([c, r]) => c === rat.fromC && r === rat.fromR + 1)) continue;
                if (world.items[rat.fromR]?.[rat.fromC]?.kind === 'plank') continue;
                rat.t = Math.max(0, rat.t + (dt / WALK_MS) * (rat.dir === dir ? 1 : -1));
            }
        }

        const scales = this.scales;
        if (scales) {
            const [pc, pr] = scales.pan;
            const loaded = !!world.items[pr - 1]?.[pc] || live.some((rat) => rat.c === pc && rat.r === pr - 1);
            if (dt > 0) scales.k = loaded ? Math.min(1, scales.k + dt / T.scales) : Math.max(0, scales.k - dt / T.scales);
            const up = scales.k > 0.9;
            if (up !== scales.up) {
                scales.up = up;
                for (const [c, r] of scales.bridge) setCell(world, c, r, up ? '#' : '.');
                this.emit(up ? 'scales-up' : 'scales-down', pc, pr);
            }
        }

        // Magnet: from the start it drags iron pieces toward its column, a cell at a time.
        const magnet = this.magnet;
        if (magnet && dt > 0) {
            magnet.acc += dt;
            while (magnet.acc >= T.magnetStep) {
                magnet.acc -= T.magnetStep;
                for (let r = 0; r < ROWS; r++) {
                    for (let c = 0; c < COLS; c++) {
                        const item = world.items[r][c];
                        if (!item || (item.kind !== 'spring' && item.kind !== 'fan' && item.kind !== 'gate' && item.kind !== 'catapult')) continue;
                        if (c === magnet.c || (this.rusty && this.rusty.c === c && this.rusty.r === r)) continue;
                        const nc = c + (magnet.c > c ? 1 : -1);
                        if (isSolid(world, nc, r) || world.items[r][nc] || live.some((rat) => rat.c === c && rat.r === r)) continue;
                        world.items[r][c] = null;
                        if (!magnet.pulling) {
                            magnet.pulling = true;
                            this.emit('magnet', magnet.c, magnet.r, `magnet@${magnet.c},${magnet.r}`);
                        }
                        if (!isSolid(world, nc, r + 1)) {
                            magnet.dropped.push({ kind: item.kind, dir: item.dir, c: nc, r, at: now });
                            this.emit('magnet-drop', nc, r);
                        } else {
                            world.items[r][nc] = item;
                        }
                    }
                }
            }
        }

        // Noise: every spring launch is a bang; at the limit the cracked ceiling comes down.
        const noise = this.noise;
        if (noise && !noise.fallen) {
            for (const rat of live) {
                if (!rat.moving || rat.kind !== 'hop') continue;
                const [c, r] = rat.hopPath[0] ?? [rat.fromC, rat.fromR];
                const kind = world.items[r]?.[c]?.kind;
                if (kind !== 'spring' && kind !== 'catapult') continue;
                if (noise.seen.get(rat.id) === rat.hopPath) continue;
                noise.seen.set(rat.id, rat.hopPath);
                noise.level++;
                this.emit('bang', c, r);
                if (noise.level >= noise.limit && noise.fallAt < 0) noise.fallAt = now + T.rocksDelay;
            }
            if (noise.fallAt >= 0 && now >= noise.fallAt) {
                noise.fallen = true;
                for (const [c, r] of noise.rocks) {
                    for (const rat of live) if ((rat.c === c && rat.r === r) || (rat.moving && rat.toC === c && rat.toR === r)) kill(world, rat);
                    setCell(world, c, r, '#');
                }
                const [c, r] = noise.rocks[0] ?? [0, 0];
                this.emit('rocks', c, r, `noise@${c},${r}`);
            }
        }

        // Bait: a rat that can smell the cheese (four cells, nothing in between) turns to it.
        const bait = this.bait;
        if (bait && !bait.eaten && dt === 0) {
            for (const rat of live) {
                if (rat.r !== bait.r || Math.abs(bait.c - rat.c) > 4) continue;
                let clear = true;
                for (let c = Math.min(rat.c, bait.c) + 1; c < Math.max(rat.c, bait.c); c++) if (isSolid(world, c, bait.r)) clear = false;
                if (!clear) continue;
                if (rat.c === bait.c) {
                    bait.eaten = true;
                    bait.at = now;
                    this.emit('eat', bait.c, bait.r);
                    continue;
                }
                const toward: Dir = bait.c > rat.c ? 1 : -1;
                if (rat.dir === toward) continue;
                rat.dir = toward;
                if (rat.moving && rat.kind === 'walk') {
                    rat.toC = rat.fromC + toward;
                    rat.t = 0;
                }
                this.emit('sniff', bait.c, bait.r, `bait@${bait.c},${bait.r}`);
            }
        }

        // Crow: soon after the start it swoops on the piece nearest its perch and carries it off.
        const crow = this.crow;
        if (crow) {
            if (crow.state === 'perch' && this.since() > T.crowAfter) {
                let best: { c: number; r: number; item: Item } | null = null;
                let bestD = 1e9;
                for (let r = 0; r < ROWS; r++) {
                    for (let c = 0; c < COLS; c++) {
                        const item = world.items[r][c];
                        if (!item || (this.rusty && this.rusty.c === c && this.rusty.r === r)) continue;
                        const d = Math.hypot(c - crow.c, r - crow.r);
                        if (d < bestD) {
                            bestD = d;
                            best = { c, r, item };
                        }
                    }
                }
                if (best) {
                    crow.state = 'fly';
                    crow.at = now;
                    crow.target = best;
                    this.emit('crow', crow.c, crow.r, `crow@${crow.c},${crow.r}`);
                }
            } else if (crow.state === 'fly' && crow.target && now - crow.at > T.crowSwoop) {
                crow.state = 'away';
                crow.at = now;
                const { c, r } = crow.target;
                if (world.items[r][c] === crow.target.item) world.items[r][c] = null;
                this.emit('crow-take', c, r);
            }
        }

        // High falls: landing this many cells below where a drop began kills, except on hay.
        const cliff = this.cliff;
        if (cliff && dt === 0) {
            for (const rat of live) {
                if (rat.moving && rat.kind === 'fall') {
                    if (!cliff.from.has(rat.id)) cliff.from.set(rat.id, rat.fromR);
                    continue;
                }
                const from = cliff.from.get(rat.id);
                if (from === undefined) continue;
                cliff.from.delete(rat.id);
                if (rat.r - from < cliff.deadly) continue;
                // Under an open umbrella a rat drifts down and lands softly from any height.
                if (rat.glided) continue;
                if (world.items[rat.r]?.[rat.c]?.kind === 'hay') {
                    cliff.soft.set(rat.id, now);
                    this.emit('soft-landing', rat.c, rat.r);
                } else {
                    kill(world, rat);
                    // Not a hidden trap: every level shows its deadly height, so the loss counts.
                    this.emit('splat', rat.c, rat.r);
                }
            }
        }

        // The level's rusty spring breaks after its last good launch.
        const rusty = this.rusty;
        if (rusty && !rusty.broken) {
            for (const rat of live) {
                if (!rat.moving || rat.kind !== 'hop' || rusty.launched.has(rat.id)) continue;
                const [c, r] = rat.hopPath[0] ?? [rat.fromC, rat.fromR];
                if (c !== rusty.c || r !== rusty.r) continue;
                rusty.launched.add(rat.id);
                rusty.used++;
                this.emit('creak', c, r);
                if (rusty.used >= rusty.uses) {
                    rusty.broken = true;
                    rusty.at = now;
                }
            }
        }
        if (rusty && rusty.broken && world.items[rusty.r][rusty.c] && now - rusty.at > T.rustyBreak) {
            world.items[rusty.r][rusty.c] = null;
            this.emit('rusty-break', rusty.c, rusty.r, `rusty@${rusty.c},${rusty.r}`);
        }
        // Once it has given out, it still shows for its last creak but throws no one else:
        // during the core step it is not there (after() puts it back for the drawing).
        const worn = rusty?.broken ? world.items[rusty.r][rusty.c] : null;
        if (rusty && worn && dt > 0) {
            this.hidden.push({ c: rusty.c, r: rusty.r, item: worn });
            world.items[rusty.r][rusty.c] = null;
        }

        // The cage door shuts on the clock.
        const clock = this.clock;
        if (clock && !clock.shut && this.since() >= clock.closesAt) {
            clock.shut = true;
            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    const ch = this.marks[r][c];
                    if (ch === 'G' || ch === 'g') setCell(world, c, r, '#');
                }
            }
            this.emit('cage-shut', 0, 0, 'clock');
        }
    }

    /** Is this rat in a pipe right now (not drawn)? */
    inPipe(rat: Rat): boolean {
        return this.travel.has(rat.id);
    }
}

/** Catapult throws use CATAPULT_STEPS in logic.ts; this re-export keeps the trap view's import list short. */
export { CATAPULT_STEPS };
