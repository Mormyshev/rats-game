import { kit, type Kit } from './board';
import { TRAP_MARKS, type TrapConfig } from './traps';
import { COLS, ROWS } from './theme';
import { TUTORIAL_ZONE, tutorialLevels } from './tutorial';
import { allChapterLevels } from './chapters';
import { autoTraps } from './workshop';

const TILES = new Set(['.', '#', 'H', 'h', 'G', 'g', 'X', 'Z', 'W', 'w', '>', '<', '^', 'v', 'F', ...TRAP_MARKS]);
const TOOL_KEYS = ['block', 'spring', 'ladder', 'ramp', 'fan', 'gate', 'hay', 'plank', 'catapult', 'lantern', 'umbrella', 'hourglass', 'cheese'] as const;

export interface LevelPatch {
    name: string;
    hint: string;
    quota: number;
    kit: Kit;
    rows: string[];
}

export function readLevelPatch(raw: unknown): LevelPatch | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const source = raw as Record<string, unknown>;
    const name = typeof source.name === 'string' ? source.name.trim() : '';
    if (!name || name.length > 32) return null;
    if (typeof source.hint !== 'string' || source.hint.length > 180) return null;
    if (typeof source.quota !== 'number' || !Number.isInteger(source.quota) || source.quota < 1 || source.quota > 8) return null;
    if (!source.kit || typeof source.kit !== 'object' || Array.isArray(source.kit)) return null;
    const kitSource = source.kit as Record<string, unknown>;
    const next = kit({});
    let stock = 0;
    for (const tool of TOOL_KEYS) {
        const value = kitSource[tool] ?? 0;
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 9) return null;
        next[tool] = value;
        stock += value;
    }
    if (stock === 0) return null;
    if (!Array.isArray(source.rows) || source.rows.length !== ROWS) return null;
    let hole = false;
    let cage = false;
    const rows: string[] = [];
    for (const row of source.rows) {
        if (typeof row !== 'string' || row.length !== COLS) return null;
        for (const ch of row) {
            if (!TILES.has(ch)) return null;
            if (ch === 'H' || ch === 'h') hole = true;
            if (ch === 'G' || ch === 'g') cage = true;
        }
        rows.push(row);
    }
    if (!hole || !cage) return null;
    return { name, hint: source.hint, quota: source.quota, kit: next, rows };
}

export function applyLevelPatch(id: number, raw: unknown): boolean {
    const patch = readLevelPatch(raw);
    if (!patch) return false;
    const level = LEVELS.find((item) => item.id === id);
    if (!level) return false;
    level.name = patch.name;
    level.hint = patch.hint;
    level.quota = patch.quota;
    level.kit = patch.kit;
    level.rows = patch.rows.map((row) => row);
    // Trap letters drawn in the editor get their standard settings; the level's own stay.
    level.traps = autoTraps(level.rows, level.traps);
    return true;
}

export async function loadLevelOverrides(): Promise<void> {
    try {
        const response = await fetch(`${import.meta.env.BASE_URL}level-overrides.json?t=${Date.now()}`);
        if (!response.ok) return;
        const data: unknown = await response.json();
        if (!data || typeof data !== 'object' || Array.isArray(data)) return;
        for (const [key, value] of Object.entries(data)) {
            const id = Number(key);
            if (!Number.isInteger(id)) continue;
            applyLevelPatch(id, value);
        }
    } catch {
        return;
    }
}

export async function saveCampaignLevel(id: number, raw: unknown): Promise<'ok' | 'rejected' | 'offline'> {
    const patch = readLevelPatch(raw);
    if (!patch || !LEVELS.some((level) => level.id === id)) return 'rejected';
    try {
        const response = await fetch('/api/level', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, ...patch }),
        });
        if (response.status === 404) return 'offline';
        if (!response.ok) return 'rejected';
        return applyLevelPatch(id, patch) ? 'ok' : 'rejected';
    } catch {
        return 'offline';
    }
}

export type { Kit };
export { kit };

export interface LevelDef {
    id: number;
    zone: number;
    no: number;
    name: string;
    card: string;
    hint: string;
    win: string;
    quota: number;
    kit: Kit;
    spawnEvery: number;
    guide: Array<[number, number]>;
    rows: string[];
    /** Hidden traps and machines that need more than a cell mark (traps.ts). */
    traps?: TrapConfig;
    /** A lesson: its build is shown as ghosts from the start, at no cost. */
    tutorial?: boolean;
}

export interface ZoneInfo {
    id: number;
    /** Shown above the name on the zone card. */
    label: string;
    name: string;
    blurb: string;
    /** The supporter pack also opens it. */
    supporter?: boolean;
    /** Background and wall set its levels are drawn with. */
    look: ZoneLookId;
}

export type ZoneLookId = 'yard' | 'cellar' | 'barn' | 'pantry' | 'machines';

/** Zones in the order they are played; ids only fix the level ids, so saved stars stay put. */
const ALL_ZONES: ZoneInfo[] = [
    { id: TUTORIAL_ZONE, label: 'ОБУЧЕНИЕ', name: 'Первые шаги', blurb: 'одна деталь — один урок', look: 'yard' },
    { id: 11, label: 'ГЛАВА 1', name: 'Двор', blurb: 'детали работают вместе', look: 'yard' },
    { id: 12, label: 'ГЛАВА 2', name: 'Подвохи двора', blurb: 'ничто не то, чем кажется', look: 'barn' },
    { id: 13, label: 'ГЛАВА 3', name: 'Подвал', blurb: 'стены не стоят на месте', look: 'cellar' },
    { id: 14, label: 'ГЛАВА 4', name: 'Подвохи подвала', blurb: 'тьма, вода и трубы', look: 'cellar' },
    { id: 15, label: 'ГЛАВА 5', name: 'Испытания', blurb: 'подвохи мешают друг другу', look: 'pantry', supporter: true },
    { id: 16, label: 'ГЛАВА 6', name: 'Механизмы', blurb: 'всё решает время', look: 'machines' },
    { id: 17, label: 'ГЛАВА 7', name: 'Кошмар', blurb: 'для тех, кто прошёл всё', look: 'cellar' },
];

export const LEVELS: LevelDef[] = [...tutorialLevels(), ...allChapterLevels()];

/** Chapters in the order they are played; a chapter with no levels yet is left out. */
export const ZONES: ZoneInfo[] = ALL_ZONES.filter((zone) => LEVELS.some((level) => level.zone === zone.id));

/** The level after this one in play order: the next in its zone, else the first of the next zone. */
export function nextLevel(id: number): LevelDef | undefined {
    const order = ZONES.flatMap((zone) => levelsIn(zone.id));
    const index = order.findIndex((level) => level.id === id);
    return index >= 0 ? order[index + 1] : undefined;
}

export function totalStars(stars: Record<number, number>): number {
    return Object.values(stars).reduce((sum, n) => sum + n, 0);
}

export function levelsIn(zone: number): LevelDef[] {
    return LEVELS.filter((level) => level.zone === zone);
}

export function getLevel(id: number): LevelDef {
    return LEVELS.find((level) => level.id === id) ?? LEVELS[0];
}

export function findHoles(level: LevelDef): Array<{ c: number; r: number; dir: 1 | -1 }> {
    const holes: Array<{ c: number; r: number; dir: 1 | -1 }> = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const ch = level.rows[r][c];
            if (ch === 'H') holes.push({ c, r, dir: 1 });
            if (ch === 'h') holes.push({ c, r, dir: -1 });
        }
    }
    return holes;
}

for (const level of LEVELS) {
    if (level.rows.length !== ROWS) throw new Error(`${level.name}: row count`);
    level.rows.forEach((row, index) => {
        if (row.length !== COLS) throw new Error(`${level.name} row ${index}: width ${row.length}`);
    });
    if (findHoles(level).length === 0) throw new Error(`${level.name} has no burrow`);
    if (!level.rows.some((row) => row.includes('G') || row.includes('g'))) throw new Error(`${level.name} has no cage`);
    const stock = Object.values(level.kit).reduce((sum, n) => sum + n, 0);
    if (stock === 0) throw new Error(`${level.name} has no pieces`);
}
