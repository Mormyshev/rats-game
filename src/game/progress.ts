import { saveToCloud } from './yandex';

const PROGRESS_KEY = 'rats.progress.v2';

/** Best stars (1–3) per campaign level id. A level with an entry has been won. */
export type StarMap = Record<number, number>;

export function loadStars(): StarMap {
    try {
        const raw: unknown = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '{}');
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
        const stars: StarMap = {};
        for (const [key, value] of Object.entries(raw)) {
            const id = Number(key);
            if (!Number.isInteger(id) || typeof value !== 'number' || !Number.isInteger(value)) continue;
            if (value < 1 || value > 3) continue;
            stars[id] = value;
        }
        return stars;
    } catch {
        return {};
    }
}

export function saveStars(stars: StarMap) {
    try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(stars));
    } catch {
        return;
    }
    saveToCloud();
}

/** ★ for the win, ★ for no hints, ★ for no hints and no lost run before it. */
export function starsFor(hints: number, fails: number): number {
    if (hints > 0) return 1;
    return fails > 0 ? 2 : 3;
}
