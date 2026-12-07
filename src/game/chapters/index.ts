/**
 * The seven chapters after the tutorial, by zone id (level ids are (zone - 1) * 20 + number).
 * A chapter with no levels yet is left off the zone map.
 */
import type { LevelDef } from '../levels';
import type { TrapStep } from '../trap-scenes';
import { CH1 } from './ch1';
import { CH2 } from './ch2';
import { CH3 } from './ch3';
import { CH4 } from './ch4';
import { CH5 } from './ch5';
import { CH6 } from './ch6';
import { CH7 } from './ch7';
import { chapterLevels, type Designed } from './designed';

export const CHAPTER_LEVELS: Record<number, Designed[]> = { 11: CH1, 12: CH2, 13: CH3, 14: CH4, 15: CH5, 16: CH6, 17: CH7 };

export function allChapterLevels(): LevelDef[] {
    return Object.entries(CHAPTER_LEVELS).flatMap(([zone, list]) => chapterLevels(Number(zone), list));
}

function designedOf(levelId: number): Designed | null {
    const zone = Math.floor((levelId - 1) / 20) + 1;
    return CHAPTER_LEVELS[zone]?.[(levelId - 1) % 20] ?? null;
}

/** The winning build of a chapter level, by level id. */
export function chapterSolution(levelId: number): TrapStep[] | null {
    return designedOf(levelId)?.fix ?? null;
}

/** The tempting builds of a chapter level that must lose. */
export function chapterBaits(levelId: number): TrapStep[][] {
    return designedOf(levelId)?.baits ?? [];
}
