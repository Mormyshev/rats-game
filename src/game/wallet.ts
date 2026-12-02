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
 * The whole game gives about 4270 cheese (101 levels: 303 stars × 10, 30 traps × 5,
 * achievements 1090), plus the chef's hat bonus after it is bought. A player who wins every level
 * on three stars has, chapter by chapter, about:
 *   tutorial 490 · «Двор» 940 · «Подвохи двора» 1640 · «Подвал» 2090 · «Подвохи подвала» 2910 ·
 *   «Испытания» 3390 · «Механизмы» 3830 · «Кошмар» 4270.
 * Bought cheapest first, the hats cost 300 / 700 / 1200 / 1800 / 2500 / 3400 in all: the cap after
 * the tutorial, the bow halfway through «Двор», then about one hat a chapter, and the tricorn
 * only after «Испытания». A player who drops stars gets there a chapter or two later.
 */
export const HATS: Hat[] = [
    { id: 'cap', name: 'Кепка', price: 300, power: 'Подсказки на уровнях' },
    { id: 'bow', name: 'Бантик', price: 400, power: 'Первая неудача не в счёт' },
    { id: 'flower', name: 'Ромашка', price: 500, power: 'Чует спрятанные подвохи' },
    { id: 'chef', name: 'Колпак повара', price: 600, power: '+50% сыра за звёзды' },
    { id: 'helmet', name: 'Каска шахтёра', price: 700, power: 'Свет в темноте' },
    { id: 'pirate', name: 'Треуголка', price: 900, power: 'Подсказка — вся сборка' },
    { id: 'crown', name: 'Золотая корона', price: 0, power: 'Знак поддержки', supporter: true },
];

/** What the supporter pack gives, shown in the shop as is. */
export const SUPPORTER_PERKS = [
    'Золотая корона для крыс — только в этом наборе',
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
}

function load(): WalletData {
    const empty: WalletData = { spent: 0, bonus: 0, owned: [], hat: null, supporter: false, opened: [], found: [], saved: 0, achieved: [], fur: null };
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
}

/** Cheese: ten for each star, five for each trap in the book, plus achievement rewards, minus what was spent. */
export function cheese(totalStars: number): number {
    const data = load();
    return totalStars * 10 + data.found.length * 5 + data.bonus - data.spent;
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
export function buyHat(id: HatId, totalStars: number): boolean {
    const hat = HATS.find((item) => item.id === id);
    if (!hat || hat.supporter || ownedHats().includes(id) || cheese(totalStars) < hat.price) return false;
    const data = load();
    data.spent += hat.price;
    data.owned.push(id);
    data.hat = id;
    save(data);
    return true;
}

export function isSupporter(): boolean {
    return load().supporter;
}

export function openedByPurchase(zoneId: number): boolean {
    return load().opened.includes(zoneId);
}

/**
 * Called by the payment integration once a purchase is confirmed by the store. There is no
 * payment provider in this build yet; nothing in the game calls this on its own.
 */
/** The fur colour the rats wear (cream unless chosen). */
export function wornFur(): FurId {
    const fur = load().fur;
    return fur && furOpen(fur) ? fur : 'cream';
}

/** A colour opens with its achievement; cream is always there. */
export function furOpen(id: FurId): boolean {
    const fur = FURS.find((item) => item.id === id);
    return !!fur && (!fur.achievement || load().achieved.includes(fur.achievement));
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

/** The chef's hat: half as much cheese again for stars won after it was bought. */
export function chefBonus(newStars: number): number {
    if (newStars <= 0 || !hasHat('chef')) return 0;
    const data = load();
    const extra = newStars * 5;
    data.bonus += extra;
    save(data);
    return extra;
}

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
    done: (p: { stars: Record<number, number>; found: number; saved: number; zoneDone: (zone: number) => boolean }) => boolean;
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
];

/** Award achievements that are newly done; returns their names. */
export function checkAchievements(stars: Record<number, number>, zoneDone: (zone: number) => boolean): Achievement[] {
    const data = load();
    const fresh = ACHIEVEMENTS.filter((a) => !data.achieved.includes(a.id) && a.done({ stars, found: data.found.length, saved: data.saved, zoneDone }));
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
