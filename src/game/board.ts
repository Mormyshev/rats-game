import { COLS, ROWS } from './theme';

export interface Kit {
    block: number;
    spring: number;
    ladder: number;
    ramp: number;
    fan: number;
    gate: number;
<<<<<<< HEAD
}

export function kit(partial: Partial<Kit>): Kit {
    return { block: 0, spring: 0, ladder: 0, ramp: 0, fan: 0, gate: 0, ...partial };
=======
    /** Softens a fall from any height. */
    hay: number;
    /** A floor laid in one cell: bridges a gap, covers a belt. */
    plank: number;
    /** Throws a rat eight cells forward. */
    catapult: number;
    /** Lights the dark cellar round it. */
    lantern: number;
    /** Taken by the first rat to pass: its next fall is a slow, safe glide. */
    umbrella: number;
    /** Holds each rat that reaches it for a second. */
    hourglass: number;
    /** Turns a rat that smells it (four cells along the floor) toward it; the first to arrive eats it. */
    cheese: number;
}

export function kit(partial: Partial<Kit>): Kit {
    return { block: 0, spring: 0, ladder: 0, ramp: 0, fan: 0, gate: 0, hay: 0, plank: 0, catapult: 0, lantern: 0, umbrella: 0, hourglass: 0, cheese: 0, ...partial };
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
}

export function board(): string[] {
    return Array.from({ length: ROWS }, () => '.'.repeat(COLS));
}

export function put(rows: string[], r: number, c: number, ch: string) {
    const cells = rows[r].split('');
    cells[c] = ch;
    rows[r] = cells.join('');
}

export function span(rows: string[], r: number, c0: number, c1: number, ch: string) {
    for (let c = c0; c <= c1; c++) put(rows, r, c, ch);
}

/** Brick from topRow down to the bottom. Overwrites anything already on those rows. */
export function mass(rows: string[], c0: number, c1: number, top: number) {
    for (let r = top; r < ROWS; r++) span(rows, r, c0, c1, '#');
}

/** Open a shaft and put spikes on the bottom row. */
export function pit(rows: string[], cols: number[], from: number) {
    for (const c of cols) {
        for (let r = from; r < ROWS - 1; r++) put(rows, r, c, '.');
        put(rows, ROWS - 1, c, 'X');
    }
}

/** Door faces the side the rats walk in from. `1` opens left, `-1` opens right. */
export function cage(rows: string[], r: number, c: number, face: 1 | -1) {
    const ch = face === 1 ? 'G' : 'g';
    put(rows, r, c, ch);
    put(rows, r, c + 1, ch);
}
