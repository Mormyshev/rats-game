import type { Dir, Item, Tool } from '../src/game/logic.ts';

export interface CourseStep {
    c: number;
    r: number;
    item: Item;
}

function piece(kind: Tool, c: number, r: number, dir: Dir = 1): CourseStep {
    if (kind === 'block' || kind === 'ladder') return { c, r, item: { kind } };
    return { c, r, item: { kind, dir } };
}

export const YARD_LATE_SOLUTIONS: CourseStep[][] = [
    [piece('ladder', 6, 9), piece('ladder', 6, 8), piece('ladder', 6, 7), piece('block', 7, 8)],
    [piece('ramp', 4, 8), piece('ramp', 7, 7), piece('fan', 10, 6), piece('block', 14, 7)],
    [piece('spring', 3, 8), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('fan', 12, 7)],
    [piece('fan', 4, 7), piece('gate', 7, 7), piece('spring', 8, 7), piece('block', 14, 8)],
    [piece('ramp', 5, 9), piece('ramp', 8, 8), piece('block', 10, 8), piece('fan', 12, 7)],
    [piece('ladder', 8, 9), piece('ladder', 8, 8), piece('spring', 10, 8), piece('gate', 16, 8)],
    [piece('gate', 16, 4), piece('ramp', 17, 8, -1), piece('ladder', 14, 7), piece('ladder', 14, 6)],
    [piece('spring', 3, 6), piece('block', 9, 7), piece('fan', 11, 6), piece('gate', 14, 6)],
    [piece('ladder', 5, 8), piece('ladder', 5, 7), piece('ramp', 8, 7), piece('spring', 11, 6)],
    [piece('spring', 3, 8), piece('fan', 11, 8), piece('block', 9, 9), piece('gate', 14, 8)],
    [piece('spring', 3, 6), piece('fan', 10, 6), piece('ramp', 14, 6), piece('block', 14, 4)],
    [piece('spring', 16, 6, -1), piece('gate', 10, 6, -1), piece('fan', 8, 6, -1), piece('block', 4, 7)],
    [piece('gate', 5, 8), piece('block', 7, 9), piece('fan', 9, 8), piece('ramp', 13, 8)],
    [piece('fan', 5, 8), piece('ramp', 10, 8), piece('spring', 13, 7), piece('block', 19, 8)],
    [piece('block', 4, 5), piece('fan', 5, 4), piece('spring', 11, 7), piece('gate', 18, 10)],
    [piece('spring', 3, 8), piece('ramp', 10, 8), piece('fan', 13, 7), piece('gate', 16, 7), piece('ladder', 18, 7), piece('ladder', 18, 6)],
];

export const YARD_LATE_BAITS: CourseStep[][] = [
    [piece('ladder', 6, 9), piece('ladder', 6, 8), piece('block', 4, 7)],
    [piece('ramp', 4, 8, -1), piece('ramp', 7, 7), piece('fan', 10, 6), piece('block', 14, 7)],
    [piece('spring', 4, 8), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('fan', 12, 7)],
    [piece('fan', 4, 7), piece('gate', 7, 7), piece('spring', 8, 7), piece('block', 14, 3)],
    [piece('ramp', 5, 9, -1), piece('ramp', 8, 8), piece('block', 10, 8), piece('fan', 12, 7)],
    [piece('ladder', 8, 9), piece('ladder', 8, 8), piece('spring', 10, 8), piece('gate', 16, 8, -1)],
    [piece('gate', 16, 4, -1), piece('ramp', 17, 8, -1), piece('ladder', 14, 7), piece('ladder', 14, 6)],
    [piece('spring', 3, 6), piece('block', 9, 4), piece('fan', 11, 6), piece('gate', 14, 6)],
    [piece('ladder', 5, 8), piece('ladder', 5, 7), piece('ramp', 8, 7), piece('spring', 11, 6, -1)],
    [piece('spring', 4, 8), piece('fan', 11, 8), piece('block', 9, 9), piece('gate', 14, 8)],
    [piece('spring', 3, 6, -1), piece('fan', 10, 6), piece('ramp', 14, 6), piece('block', 8, 4)],
    [piece('spring', 16, 6), piece('gate', 10, 6, -1), piece('fan', 8, 6, -1), piece('block', 4, 7)],
    [piece('gate', 5, 8, -1), piece('block', 7, 9), piece('fan', 9, 8), piece('ramp', 13, 8)],
    [piece('fan', 5, 8), piece('ramp', 10, 8), piece('spring', 13, 7), piece('block', 19, 4)],
    [piece('block', 4, 2), piece('fan', 5, 4), piece('spring', 11, 7), piece('gate', 18, 10)],
    [piece('spring', 3, 8, -1), piece('ramp', 10, 8), piece('fan', 13, 7), piece('gate', 16, 7), piece('ladder', 18, 7), piece('ladder', 18, 6)],
];

export const ZONE2_SOLUTIONS: CourseStep[][] = [
    [piece('gate', 4, 4), piece('fan', 5, 4), piece('ramp', 7, 8, -1), piece('ladder', 6, 7), piece('ladder', 6, 6), piece('block', 5, 7)],
    [piece('fan', 5, 4), piece('gate', 8, 4), piece('ramp', 8, 8, -1), piece('block', 7, 8), piece('ladder', 6, 7), piece('ladder', 6, 6)],
    [piece('gate', 5, 4), piece('fan', 6, 4), piece('block', 8, 9), piece('ramp', 7, 8, -1), piece('ladder', 6, 7), piece('ladder', 6, 6)],
    [piece('gate', 7, 4), piece('fan', 8, 4), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('ramp', 9, 7, -1), piece('block', 8, 7)],
    [piece('fan', 7, 4), piece('gate', 10, 4), piece('block', 10, 9), piece('ladder', 9, 8), piece('ladder', 9, 7), piece('ramp', 8, 7, -1)],
    [piece('fan', 9, 4), piece('gate', 12, 4), piece('ladder', 12, 8), piece('ladder', 12, 7), piece('block', 11, 8), piece('ramp', 10, 7, -1)],
    [piece('spring', 4, 4), piece('gate', 9, 4), piece('ramp', 9, 8, -1), piece('block', 8, 8), piece('ladder', 7, 7), piece('ladder', 7, 6)],
    [piece('gate', 5, 4), piece('spring', 6, 4), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('block', 9, 8), piece('ramp', 8, 7, -1)],
    [piece('gate', 5, 4), piece('spring', 6, 4), piece('block', 10, 9), piece('ladder', 9, 8), piece('ladder', 9, 7), piece('ramp', 8, 7, -1)],
    [piece('spring', 7, 4), piece('gate', 12, 4), piece('ladder', 12, 8), piece('ladder', 12, 7), piece('ramp', 11, 7, -1), piece('block', 10, 7)],
    [piece('spring', 7, 4), piece('gate', 12, 4), piece('block', 12, 9), piece('ladder', 11, 8), piece('ladder', 11, 7), piece('ramp', 10, 7, -1)],
    [piece('spring', 5, 4), piece('fan', 10, 4), piece('ramp', 12, 8, -1), piece('ladder', 11, 7), piece('ladder', 11, 6), piece('block', 10, 7)],
    [piece('fan', 5, 4), piece('spring', 8, 4), piece('block', 12, 9), piece('ladder', 11, 8), piece('ladder', 11, 7), piece('ramp', 10, 7, -1)],
    [piece('fan', 7, 4), piece('spring', 10, 4), piece('ramp', 14, 8, -1), piece('block', 13, 8), piece('ladder', 12, 7), piece('ladder', 12, 6)],
    [piece('spring', 7, 4), piece('fan', 12, 4), piece('block', 14, 9), piece('ladder', 13, 8), piece('ladder', 13, 7), piece('ramp', 12, 7, -1)],
    [piece('fan', 9, 4), piece('spring', 12, 4), piece('ladder', 16, 8), piece('ladder', 16, 7), piece('ramp', 15, 7, -1), piece('block', 14, 7)],
    [piece('fan', 9, 4), piece('spring', 12, 4), piece('block', 16, 9), piece('ramp', 15, 8, -1), piece('ladder', 14, 7), piece('ladder', 14, 6)],
    [piece('spring', 11, 4), piece('fan', 16, 4), piece('ladder', 18, 8), piece('ladder', 18, 7), piece('block', 17, 8), piece('ramp', 16, 7, -1)],
    [piece('spring', 11, 4), piece('fan', 16, 4), piece('block', 18, 9), piece('ramp', 17, 8, -1), piece('ladder', 16, 7), piece('ladder', 16, 6)],
    [piece('gate', 14, 4), piece('spring', 15, 4), piece('ramp', 19, 8, -1), piece('block', 18, 8), piece('ladder', 17, 7), piece('ladder', 17, 6)],
];

export const ZONE2_WRONG: CourseStep[][][] = [
    [
        [piece('gate', 4, 4, -1), piece('fan', 5, 4), piece('ramp', 7, 8, -1), piece('ladder', 6, 7), piece('ladder', 6, 6), piece('block', 5, 7)],
        [piece('gate', 4, 4), piece('fan', 5, 4, -1), piece('ramp', 7, 8, -1), piece('ladder', 6, 7), piece('ladder', 6, 6), piece('block', 5, 7)],
        [piece('gate', 4, 4), piece('fan', 5, 4), piece('ramp', 7, 8, -1), piece('ladder', 6, 7), piece('ladder', 6, 6), piece('block', 4, 6)],
    ],
    [
        [piece('fan', 5, 4, -1), piece('gate', 8, 4), piece('ramp', 8, 8, -1), piece('block', 7, 8), piece('ladder', 6, 7), piece('ladder', 6, 6)],
        [piece('fan', 5, 4), piece('gate', 8, 4, -1), piece('ramp', 8, 8, -1), piece('block', 7, 8), piece('ladder', 6, 7), piece('ladder', 6, 6)],
        [piece('fan', 4, 4), piece('gate', 8, 4), piece('ramp', 8, 8, -1), piece('block', 7, 8), piece('ladder', 6, 7), piece('ladder', 6, 6)],
    ],
    [
        [piece('gate', 5, 4, -1), piece('fan', 6, 4), piece('block', 8, 9), piece('ramp', 7, 8, -1), piece('ladder', 6, 7), piece('ladder', 6, 6)],
        [piece('gate', 5, 4), piece('fan', 6, 4, -1), piece('block', 8, 9), piece('ramp', 7, 8, -1), piece('ladder', 6, 7), piece('ladder', 6, 6)],
        [piece('gate', 5, 4), piece('fan', 6, 4), piece('block', 8, 9), piece('ramp', 7, 8), piece('ladder', 6, 7), piece('ladder', 6, 6)],
    ],
    [
        [piece('gate', 7, 4, -1), piece('fan', 8, 4), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('ramp', 9, 7, -1), piece('block', 8, 7)],
        [piece('gate', 7, 4), piece('fan', 8, 4, -1), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('ramp', 9, 7, -1), piece('block', 8, 7)],
        [piece('gate', 7, 4), piece('fan', 8, 4), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('ramp', 9, 7), piece('block', 8, 7)],
    ],
    [
        [piece('fan', 7, 4, -1), piece('gate', 10, 4), piece('block', 10, 9), piece('ladder', 9, 8), piece('ladder', 9, 7), piece('ramp', 8, 7, -1)],
        [piece('fan', 7, 4), piece('gate', 10, 4, -1), piece('block', 10, 9), piece('ladder', 9, 8), piece('ladder', 9, 7), piece('ramp', 8, 7, -1)],
        [piece('fan', 7, 4), piece('gate', 10, 4), piece('block', 10, 9), piece('ladder', 9, 8), piece('ladder', 9, 7), piece('ramp', 8, 7)],
    ],
    [
        [piece('fan', 9, 4, -1), piece('gate', 12, 4), piece('ladder', 12, 8), piece('ladder', 12, 7), piece('block', 11, 8), piece('ramp', 10, 7, -1)],
        [piece('fan', 9, 4), piece('gate', 12, 4, -1), piece('ladder', 12, 8), piece('ladder', 12, 7), piece('block', 11, 8), piece('ramp', 10, 7, -1)],
        [piece('fan', 9, 4), piece('gate', 12, 4), piece('ladder', 12, 8), piece('ladder', 12, 7), piece('block', 11, 8), piece('ramp', 10, 7)],
    ],
    [
        [piece('spring', 4, 4, -1), piece('gate', 9, 4), piece('ramp', 9, 8, -1), piece('block', 8, 8), piece('ladder', 7, 7), piece('ladder', 7, 6)],
        [piece('spring', 4, 4), piece('gate', 9, 4, -1), piece('ramp', 9, 8, -1), piece('block', 8, 8), piece('ladder', 7, 7), piece('ladder', 7, 6)],
        [piece('spring', 3, 4), piece('gate', 9, 4), piece('ramp', 9, 8, -1), piece('block', 8, 8), piece('ladder', 7, 7), piece('ladder', 7, 6)],
    ],
    [
        [piece('gate', 5, 4, -1), piece('spring', 6, 4), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('block', 9, 8), piece('ramp', 8, 7, -1)],
        [piece('gate', 5, 4), piece('spring', 6, 4, -1), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('block', 9, 8), piece('ramp', 8, 7, -1)],
        [piece('gate', 5, 4), piece('spring', 6, 4), piece('ladder', 10, 8), piece('ladder', 10, 7), piece('block', 9, 8), piece('ramp', 8, 7)],
    ],
    [
        [piece('gate', 5, 4, -1), piece('spring', 6, 4), piece('block', 10, 9), piece('ladder', 9, 8), piece('ladder', 9, 7), piece('ramp', 8, 7, -1)],
        [piece('gate', 5, 4), piece('spring', 6, 4, -1), piece('block', 10, 9), piece('ladder', 9, 8), piece('ladder', 9, 7), piece('ramp', 8, 7, -1)],
        [piece('gate', 5, 4), piece('spring', 6, 4), piece('block', 10, 9), piece('ladder', 9, 8), piece('ladder', 9, 7), piece('ramp', 8, 7)],
    ],
    [
        [piece('spring', 7, 4, -1), piece('gate', 12, 4), piece('ladder', 12, 8), piece('ladder', 12, 7), piece('ramp', 11, 7, -1), piece('block', 10, 7)],
        [piece('spring', 7, 4), piece('gate', 12, 4, -1), piece('ladder', 12, 8), piece('ladder', 12, 7), piece('ramp', 11, 7, -1), piece('block', 10, 7)],
        [piece('spring', 7, 4), piece('gate', 12, 4), piece('ladder', 12, 8), piece('ladder', 12, 7), piece('ramp', 11, 7), piece('block', 10, 7)],
    ],
    [
        [piece('spring', 7, 4, -1), piece('gate', 12, 4), piece('block', 12, 9), piece('ladder', 11, 8), piece('ladder', 11, 7), piece('ramp', 10, 7, -1)],
        [piece('spring', 7, 4), piece('gate', 12, 4, -1), piece('block', 12, 9), piece('ladder', 11, 8), piece('ladder', 11, 7), piece('ramp', 10, 7, -1)],
        [piece('spring', 7, 4), piece('gate', 12, 4), piece('block', 12, 9), piece('ladder', 11, 8), piece('ladder', 11, 7), piece('ramp', 10, 7)],
    ],
    [
        [piece('spring', 5, 4, -1), piece('fan', 10, 4), piece('ramp', 12, 8, -1), piece('ladder', 11, 7), piece('ladder', 11, 6), piece('block', 10, 7)],
        [piece('spring', 5, 4), piece('fan', 10, 4, -1), piece('ramp', 12, 8, -1), piece('ladder', 11, 7), piece('ladder', 11, 6), piece('block', 10, 7)],
        [piece('spring', 4, 4), piece('fan', 10, 4), piece('ramp', 12, 8, -1), piece('ladder', 11, 7), piece('ladder', 11, 6), piece('block', 10, 7)],
    ],
    [
        [piece('fan', 5, 4, -1), piece('spring', 8, 4), piece('block', 12, 9), piece('ladder', 11, 8), piece('ladder', 11, 7), piece('ramp', 10, 7, -1)],
        [piece('fan', 5, 4), piece('spring', 8, 4, -1), piece('block', 12, 9), piece('ladder', 11, 8), piece('ladder', 11, 7), piece('ramp', 10, 7, -1)],
        [piece('fan', 5, 4), piece('spring', 8, 4), piece('block', 12, 9), piece('ladder', 11, 8), piece('ladder', 11, 7), piece('ramp', 10, 7)],
    ],
    [
        [piece('fan', 7, 4, -1), piece('spring', 10, 4), piece('ramp', 14, 8, -1), piece('block', 13, 8), piece('ladder', 12, 7), piece('ladder', 12, 6)],
        [piece('fan', 7, 4), piece('spring', 10, 4, -1), piece('ramp', 14, 8, -1), piece('block', 13, 8), piece('ladder', 12, 7), piece('ladder', 12, 6)],
        [piece('fan', 6, 4), piece('spring', 10, 4), piece('ramp', 14, 8, -1), piece('block', 13, 8), piece('ladder', 12, 7), piece('ladder', 12, 6)],
    ],
    [
        [piece('spring', 7, 4, -1), piece('fan', 12, 4), piece('block', 14, 9), piece('ladder', 13, 8), piece('ladder', 13, 7), piece('ramp', 12, 7, -1)],
        [piece('spring', 7, 4), piece('fan', 12, 4, -1), piece('block', 14, 9), piece('ladder', 13, 8), piece('ladder', 13, 7), piece('ramp', 12, 7, -1)],
        [piece('spring', 7, 4), piece('fan', 12, 4), piece('block', 14, 9), piece('ladder', 13, 8), piece('ladder', 13, 7), piece('ramp', 12, 7)],
    ],
    [
        [piece('fan', 9, 4, -1), piece('spring', 12, 4), piece('ladder', 16, 8), piece('ladder', 16, 7), piece('ramp', 15, 7, -1), piece('block', 14, 7)],
        [piece('fan', 9, 4), piece('spring', 12, 4, -1), piece('ladder', 16, 8), piece('ladder', 16, 7), piece('ramp', 15, 7, -1), piece('block', 14, 7)],
        [piece('fan', 9, 4), piece('spring', 12, 4), piece('ladder', 16, 8), piece('ladder', 16, 7), piece('ramp', 15, 7), piece('block', 14, 7)],
    ],
    [
        [piece('fan', 9, 4, -1), piece('spring', 12, 4), piece('block', 16, 9), piece('ramp', 15, 8, -1), piece('ladder', 14, 7), piece('ladder', 14, 6)],
        [piece('fan', 9, 4), piece('spring', 12, 4, -1), piece('block', 16, 9), piece('ramp', 15, 8, -1), piece('ladder', 14, 7), piece('ladder', 14, 6)],
        [piece('fan', 9, 4), piece('spring', 12, 4), piece('block', 16, 9), piece('ramp', 15, 8), piece('ladder', 14, 7), piece('ladder', 14, 6)],
    ],
    [
        [piece('spring', 11, 4, -1), piece('fan', 16, 4), piece('ladder', 18, 8), piece('ladder', 18, 7), piece('block', 17, 8), piece('ramp', 16, 7, -1)],
        [piece('spring', 11, 4), piece('fan', 16, 4, -1), piece('ladder', 18, 8), piece('ladder', 18, 7), piece('block', 17, 8), piece('ramp', 16, 7, -1)],
        [piece('spring', 11, 4), piece('fan', 16, 4), piece('ladder', 18, 8), piece('ladder', 18, 7), piece('block', 17, 8), piece('ramp', 16, 7)],
    ],
    [
        [piece('spring', 11, 4, -1), piece('fan', 16, 4), piece('block', 18, 9), piece('ramp', 17, 8, -1), piece('ladder', 16, 7), piece('ladder', 16, 6)],
        [piece('spring', 11, 4), piece('fan', 16, 4, -1), piece('block', 18, 9), piece('ramp', 17, 8, -1), piece('ladder', 16, 7), piece('ladder', 16, 6)],
        [piece('spring', 11, 4), piece('fan', 16, 4), piece('block', 18, 9), piece('ramp', 17, 8), piece('ladder', 16, 7), piece('ladder', 16, 6)],
    ],
    [
        [piece('gate', 14, 4, -1), piece('spring', 15, 4), piece('ramp', 19, 8, -1), piece('block', 18, 8), piece('ladder', 17, 7), piece('ladder', 17, 6)],
        [piece('gate', 14, 4), piece('spring', 15, 4, -1), piece('ramp', 19, 8, -1), piece('block', 18, 8), piece('ladder', 17, 7), piece('ladder', 17, 6)],
        [piece('gate', 14, 4), piece('spring', 15, 4), piece('ramp', 19, 8, -1), piece('block', 19, 7), piece('ladder', 17, 7), piece('ladder', 17, 6)],
    ],
];
