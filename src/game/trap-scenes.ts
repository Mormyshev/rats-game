/**
 * One small level per trap: the trap alone, on a short course, with the build that falls into
 * it (`start`) and the build that beats it (`fix`). The trap demo page plays them, the level
 * checker proves them, and the trap zones of the campaign are built from them.
 */
import { board, cage, mass, pit, put, span } from './board';
import type { Dir, Item } from './logic';
import type { TrapConfig } from './traps';

export type TrapKey = 'floor' | 'wall' | 'plate' | 'bridge' | 'fake' | 'loose' | 'snare' | 'turn' | 'timer'
    | 'dark' | 'water' | 'oil' | 'web' | 'pipes' | 'draft'
    | 'clone' | 'cat' | 'rhythm' | 'domino' | 'sneak'
    | 'belt' | 'scales' | 'magnet' | 'noise' | 'bait' | 'crow' | 'cliff' | 'rusty' | 'mirror' | 'clock';

export interface TrapStep { c: number; r: number; item: Item }

export interface TrapScene {
    rows: string[];
    quota: number;
    spawnEvery?: number;
    traps: TrapConfig;
    /** A build that walks into the trap (empty: just press «Пуск»). */
    start: TrapStep[];
    /** A build that beats it. */
    fix: TrapStep[];
    /** A first attempt that never ends counts as stuck after this long. */
    stuckAfter?: number;
}

const spring = (c: number, r: number, dir: Dir = 1): TrapStep => ({ c, r, item: { kind: 'spring', dir } });
const fan = (c: number, r: number, dir: Dir = 1): TrapStep => ({ c, r, item: { kind: 'fan', dir } });
const gate = (c: number, r: number, dir: Dir = 1): TrapStep => ({ c, r, item: { kind: 'gate', dir } });
const block = (c: number, r: number): TrapStep => ({ c, r, item: { kind: 'block' } });
const ladder = (c: number, r: number): TrapStep => ({ c, r, item: { kind: 'ladder' } });
const ramp = (c: number, r: number, dir: Dir = 1): TrapStep => ({ c, r, item: { kind: 'ramp', dir } });
const plank = (c: number, r: number): TrapStep => ({ c, r, item: { kind: 'plank' } });
const hay = (c: number, r: number): TrapStep => ({ c, r, item: { kind: 'hay' } });
const lantern = (c: number, r: number): TrapStep => ({ c, r, item: { kind: 'lantern' } });
const catapult = (c: number, r: number, dir: Dir = 1): TrapStep => ({ c, r, item: { kind: 'catapult', dir } });

function yard(hole = 1): string[] {
    const rows = board();
    mass(rows, 0, 21, 7);
    put(rows, 6, 0, '#');
    put(rows, 6, hole, 'H');
    cage(rows, 6, 19, 1);
    put(rows, 6, 21, '#');
    return rows;
}

function floorRows(): string[] {
    const rows = yard();
    pit(rows, [11], 7);
    put(rows, 7, 11, 'C');
    return rows;
}

function wallRows(): string[] {
    const rows = yard(6);
    pit(rows, [2, 3], 7);
    put(rows, 6, 13, 'I');
    return rows;
}

function plateRows(): string[] {
    const rows = yard();
    span(rows, 5, 8, 11, '#');
    put(rows, 5, 10, 'P');
    for (let r = 0; r <= 4; r++) put(rows, r, 15, '#');
    put(rows, 5, 15, 'B');
    put(rows, 6, 15, 'B');
    return rows;
}

function bridgeRows(): string[] {
    const rows = yard();
    pit(rows, [9, 10, 11], 7);
    span(rows, 7, 9, 11, 'N');
    span(rows, 3, 8, 12, '#');
    span(rows, 4, 9, 11, 'X');
    return rows;
}

function fakeRows(): string[] {
    const rows = yard();
    pit(rows, [10, 11], 7);
    span(rows, 7, 10, 11, 'T');
    span(rows, 6, 10, 11, 'Q');
    return rows;
}

function looseRows(): string[] {
    const rows = yard(5);
    pit(rows, [2, 3], 7);
    span(rows, 3, 7, 13, '#');
    put(rows, 4, 10, 'L');
    return rows;
}

function snareRows(): string[] {
    const rows = yard(5);
    pit(rows, [2, 3], 7);
    put(rows, 6, 11, 'M');
    return rows;
}

function turnRows(): string[] {
    const rows = yard(5);
    pit(rows, [2, 3], 7);
    put(rows, 6, 11, 'V');
    return rows;
}

function timerRows(): string[] {
    const rows = yard();
    put(rows, 7, 6, 'P');
    for (let r = 0; r <= 4; r++) put(rows, r, 15, '#');
    put(rows, 5, 15, 'D');
    put(rows, 6, 15, 'D');
    return rows;
}

function darkRows(): string[] {
    const rows = yard();
    pit(rows, [10, 11], 7);
    return rows;
}

function waterRows(): string[] {
    const rows = board();
    mass(rows, 0, 9, 8);
    mass(rows, 10, 13, 10);
    mass(rows, 14, 21, 8);
    put(rows, 7, 0, '#');
    put(rows, 7, 1, 'H');
    cage(rows, 7, 19, 1);
    put(rows, 7, 21, '#');
    return rows;
}

function oilRows(): string[] {
    const rows = board();
    mass(rows, 0, 21, 7);
    put(rows, 6, 0, '#');
    put(rows, 6, 1, 'H');
    pit(rows, [13, 14], 7);
    span(rows, 4, 12, 21, '#');
    cage(rows, 3, 19, 1);
    put(rows, 3, 21, '#');
    put(rows, 6, 10, 'K');
    return rows;
}

function webRows(): string[] {
    const rows = yard();
    put(rows, 7, 11, 'P');
    put(rows, 6, 13, 'Y');
    for (let r = 0; r <= 4; r++) put(rows, r, 18, '#');
    put(rows, 5, 18, 'D');
    put(rows, 6, 18, 'D');
    return rows;
}

function pipeRows(): string[] {
    const rows = board();
    mass(rows, 0, 21, 7);
    put(rows, 6, 0, '#');
    put(rows, 6, 1, 'H');
    pit(rows, [11, 12], 7);
    for (let r = 0; r <= 5; r++) put(rows, r, 13, '#');
    span(rows, 4, 14, 21, '#');
    cage(rows, 3, 19, 1);
    put(rows, 3, 21, '#');
    return rows;
}

function draftRows(): string[] {
    const rows = yard();
    pit(rows, [10, 11], 7);
    put(rows, 6, 9, 'A');
    return rows;
}

function cloneRows(): string[] {
    const rows = yard(5);
    pit(rows, [2, 3], 7);
    put(rows, 6, 10, 'J');
    return rows;
}

function catRows(): string[] {
    const rows = yard();
    span(rows, 4, 14, 18, '#');
    return rows;
}

function rhythmRows(): string[] {
    const rows = yard();
    pit(rows, [9, 10, 11, 12], 7);
    span(rows, 7, 9, 12, 'O');
    span(rows, 5, 8, 13, '#');
    return rows;
}

function dominoRows(): string[] {
    const rows = yard(5);
    pit(rows, [2, 3], 7);
    pit(rows, [13, 14], 7);
    put(rows, 5, 12, '%');
    put(rows, 6, 12, '%');
    return rows;
}

function sneakRows(): string[] {
    const rows = yard();
    pit(rows, [10, 11], 7);
    put(rows, 6, 16, '!');
    return rows;
}

function beltRows(): string[] {
    const rows = yard();
    span(rows, 7, 9, 12, 'E');
    return rows;
}

function scalesRows(): string[] {
    const rows = yard();
    pit(rows, [10, 11, 12], 7);
    span(rows, 7, 10, 12, '=');
    put(rows, 4, 6, '&');
    return rows;
}

function pitRows(cols: number[], hole = 1): string[] {
    const rows = yard(hole);
    pit(rows, cols, 7);
    return rows;
}

function noiseRows(): string[] {
    const rows = board();
    mass(rows, 0, 21, 7);
    mass(rows, 10, 21, 5);
    put(rows, 6, 0, '#');
    put(rows, 6, 1, 'H');
    span(rows, 2, 12, 17, '#');
    put(rows, 4, 14, '*');
    put(rows, 4, 15, '*');
    cage(rows, 4, 19, 1);
    put(rows, 4, 21, '#');
    return rows;
}

function baitRows(): string[] {
    const rows = yard(8);
    pit(rows, [2, 3], 7);
    return rows;
}

function crowRows(): string[] {
    const rows = pitRows([9, 10, 11]);
    span(rows, 3, 13, 15, '#');
    return rows;
}

function cliffRows(): string[] {
    const rows = board();
    mass(rows, 0, 21, 9);
    span(rows, 3, 0, 4, '#');
    put(rows, 2, 0, '#');
    put(rows, 2, 1, 'H');
    cage(rows, 8, 19, 1);
    put(rows, 8, 21, '#');
    return rows;
}


export const TRAP_SCENES: Record<TrapKey, TrapScene> = {
    floor: { rows: floorRows(), quota: 3, traps: {}, start: [], fix: [spring(9, 6)] },
    wall: { rows: wallRows(), quota: 3, traps: {}, start: [], fix: [ramp(12, 6)] },
    plate: { rows: plateRows(), quota: 3, traps: {}, start: [], fix: [spring(5, 6)], stuckAfter: 9000 },
    bridge: { rows: bridgeRows(), quota: 3, traps: {}, start: [spring(7, 6)], fix: [] },
    fake: { rows: fakeRows(), quota: 3, traps: {}, start: [], fix: [spring(8, 6)] },
    loose: { rows: looseRows(), quota: 3, traps: {}, start: [], fix: [block(10, 5)] },
    snare: { rows: snareRows(), quota: 3, traps: {}, start: [], fix: [block(11, 6), ramp(10, 6)] },
    turn: { rows: turnRows(), quota: 3, traps: {}, start: [], fix: [gate(9, 6)] },
    timer: { rows: timerRows(), quota: 3, traps: {}, start: [], fix: [fan(7, 6)] },
    dark: { rows: darkRows(), quota: 3, traps: { dark: true }, start: [], fix: [lantern(8, 6), spring(9, 6)] },
    water: {
        rows: waterRows(), quota: 3, traps: { water: { c0: 10, c1: 13, floor: 10, rim: 8 } },
        start: [ladder(13, 9), ladder(13, 8), ladder(13, 7)], fix: [spring(9, 7)],
    },
    oil: {
        rows: oilRows(), quota: 3, traps: {},
        start: [3, 4, 5, 6].map((r) => ladder(11, r)), fix: [...[3, 4, 5, 6].map((r) => ladder(11, r)), block(12, 6)],
    },
    web: { rows: webRows(), quota: 3, traps: {}, start: [], fix: [spring(12, 6)] },
    pipes: {
        rows: pipeRows(), quota: 3,
        traps: { pipes: [{ mouth: [6, 6], exit: [12, 4], dir: -1, rusty: true }, { mouth: [9, 6], exit: [14, 3], dir: 1, rusty: false }] },
        start: [], fix: [spring(4, 6)],
    },
    draft: { rows: draftRows(), quota: 3, traps: { draft: { period: 1800, on: 700, offset: 0 } }, start: [], fix: [fan(9, 6)] },
    clone: { rows: cloneRows(), quota: 3, traps: {}, start: [], fix: [gate(9, 6)] },
    cat: { rows: catRows(), quota: 3, traps: { cat: { c: 14, r: 3 } }, start: [], fix: [block(13, 4)] },
    rhythm: {
        rows: rhythmRows(), quota: 3, spawnEvery: 1100, traps: { rhythm: { period: 1100, on: 850, offset: 740 } },
        start: [], fix: [fan(8, 6)],
    },
    domino: { rows: dominoRows(), quota: 3, traps: {}, start: [], fix: [gate(10, 6)] },
    sneak: { rows: sneakRows(), quota: 3, traps: { sneakAfter: 12 }, start: [spring(8, 6)], fix: [block(10, 7), block(11, 7)] },
    belt: { rows: beltRows(), quota: 3, traps: { belt: { dir: -1 } }, start: [], fix: [9, 10, 11, 12].map((c) => plank(c, 6)), stuckAfter: 7000 },
    scales: { rows: scalesRows(), quota: 3, traps: { scales: { pan: [6, 4] } }, start: [], fix: [block(6, 3)] },
    magnet: { rows: pitRows([9, 10, 11]), quota: 3, traps: { magnet: [16, 1] }, start: [spring(8, 6)], fix: [spring(8, 6), block(9, 6)] },
    noise: { rows: noiseRows(), quota: 3, traps: { noise: { limit: 3 } }, start: [spring(7, 6)], fix: [4, 5, 6].map((r) => ladder(9, r)) },
    bait: { rows: baitRows(), quota: 3, traps: { bait: [4, 6] }, start: [], fix: [block(6, 6)] },
    crow: { rows: crowRows(), quota: 3, traps: { crow: [14, 2] }, start: [spring(8, 6)], fix: [spring(8, 6), block(13, 2)] },
    cliff: { rows: cliffRows(), quota: 3, traps: { cliff: { deadly: 4 } }, start: [], fix: [hay(5, 8)] },
    rusty: { rows: pitRows([9, 10, 11]), quota: 3, traps: { rusty: { c: 8, r: 6, uses: 2 } }, start: [], fix: [spring(7, 6)] },
    mirror: {
        rows: pitRows([2, 3, 10, 11, 12], 5), quota: 3, traps: { mirror: { c0: 7, c1: 9, r0: 4, r1: 6 } },
        start: [spring(8, 6)], fix: [spring(8, 6, -1)],
    },
    clock: { rows: yard(), quota: 3, traps: { cageTimer: 5400 }, start: [], fix: [catapult(5, 6)], stuckAfter: 6500 },
};
