/**
 * Brute-force solver for one level: tries every build of up to N pieces from the level's kit
 * on the cells near a floor, and reports how many builds win at each size.
 *
 *   npm run solve -- <level id> [max pieces] [show]
 *
 * It is a design tool for hard levels: a good hard level has no win with fewer pieces than its
 * own build, few wins at that size, and its tempting builds lose.
 */
import { getLevel } from '../src/game/levels.ts';
import { canPlace, createWorld, isSolid, placeItem, SIM_STEP_MS, startRun, tick, TOOLS, UNDIRECTED, type Item, type Tool, type World } from '../src/game/logic.ts';
import { COLS, ROWS } from '../src/game/theme.ts';
import type { LevelDef } from '../src/game/levels.ts';

export type Build = Array<{ c: number; r: number; item: Item }>;

const DIRECTED: Tool[] = TOOLS.filter((tool) => !UNDIRECTED.includes(tool));

/** Plays a build to the end. */
export function play(level: LevelDef, build: Build, frames = 2600): World {
    const world = createWorld(level);
    for (const step of build) placeItem(world, step.c, step.r, { ...step.item });
    startRun(world);
    for (let f = 0; f < frames && !world.finished; f++) tick(world, SIM_STEP_MS);
    return world;
}

/** Open cells a piece could matter in: from one row under a floor-standing cell to two above it. */
export function candidates(level: LevelDef): Array<[number, number]> {
    const world = createWorld(level);
    const standing: Array<[number, number]> = [];
    for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < COLS; c++) if (!isSolid(world, c, r) && isSolid(world, c, r + 1)) standing.push([c, r]);
    }
    const out: Array<[number, number]> = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (!canPlace(world, c, r)) continue;
            if (standing.some(([sc, sr]) => Math.abs(sc - c) <= 1 && sr - r >= -1 && sr - r <= 2)) out.push([c, r]);
        }
    }
    return out;
}

/** Every way to fill `size` slots from the kit, as item lists (directions included). */
function variants(level: LevelDef, size: number): Item[][] {
    const kinds: Item[] = [];
    for (const [tool, count] of Object.entries(level.kit) as Array<[Tool, number]>) {
        if (!count) continue;
        if (DIRECTED.includes(tool)) kinds.push({ kind: tool, dir: 1 } as Item, { kind: tool, dir: -1 } as Item);
        else kinds.push({ kind: tool } as Item);
    }
    const out: Item[][] = [];
    const pick = (from: number, list: Item[]) => {
        if (list.length === size) {
            const used: Partial<Record<Tool, number>> = {};
            for (const item of list) used[item.kind] = (used[item.kind] ?? 0) + 1;
            if ((Object.entries(used) as Array<[Tool, number]>).every(([tool, n]) => n <= level.kit[tool])) out.push(list);
            return;
        }
        for (let i = from; i < kinds.length; i++) pick(i, [...list, kinds[i]]);
    };
    pick(0, []);
    return out;
}

/** All winning builds of exactly `size` pieces (stops after `limit`). */
export function solve(level: LevelDef, size: number, limit = Infinity, cells = candidates(level)): { wins: Build[]; tried: number } {
    const wins: Build[] = [];
    let tried = 0;
    for (const items of variants(level, size)) {
        const choose = (start: number, at: Array<[number, number]>) => {
            if (wins.length >= limit) return;
            if (at.length === items.length) {
                const build = items.map((item, i) => ({ c: at[i][0], r: at[i][1], item }));
                tried++;
                if (play(level, build).finished === 'win') wins.push(build);
                return;
            }
            const k = at.length;
            // Identical items in a row are placed in increasing cell order, so each set is tried once.
            const same = k > 0 && JSON.stringify(items[k]) === JSON.stringify(items[k - 1]);
            for (let i = same ? start + 1 : 0; i < cells.length; i++) {
                if (at.some(([c, r]) => c === cells[i][0] && r === cells[i][1])) continue;
                choose(i, [...at, cells[i]]);
            }
        };
        choose(-1, []);
    }
    return { wins, tried };
}

export const show = (build: Build) => build.map((s) => `${s.item.kind}${'dir' in s.item ? (s.item.dir === 1 ? '>' : '<') : ''}@${s.c},${s.r}`).join(' ');

if (/solve.m[jt]s$/.test(process.argv[1] ?? '')) {
    const id = Number(process.argv[2]);
    const max = Number(process.argv[3] ?? 2);
    const level = getLevel(id);
    const cells = candidates(level);
    console.log(`${level.name}: ${cells.length} cells`);
    for (let size = 0; size <= max; size++) {
        const t0 = Date.now();
        const { wins, tried } = solve(level, size, 40, cells);
        console.log(`${size} pieces: ${wins.length}${wins.length >= 40 ? '+' : ''} wins of ${tried} tried, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
        for (const build of wins.slice(0, 8)) console.log('   ', show(build));
    }
}
