import { levelsIn, ZONES, type LevelDef, type ZoneInfo } from './levels';
import { isSupporter, openedByPurchase } from './wallet';

/**
 * Chapters open one after another: the first is always open, and each next one opens once every
 * level of the chapter before it has been passed. The supporter pack also opens the chapters
 * marked `supporter`.
 */
export function zoneBefore(zone: ZoneInfo): ZoneInfo | null {
    const index = ZONES.findIndex((item) => item.id === zone.id);
    return index > 0 ? ZONES[index - 1] : null;
}

/** Every level of the chapter passed (a chapter with no levels is never passed). */
export function zonePassed(zoneId: number, stars: Record<number, number>): boolean {
    const levels = levelsIn(zoneId);
    return levels.length > 0 && levels.every((level) => stars[level.id] !== undefined);
}

export function zoneOpen(zone: ZoneInfo, stars: Record<number, number>): boolean {
    const before = zoneBefore(zone);
    if (!before) return true;
    if (zone.supporter && (isSupporter() || openedByPurchase(zone.id))) return true;
    // A chapter once played in stays open, even when new levels are added to the one before it.
    if (levelsIn(zone.id).some((level) => stars[level.id] !== undefined)) return true;
    return zonePassed(before.id, stars);
}

export function zoneById(id: number): ZoneInfo | undefined {
    return ZONES.find((zone) => zone.id === id);
}

/**
 * How the levels of a chapter open — hard but never a wall:
 *
 * - A window of two: the next two levels not passed yet are open, so one level that has the player
 *   stuck can wait while they go on. The tutorial teaches in order, one at a time.
 * - Star gates in each chapter after the tutorial: the chapter's last level, and in a chapter of
 *   ten levels or more also the level two thirds of the way in. They want a share of the stars the
 *   levels before could give, and the share grows chapter by chapter. A hint costs stars, so a
 *   player who leans on hints comes back to solve a few alone; the bow hat, which forgives a
 *   failed run, helps through the gates.
 *
 *   share wanted        middle gate   last level
 *   Двор                    60 %         65 %
 *   Подвохи двора           62 %         67 %
 *   Подвал                  64 %         70 %
 *   Подвохи подвала         66 %         72 %
 *   Испытания               68 %         74 %
 *   Механизмы               70 %         76 %
 *   Кошмар (8 levels)        —           78 %
 */
const GATE_SHARE: Array<[number, number]> = [
    [0.6, 0.65], [0.62, 0.67], [0.64, 0.7], [0.66, 0.72], [0.68, 0.74], [0.7, 0.76], [0.72, 0.78],
];
const WINDOW = 2;

/** Stars needed to open the level at `index`, counted over the whole chapter; 0 if it has no gate. */
export function gateStars(zoneId: number, index: number): number {
    const order = ZONES.findIndex((zone) => zone.id === zoneId);
    if (order <= 0) return 0;
    const count = levelsIn(zoneId).length;
    const [middle, last] = GATE_SHARE[Math.min(order - 1, GATE_SHARE.length - 1)];
    if (index === count - 1) return Math.round((count - 1) * 3 * last);
    if (count >= 10 && index === Math.round((count * 2) / 3)) return Math.round(index * 3 * middle);
    return 0;
}

export function zoneStars(zoneId: number, stars: Record<number, number>): number {
    return levelsIn(zoneId).reduce((sum, level) => sum + (stars[level.id] ?? 0), 0);
}

/**
 * Why a level is shut, or null when it is open. `gate` is set when stars are what it waits for;
 * `waitFor` is the earlier level to pass first.
 */
export function levelLock(zoneId: number, index: number, stars: Record<number, number>): { gate: number; have: number; waitFor?: LevelDef } | null {
    const levels = levelsIn(zoneId);
    const level = levels[index];
    if (!level || stars[level.id] !== undefined) return null;
    const have = zoneStars(zoneId, stars);
    const zone = zoneById(zoneId);
    const window = zone && zoneBefore(zone) === null ? 1 : WINDOW;
    const waiting = levels.slice(0, index).filter((item) => stars[item.id] === undefined);
    // Nothing beyond a gate that is still shut.
    for (let j = 0; j < index; j++) {
        const gate = gateStars(zoneId, j);
        if (gate > have && stars[levels[j].id] === undefined) return { gate, have, waitFor: levels[j] };
    }
    if (waiting.length >= window) return { gate: 0, have, waitFor: waiting[0] };
    const gate = gateStars(zoneId, index);
    return have >= gate ? null : { gate, have };
}

export function levelOpen(zoneId: number, index: number, stars: Record<number, number>): boolean {
    return levelLock(zoneId, index, stars) === null;
}
