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
    spawnEvery?: number;
    /** The build that wins. */
    fix: TrapStep[];
    /** Builds that look right and lose. */
    baits: TrapStep[][];
}

/** A piece at a cell; directed pieces face right unless `dir` is -1. */
export const at = (kind: TrapStep['item']['kind'], c: number, r: number, dir: 1 | -1 = 1): TrapStep =>
    ({ c, r, item: kind === 'block' || kind === 'ladder' || kind === 'hay' || kind === 'plank' || kind === 'lantern' ? { kind } : { kind, dir } } as TrapStep);

/** A level map: 12 rows of 22 cells (the level checker reports a map of the wrong size). */
export function map(rows: string[]): string[] {
    return rows;
}

/** What is wrong with a map's size, or null. */
export function mapProblem(rows: string[]): string | null {
    if (rows.length === ROWS && rows.every((row) => row.length === COLS)) return null;
    return `the map must be ${ROWS} rows of ${COLS} cells: ${rows.length} rows, lengths ${rows.map((row) => row.length).join(',')}`;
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
        traps: level.traps,
    }));
}
