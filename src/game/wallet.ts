/**
 * Motivation and the shop: cheese earned by playing, hats bought with it, the trap book,
 * achievements, and the supporter pack. Everything is plain data in localStorage.
 *
 * Fairness rules this module keeps:
 *  - every level can be won without paying; paid things are looks, extra hard levels and a
 *    shortcut to a zone that stars also open;
 *  - no timers that pressure a purchase, no random boxes, prices shown up front.
 */
import { FURS, type FurId } from './fur';
import type { TrapKey } from './trap-scenes';
import { saveToCloud } from './yandex';

const KEY = 'rats.wallet.v1';

export type HatId = 'cap' | 'bow' | 'flower' | 'helmet' | 'pirate' | 'chef' | 'crown';

export interface Hat {
    id: HatId;
    name: string;
    price: number;
    /** What owning it does in play, as the shop shows it. */
    power: string;
    /** Only in the supporter pack. */
    supporter?: boolean;
}

/**
 * Hats are earned by playing through, and each one owned gives a power in play (Game.ts and the
 * trap view read `hasHat`). Only cheese earned in play buys them; the supporter's crown has no
 * power, so money never buys an edge.
 *
 * Hats must be hard to earn: cheese comes only from getting further. A star is worth
 * more the harder its chapter (STAR_CHEESE in levels.ts): tutorial 5, «Двор» and «Подвохи двора»
 * 10, «Подвал» and «Подвохи подвала» 12, «Испытания» and «Механизмы» 15, «Кошмар» 20. With 106
 * levels, 30 traps × 5 and the achievements (1090), a player with three stars everywhere has by
 * the end of each chapter about:
 *   tutorial 380 · «Двор» 880 · «Подвохи двора» 1570 · «Подвал» 2110 · «Подвохи подвала» 2970 ·
 *   «Испытания» 3630 · «Механизмы» 4310 · «Кошмар» 4990
 * (plus the chef's half again on stars won after buying it, and 230 for the collection).
 *
 * Bought in the shop's order, each hat is one chapter's work for a three-star player:
 *   cap 800 (all 880 after «Двор») · bow 700 (1500, «Подвохи двора») · daisy 550 (2050,
 *   «Подвал») · helmet 850 (2900, «Подвохи подвала», in time for «Кошмар» in the dark) ·
 *   chef 650 (3550, «Испытания») · tricorn 1300 (4850, only at the very end).
 * A player on about two stars a level ends near 4100: five hats; the tricorn needs the stars
 * won back. Fur colours (300–900) are given by their achievements; buying one is only having it
 * sooner, at the cost of a hat later.
 */
export const HATS: Hat[] = [
    { id: 'cap', name: 'Кепка', price: 800, power: 'Подсказки на уровнях' },
    { id: 'bow', name: 'Бантик', price: 700, power: 'Первая неудача не в счёт' },
    { id: 'flower', name: 'Ромашка', price: 550, power: 'Чует спрятанные подвохи' },
    { id: 'helmet', name: 'Каска шахтёра', price: 850, power: 'Фонарь в темноте' },
    { id: 'chef', name: 'Колпак повара', price: 650, power: '+50% сыра за звёзды' },
    { id: 'pirate', name: 'Треуголка', price: 1300, power: 'Подсказка — вся сборка' },
    { id: 'crown', name: 'Золотая корона', price: 0, power: 'Правка любого уровня', supporter: true },
];

/** What the supporter pack gives, shown in the shop as is. */
export const SUPPORTER_PERKS = [
    'Золотая корона для крыс — только в этом наборе',
    'Правка любого уровня: своя версия, без звёзд',
    'Глава «Испытания» сразу, не проходя глав до неё',
];

interface WalletData {
    spent: number;
    bonus: number;
    owned: HatId[];
    hat: HatId | null;
    supporter: boolean;
    opened: number[];
    found: TrapKey[];
    saved: number;
    achieved: string[];
    fur: FurId | null;
    /** Fur colours bought with cheese. */
    furs: FurId[];
}

function load(): WalletData {
    const empty: WalletData = { spent: 0, bonus: 0, owned: [], hat: null, supporter: false, opened: [], found: [], saved: 0, achieved: [], fur: null, furs: [] };
    try {
        const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
        if (!raw || typeof raw !== 'object') return empty;
        return { ...empty, ...(raw as Partial<WalletData>) };
    } catch {
        return empty;
    }
}

function save(data: WalletData) {
    try {
        localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
        return;
    }
    saveToCloud();
}

/**
 * Cheese: what the stars are worth (`starCheese` in levels.ts: more for harder chapters), five for
 * each trap in the book, plus achievement rewards, minus what was spent.
 */
export function cheese(fromStars: number): number {
    const data = load();
    // A save from the old prices may have spent more than its stars are now worth: never below zero.
    return Math.max(0, fromStars + data.found.length * 5 + data.bonus - data.spent);
}

export function ownedHats(): HatId[] {
    const data = load();
    return data.supporter ? [...new Set<HatId>([...data.owned, 'crown'])] : data.owned;
}

export function equippedHat(): HatId | null {
    return load().hat;
}

export function wearHat(id: HatId | null) {
    const data = load();
    if (id && !ownedHats().includes(id)) return;
    data.hat = id;
    save(data);
}

/** Buy a hat with cheese; false if it costs more than there is. */
export function buyHat(id: HatId, fromStars: number): boolean {
    const hat = HATS.find((item) => item.id === id);
    if (!hat || hat.supporter || ownedHats().includes(id) || cheese(fromStars) < hat.price) return false;
    const data = load();
    data.spent += hat.price;
    data.owned.push(id);
    data.hat = id;
    save(data);
    return true;
}

/** Buy a fur colour with cheese; false if it is open already or costs more than there is. */
export function buyFur(id: FurId, fromStars: number): boolean {
    const fur = FURS.find((item) => item.id === id);
    if (!fur?.price || furOpen(id) || cheese(fromStars) < fur.price) return false;
    const data = load();
    data.spent += fur.price;
    data.furs.push(id);
    data.fur = id;
    save(data);
    return true;
}

/** The cheapest hat or colour not had yet: the next thing to save up for. */
export function nextGoal(): { name: string; price: number } | null {
    const owned = ownedHats();
    const goals = [
        ...HATS.filter((hat) => !hat.supporter && !owned.includes(hat.id)).map((hat) => ({ name: hat.name, price: hat.price })),
        ...FURS.filter((fur) => fur.price && !furOpen(fur.id)).map((fur) => ({ name: `${fur.name} крыса`, price: fur.price ?? 0 })),
    ];
    goals.sort((a, b) => a.price - b.price);
    return goals[0] ?? null;
}

export function isSupporter(): boolean {
    return load().supporter;
}

export function openedByPurchase(zoneId: number): boolean {
    return load().opened.includes(zoneId);
}

/** The fur colour the rats wear (cream unless chosen). */
export function wornFur(): FurId {
    const fur = load().fur;
    return fur && furOpen(fur) ? fur : 'cream';
}

/** A colour is open once bought or once its achievement is won; cream is always there. */
export function furOpen(id: FurId): boolean {
    const fur = FURS.find((item) => item.id === id);
    if (!fur) return false;
    const data = load();
    return !fur.achievement || data.achieved.includes(fur.achievement) || data.furs.includes(id);
}

export function wearFur(id: FurId) {
    if (!furOpen(id)) return;
    const data = load();
    data.fur = id;
    save(data);
}

/** Owning this hat gives its power. */
export function hasHat(id: HatId): boolean {
    return ownedHats().includes(id);
}

/** The chef's hat: half as much cheese again for stars won after it was bought (`gain`: their worth). */
export function chefBonus(gain: number): number {
    if (gain <= 0 || !hasHat('chef')) return 0;
    const data = load();
    const extra = Math.round(gain / 2);
    data.bonus += extra;
    save(data);
    return extra;
}

/** The supporter pack is paid for (bought now, or restored by the platform on launch). */
export function grantSupporter() {
    const data = load();
    if (data.supporter) return;
    data.supporter = true;
    save(data);
}

/** Record a trap the player has met; true the first time. */
export function noteTrap(key: TrapKey): boolean {
    const data = load();
    if (data.found.includes(key)) return false;
    data.found.push(key);
    save(data);
    return true;
}

export function foundTraps(): TrapKey[] {
    return load().found;
}

export function addSaved(n: number) {
    const data = load();
    data.saved += n;
    save(data);
}

export interface Achievement {
    id: string;
    name: string;
    text: string;
    reward: number;
    done: (p: { stars: Record<number, number>; found: number; saved: number; hats: number; furs: number; zoneDone: (zone: number) => boolean }) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
    { id: 'first', name: 'Первый улов', text: 'Пройти первый уровень', reward: 20, done: (p) => Object.keys(p.stars).length >= 1 },
    { id: 'school', name: 'Выпускник', text: 'Пройти всё обучение', reward: 40, done: (p) => p.zoneDone(5) },
    { id: 'ten', name: 'Десяточка', text: 'Пройти 10 уровней', reward: 40, done: (p) => Object.keys(p.stars).length >= 10 },
    { id: 'perfect', name: 'Без единой ошибки', text: '10 уровней на три звезды', reward: 60, done: (p) => Object.values(p.stars).filter((n) => n >= 3).length >= 10 },
    { id: 'eye', name: 'Зоркий глаз', text: 'Найти 5 подвохов', reward: 30, done: (p) => p.found >= 5 },
    { id: 'detective', name: 'Сыщик', text: 'Найти 15 подвохов', reward: 60, done: (p) => p.found >= 15 },
    { id: 'all-traps', name: 'Книга заполнена', text: 'Найти все 30 подвохов', reward: 150, done: (p) => p.found >= 30 },
    { id: 'hundred', name: 'Сотня хвостов', text: 'Спасти 100 крыс', reward: 50, done: (p) => p.saved >= 100 },
    { id: 'yard', name: 'Хозяин двора', text: 'Пройти «Двор» и «Подвохи двора»', reward: 80, done: (p) => p.zoneDone(11) && p.zoneDone(12) },
    { id: 'cellar', name: 'Хозяин подвала', text: 'Пройти «Подвал» и «Подвохи подвала»', reward: 100, done: (p) => p.zoneDone(13) && p.zoneDone(14) },
    { id: 'trials', name: 'Испытатель', text: 'Пройти все «Испытания»', reward: 120, done: (p) => p.zoneDone(15) },
    { id: 'machines', name: 'Механик', text: 'Пройти «Механизмы»', reward: 140, done: (p) => p.zoneDone(16) },
    { id: 'nightmare', name: 'Без страха', text: 'Пройти «Кошмар»', reward: 200, done: (p) => p.zoneDone(17) },
    // The collection: hats and colours had (bought, or a colour won), not counting the crown.
    { id: 'dandy', name: 'Модник', text: 'Собрать 3 шапки', reward: 40, done: (p) => p.hats >= 3 },
    { id: 'hatter', name: 'Шляпник', text: 'Собрать все 6 шапок', reward: 100, done: (p) => p.hats >= 6 },
    { id: 'colors', name: 'Все окрасы', text: 'Открыть все окрасы', reward: 90, done: (p) => p.furs >= FURS.length },
];

/** Award achievements that are newly done; returns their names. */
export function checkAchievements(stars: Record<number, number>, zoneDone: (zone: number) => boolean): Achievement[] {
    const data = load();
    const hats = data.owned.filter((id) => id !== 'crown').length;
    const furs = FURS.filter((fur) => !fur.achievement || data.achieved.includes(fur.achievement) || data.furs.includes(fur.id)).length;
    const fresh = ACHIEVEMENTS.filter((a) => !data.achieved.includes(a.id) && a.done({ stars, found: data.found.length, saved: data.saved, hats, furs, zoneDone }));
    if (fresh.length === 0) return [];
    for (const a of fresh) {
        data.achieved.push(a.id);
        data.bonus += a.reward;
    }
    save(data);
    return fresh;
}

export function achieved(): string[] {
    return load().achieved;
}
