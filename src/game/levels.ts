import { board, cage, kit, mass, pit, put, span, type Kit } from './board';
import { COLS, ROWS } from './theme';
import { yardLate } from './yard-late';
import { zone2Stages } from './zone2';

const TILES = new Set(['.', '#', 'H', 'h', 'G', 'g', 'X', 'Z', 'W', 'w', '>', '<', '^', 'v', 'F']);
const TOOL_KEYS = ['block', 'spring', 'ladder', 'ramp', 'fan', 'gate'] as const;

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
}

const WIN = 'Все крысы заперты в клетке';

interface Draft {
    name: string;
    card: string;
    hint: string;
    quota: number;
    kit: Kit;
    spawnEvery?: number;
    rows: string[];
}

function level1(): string[] {
    const rows = board();
    put(rows, 6, 0, '#');
    put(rows, 6, 1, 'H');
    put(rows, 7, 0, '#');
    put(rows, 7, 1, '#');
    put(rows, 7, 2, '#');
    put(rows, 7, 3, '#');
    for (let row = 8; row < ROWS; row++) span(rows, row, 0, 21, '#');
    put(rows, 8, 8, '.');
    put(rows, 8, 9, '.');
    put(rows, 9, 8, 'X');
    put(rows, 9, 9, 'X');
    put(rows, 6, 6, 'X');
    put(rows, 6, 8, '#');
    cage(rows, 7, 12, 1);
    put(rows, 7, 15, '#');
    put(rows, 7, 21, '#');
    return rows;
}

function level2(): string[] {
    const rows = board();
    put(rows, 9, 4, '#');
    put(rows, 9, 5, 'H');
    span(rows, 10, 4, 6, '#');
    span(rows, 6, 7, 12, '.');
    span(rows, 7, 7, 12, '#');
    span(rows, 5, 7, 12, '#');
    cage(rows, 6, 10, 1);
    put(rows, 6, 13, '#');
    span(rows, 9, 7, 11, '.');
    put(rows, 9, 8, 'Z');
    span(rows, 10, 7, 8, 'X');
    span(rows, 11, 6, 12, '#');
    put(rows, 8, 7, '#');
    put(rows, 8, 11, '#');
    put(rows, 9, 12, '#');
    return rows;
}

function level3(): string[] {
    const rows = board();
    put(rows, 7, 0, '#');
    put(rows, 7, 1, 'H');
    mass(rows, 0, 9, 8);
    mass(rows, 10, 21, 7);
    span(rows, 6, 5, 8, 'X');
    pit(rows, [12], 7);
    put(rows, 7, 12, '#');
    span(rows, 2, 13, 14, 'W');
    span(rows, 3, 13, 14, 'W');
    span(rows, 4, 13, 14, 'w');
    span(rows, 5, 13, 14, 'w');
    span(rows, 6, 13, 14, 'w');
    cage(rows, 6, 15, 1);
    put(rows, 6, 18, '#');
    put(rows, 6, 19, '#');
    return rows;
}

function level4(): string[] {
    const rows = board();
    put(rows, 5, 0, '#');
    put(rows, 5, 1, 'H');
    mass(rows, 0, 6, 6);
    mass(rows, 9, 21, 9);
    pit(rows, [7, 8], 6);
    pit(rows, [13], 9);
    put(rows, 9, 13, '#');
    span(rows, 2, 14, 15, 'W');
    span(rows, 3, 14, 15, 'W');
    for (let row = 4; row <= 8; row++) span(rows, row, 14, 15, 'w');
    cage(rows, 8, 16, 1);
    put(rows, 8, 19, '#');
    put(rows, 8, 20, '#');
    return rows;
}

const drafts: Draft[] = [
    {
        name: 'Дыра',
        card: 'Не закрывай вход вниз',
        hint: 'Дыра может вести вниз. Блок — это пол',
        quota: 4,
        kit: kit({ block: 2 }),
        rows: level1(),
    },
    {
        name: 'Пасть',
        card: 'Мост над зубами',
        hint: 'Прямо пила поднимается. Лестница — на мост',
        quota: 4,
        kit: kit({ ladder: 4 }),
        rows: level2(),
    },
    {
        name: 'Карниз',
        card: 'Стена над полкой',
        hint: 'Ранняя ступень — на шипы. Плита держит стену',
        quota: 4,
        kit: kit({ ramp: 1, block: 1 }),
        rows: level3(),
    },
    {
        name: 'Колодец',
        card: 'Стена над колодцем',
        hint: 'Толчок через колодец. Плита держит стену',
        quota: 4,
        kit: kit({ fan: 1, block: 1 }),
        rows: level4(),
    },
    ...yardLate,
];

export interface ZoneInfo {
    id: number;
    name: string;
    blurb: string;
}

function pack(zone: number, list: Draft[]): LevelDef[] {
    return list.map((draft, index) => ({
        id: (zone - 1) * 20 + index + 1,
        zone,
        no: index + 1,
        name: draft.name,
        card: draft.card,
        hint: draft.hint,
        win: WIN,
        quota: draft.quota,
        kit: draft.kit,
        spawnEvery: draft.spawnEvery ?? 880,
        guide: [],
        rows: draft.rows,
    }));
}

export const ZONES: ZoneInfo[] = [
    { id: 1, name: 'Двор', blurb: 'двадцать ловушек · кликни номер' },
    { id: 2, name: 'Подвал', blurb: 'три сборки на уровень · живая одна' },
];

export const LEVELS: LevelDef[] = [...pack(1, drafts), ...pack(2, zone2Stages())];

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
