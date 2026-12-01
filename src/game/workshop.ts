import { board, kit, type Kit } from './board';
import { LevelDef } from './levels';
import { TOOLS, type Tool } from './logic';
import { COLS, ROWS } from './theme';

export interface Brush {
    ch: string;
    label: string;
    help: string;
}

export const BRUSHES: Brush[] = [
    { ch: '#', label: 'кирпич', help: 'Стена и пол.' },
    { ch: 'H', label: 'нора →', help: 'Отсюда крысы идут вправо.' },
    { ch: 'h', label: 'нора ←', help: 'Отсюда крысы идут влево.' },
    { ch: 'G', label: 'клетка →', help: 'Дверь слева. Две клетки подряд.' },
    { ch: 'g', label: 'клетка ←', help: 'Дверь справа. Две клетки подряд.' },
    { ch: 'X', label: 'шипы', help: 'Крыса умирает, если наступает.' },
    { ch: 'Z', label: 'пила', help: 'Полукруг в полу. Поднимается, когда крыса рядом.' },
    { ch: 'W', label: 'стена', help: 'Висящий прямоугольник. Под ним нужна шахта.' },
    { ch: 'w', label: 'шахта', help: 'Путь падающей стены. Плита на пути её держит.' },
    { ch: '.', label: 'стереть', help: 'Пустая клетка.' },
    { ch: '>', label: 'сдвиг', help: 'Если это следующая клетка крысы, кирпич едет ей навстречу.' },
    { ch: 'F', label: 'побег', help: 'Заранее уезжает по ходу крысы. Она на него не наступает.' },
];

export const SLIDE_LABELS = ['сдвиг', 'сдвиг', 'сдвиг', 'сдвиг'];
export const SLIDE_HELP = [
    'Если это следующая клетка крысы, кирпич едет ей навстречу.',
    'Если это следующая клетка крысы, кирпич едет ей навстречу.',
    'Если это следующая клетка крысы, кирпич едет ей навстречу.',
    'Если это следующая клетка крысы, кирпич едет ей навстречу.',
];

export const TOOL_LABEL: Record<Tool, string> = {
    block: 'плита',
    spring: 'дуга',
    ladder: 'лестница',
    ramp: 'ступень',
    fan: 'толчок',
    gate: 'стрелка',
};

export interface Draft {
    id: string;
    name: string;
    hint: string;
    quota: number;
    kit: Kit;
    rows: string[];
}

const LIBRARY_KEY = 'rats.workshop.v1';
const CURRENT_KEY = 'rats.workshop.current';

export function blankDraft(): Draft {
    return {
        id: `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: 'Без имени',
        hint: '',
        quota: 4,
        kit: kit({}),
        rows: board(),
    };
}

export function cloneDraft(draft: Draft): Draft {
    return {
        id: draft.id,
        name: draft.name,
        hint: draft.hint,
        quota: draft.quota,
        kit: { ...draft.kit },
        rows: draft.rows.map((row) => row),
    };
}

export function draftHas(draft: Draft, chars: string): boolean {
    return draft.rows.some((row) => [...chars].some((ch) => row.includes(ch)));
}

export function campaignLevelId(id: string): number | null {
    const match = /^level-(\d+)$/.exec(id);
    if (!match) return null;
    const levelId = Number(match[1]);
    return Number.isInteger(levelId) ? levelId : null;
}

export function draftFromLevel(level: LevelDef): Draft {
    return {
        id: `level-${level.id}`,
        name: level.name,
        hint: level.hint,
        quota: level.quota,
        kit: { ...level.kit },
        rows: level.rows.map((row) => row),
    };
}

export function toLevel(draft: Draft): LevelDef {
    return {
        id: 0,
        zone: 0,
        no: 0,
        name: draft.name.trim() || 'Без имени',
        card: '',
        hint: draft.hint,
        win: 'Все крысы заперты в клетке',
        quota: draft.quota,
        kit: { ...draft.kit },
        spawnEvery: 880,
        guide: [],
        rows: draft.rows.map((row) => row),
    };
}

function clampCount(value: unknown, min: number, max: number, fallback: number): number {
    const number = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.max(min, Math.min(max, Math.round(number)));
}

export function normalizeDraft(raw: unknown, fallbackId?: string): Draft | null {
    if (!raw || typeof raw !== 'object') return null;
    const source = raw as Partial<Draft>;
    if (!Array.isArray(source.rows) || source.rows.length !== ROWS) return null;
    if (!source.rows.every((row) => typeof row === 'string' && row.length === COLS)) return null;
    const base = blankDraft();
    const kitSource: Partial<Kit> = source.kit ?? {};
    const next = kit({});
    for (const tool of TOOLS) {
        next[tool] = clampCount(kitSource[tool], 0, 9, 0);
    }
    return {
        id: typeof source.id === 'string' && source.id ? source.id : (fallbackId ?? base.id),
        name: typeof source.name === 'string' && source.name.trim() ? source.name.trim() : 'Без имени',
        hint: typeof source.hint === 'string' ? source.hint : '',
        quota: clampCount(source.quota, 1, 8, 4),
        kit: next,
        rows: source.rows.map((row) => row),
    };
}

function readJson(key: string): unknown {
    try {
        const text = localStorage.getItem(key);
        if (!text) return null;
        return JSON.parse(text) as unknown;
    } catch {
        return null;
    }
}

export function loadLibrary(): Draft[] {
    const raw = readJson(LIBRARY_KEY);
    const list = Array.isArray(raw) ? raw : [];
    return list.map((entry) => normalizeDraft(entry)).filter((entry): entry is Draft => entry !== null);
}

export function saveLibrary(list: Draft[]) {
    try {
        localStorage.setItem(LIBRARY_KEY, JSON.stringify(list));
    } catch {
        return;
    }
}

export function upsertLibrary(draft: Draft): Draft[] {
    const list = loadLibrary().filter((entry) => entry.id !== draft.id);
    list.unshift(cloneDraft(draft));
    saveLibrary(list);
    return list;
}

export function deleteFromLibrary(id: string) {
    saveLibrary(loadLibrary().filter((entry) => entry.id !== id));
}

export function loadCurrent(): Draft | null {
    return normalizeDraft(readJson(CURRENT_KEY));
}

export function saveCurrent(draft: Draft) {
    try {
        localStorage.setItem(CURRENT_KEY, JSON.stringify(draft));
    } catch {
        return;
    }
}

export function draftsFromFile(raw: unknown): Draft[] {
    const list = Array.isArray(raw) ? raw : [raw];
    return list.map((entry) => normalizeDraft(entry, `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`)).filter((entry): entry is Draft => entry !== null);
}

export function paintCell(rows: string[], c: number, r: number, ch: string) {
    const cells = rows[r].split('');
    cells[c] = ch;
    rows[r] = cells.join('');
}

export function occupiedCells(draft: Draft): number {
    return draft.rows.join('').split('').filter((cell) => cell !== '.').length;
}
