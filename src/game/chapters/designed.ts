/**
 * The chapters' levels: each is a map, a kit with decoys, the build that wins and the builds that
 * look right but lose. The level checker proves every one; scripts/chapter-report.mts proves no
 * shorter build wins (docs/level-design-guide.md).
 */
import type { Kit } from '../board';
import type { LevelDef } from '../levels';
import type { TrapStep } from '../trap-scenes';
import type { TrapConfig } from '../traps';
import { COLS, ROWS } from '../theme';

export interface Designed {
    name: string;
    card: string;
    hint: string;
    /** 12 rows of 22 cells. */
    rows: string[];
    kit: Kit;
    traps?: TrapConfig;
    quota: number;
    /**
     * A fall of this many cells or more kills (DEADLY_FALL unless set). Set per level to the
     * strictest height its own build survives, so long falls kill wherever they are not the way.
     */
    fall?: number;
    spawnEvery?: number;
    /** The build that wins. */
    fix: TrapStep[];
    /** Builds that look right and lose. */
    baits: TrapStep[][];
}

/** Pieces with no facing (as UNDIRECTED in logic.ts; kept here so the level files need not import the engine). */
const STILL: ReadonlyArray<string> = ['block', 'ladder', 'hay', 'plank', 'lantern', 'umbrella', 'hourglass', 'cheese'];

/** A piece at a cell; directed pieces face right unless `dir` is -1. */
export const at = (kind: TrapStep['item']['kind'], c: number, r: number, dir: 1 | -1 = 1): TrapStep =>
    ({ c, r, item: STILL.includes(kind) ? { kind } : { kind, dir } } as TrapStep);

/** A level map: 12 rows of 22 cells (the level checker reports a map of the wrong size). */
export function map(rows: string[]): string[] {
    return rows;
}

/** What is wrong with a map's size, or null. */
export function mapProblem(rows: string[]): string | null {
    if (rows.length === ROWS && rows.every((row) => row.length === COLS)) return null;
    return `the map must be ${ROWS} rows of ${COLS} cells: ${rows.length} rows, lengths ${rows.map((row) => row.length).join(',')}`;
}

/** Unless a level says otherwise, a fall of this many cells or more kills (a hay bale saves the rat). */
export const DEADLY_FALL = 4;

/** A level's own rules with its deadly fall height; a level that sets its cliff itself keeps it. */
export function withFall(traps: TrapConfig | undefined, fall = DEADLY_FALL): TrapConfig {
    return traps?.cliff ? traps : { ...(traps ?? {}), cliff: { deadly: fall } };
}

/** Level ids: (zone - 1) * 20 + number. */
export function chapterLevels(zone: number, list: Designed[]): LevelDef[] {
    return list.map((level, index) => ({
        id: (zone - 1) * 20 + index + 1,
        zone,
        no: index + 1,
        name: level.name,
        card: level.card,
        hint: level.hint,
        win: 'Уровень пройден',
        quota: level.quota,
        kit: level.kit,
        spawnEvery: level.spawnEvery ?? 880,
        guide: [],
        rows: level.rows,
        traps: withFall(level.traps, level.fall),
    }));
}
