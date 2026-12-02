import fs from 'node:fs';
import path from 'node:path';

const COLS = 22;
const ROWS = 12;
const TILES = new Set(['.', '#', 'H', 'h', 'G', 'g', 'X', 'Z', 'W', 'w', '>', '<', '^', 'v', 'F']);
const TOOLS = ['block', 'spring', 'ladder', 'ramp', 'fan', 'gate'];

export function readPatch(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    if (!name || name.length > 32) return null;
    if (typeof raw.hint !== 'string' || raw.hint.length > 180) return null;
    if (typeof raw.quota !== 'number' || !Number.isInteger(raw.quota) || raw.quota < 1 || raw.quota > 8) return null;
    if (!raw.kit || typeof raw.kit !== 'object' || Array.isArray(raw.kit)) return null;
    const kit = {};
    let stock = 0;
    for (const tool of TOOLS) {
        const value = raw.kit[tool] ?? 0;
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 9) return null;
        kit[tool] = value;
        stock += value;
    }
    if (stock === 0) return null;
    if (!Array.isArray(raw.rows) || raw.rows.length !== ROWS) return null;
    let hole = false;
    let cage = false;
    for (const row of raw.rows) {
        if (typeof row !== 'string' || row.length !== COLS) return null;
        for (const ch of row) {
            if (!TILES.has(ch)) return null;
            if (ch === 'H' || ch === 'h') hole = true;
            if (ch === 'G' || ch === 'g') cage = true;
        }
    }
    if (!hole || !cage) return null;
    return {
        name,
        hint: raw.hint,
        quota: raw.quota,
        kit,
        rows: raw.rows.slice(),
    };
}

export function readLevelBody(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (typeof raw.id !== 'number' || !Number.isInteger(raw.id) || raw.id < 1 || raw.id > 40) return null;
    const patch = readPatch(raw);
    if (!patch) return null;
    return { id: raw.id, ...patch };
}

export function saveLevelFile(file, body) {
    const saved = readLevelBody(body);
    if (!saved) return false;
    let store = {};
    if (fs.existsSync(file)) {
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
        store = data;
    }
    const { id, ...patch } = saved;
    store[String(id)] = patch;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(store, null, 2)}\n`);
    return true;
}
