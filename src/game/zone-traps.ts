/**
 * The thirty traps as the trap book lists them: name, the card line and how to beat each one,
 * in the two pages of the book (the yard set and the cellar set).
 */
import type { TrapKey } from './trap-scenes';
import type { TrapConfig } from './traps';

interface TrapLevelText {
    key: TrapKey;
    name: string;
    card: string;
    hint: string;
}

/** Zone 3, «Подвохи двора»: the yard turns out not to be what it looks like. */
const YARD_TRAPS: TrapLevelText[] = [
    { key: 'floor', name: 'Трещина', card: 'Пол держит одну крысу', hint: 'Присмотрись к сколу на плитке: под второй крысой она рухнет' },
    { key: 'wall', name: 'Невидимка', card: 'Пыль упирается в пустоту', hint: 'Где пыль сползает вниз, стоит невидимая стенка. На неё можно взойти' },
    { key: 'plate', name: 'Засов', card: 'Решётку поднимает плита', hint: 'Сначала кто-то должен наступить на плиту на полке' },
    { key: 'bridge', name: 'Мост-призрак', card: 'Пыль лежит на пустоте', hint: 'Над ямой шипы — не прыгай. Пыль лежит на невидимом мосту' },
    { key: 'fake', name: 'Обманка', card: 'Ржавая клетка слишком близко', hint: 'Ржавая клетка — ложная, под ней люк. Настоящая спрятана дальше' },
    { key: 'loose', name: 'Шатун', card: 'С потолка сыплется песок', hint: 'Подопри шаткий кирпич, пока он не упал за первой крысой' },
    { key: 'snare', name: 'Сено', card: 'В сене что-то блестит', hint: 'Под сеном мышеловка. Ящик на неё — и поверху горкой' },
    { key: 'turn', name: 'Вертушка', card: 'Стрелка меняет сторону', hint: 'Каждую вторую крысу вертушка разворачивает. Верни её воротами' },
    { key: 'domino', name: 'Домино', card: 'Плита у края ямы', hint: 'Плита упадёт мостом, а первая крыса отскочит назад' },
    { key: 'scales', name: 'Весы', card: 'Мост висит на весах', hint: 'Мост поднят, пока на чаше груз' },
    { key: 'bait', name: 'Сырный след', card: 'Сыр сманивает крысу', hint: 'Крыса свернёт к сыру, если его видно. Отгороди' },
    { key: 'crow', name: 'Воровка', card: 'Ворона любит блестящее', hint: 'Ворона унесёт деталь, что ближе к ней. Подсунь лишнюю' },
    { key: 'rusty', name: 'Скрип', card: 'Ржавая пружина уже стоит', hint: 'Чужая пружина выдержит два прыжка. Поставь свою' },
    { key: 'sneak', name: 'Встречная', card: 'В полу у клетки щель', hint: 'Из щели выскочит крыса навстречу. Путь должен быть в обе стороны' },
    { key: 'cliff', name: 'Высота', card: 'Нора под самым потолком', hint: 'С четырёх клеток падать нельзя — подстели сено' },
];

/** Zone 4, «Подвохи подвала»: darkness, water and the farmer's machines. */
const CELLAR_TRAPS: TrapLevelText[] = [
    { key: 'dark', name: 'Потёмки', card: 'Видно только крыс', hint: 'Фонарь осветит дорогу, а там уже видно, что делать' },
    { key: 'draft', name: 'Сквозняк', card: 'Ветер дует через раз', hint: 'На сквозняк надежды нет — свой вентилятор надёжнее' },
    { key: 'oil', name: 'Скользко', card: 'Тёмное пятно у лестницы', hint: 'Масло проносит на две клетки. Поставь упор за лестницей' },
    { key: 'timer', name: 'Секунды', card: 'Дверь открыта недолго', hint: 'Смотри на часики. Крысам нужно бежать быстрее' },
    { key: 'web', name: 'Паутинка', card: 'Над дорогой висит паук', hint: 'Паутина держит крыс, а дверь закрывается. Перепрыгни её' },
    { key: 'pipes', name: 'Трубы', card: 'Две трубы без подписей', hint: 'Не каждая труба ведёт к клетке' },
    { key: 'water', name: 'Половодье', card: 'Сверху капает вода', hint: 'Низину затопит. Лучше её перепрыгнуть' },
    { key: 'belt', name: 'Лента', card: 'Лента едет навстречу', hint: 'По доскам лента не мешает' },
    { key: 'magnet', name: 'Магнит', card: 'Под потолком что-то висит', hint: 'Магнит тянет железо. Ящик-упор удержит пружину' },
    { key: 'noise', name: 'Тише!', card: 'Потолок в трещинах', hint: 'Громкие пружины обрушат потолок. Лестницы тихие' },
    { key: 'cat', name: 'Кот', card: 'На полке дремлет кот', hint: 'Закрой коту обзор ящиком под самой мордой' },
    { key: 'clone', name: 'Двойники', card: 'Странная машина на дороге', hint: 'Каждая копия бежит назад. Разверни её воротами' },
    { key: 'rhythm', name: 'Мигалка', card: 'Мост мигает в такт', hint: 'Пешком не успеть. Нужна скорость, а не прыжок' },
    { key: 'mirror', name: 'Зазеркалье', card: 'Воздух странно мерцает', hint: 'Верь светящейся дорожке, а не стрелке на детали' },
    { key: 'clock', name: 'Часы', card: 'Часы над клеткой тикают', hint: 'Пешком последняя не успеет. Нужен дальний бросок' },
];

export const TRAP_ZONE_TEXT: Record<number, TrapLevelText[]> = { 3: YARD_TRAPS, 4: CELLAR_TRAPS };

/** Map letters that are a trap of the book, by trap. */
const MARK_KEYS: Record<string, TrapKey> = {
    C: 'floor', I: 'wall', P: 'plate', B: 'plate', D: 'timer', N: 'bridge', T: 'fake', Q: 'fake', L: 'loose', M: 'snare',
    V: 'turn', K: 'oil', Y: 'web', A: 'draft', J: 'clone', O: 'rhythm', '%': 'domino', '!': 'sneak', E: 'belt', '&': 'scales', '*': 'noise',
};

/** Every trap of the book a level holds (its map letters and its settings), so winning it fills the book. */
export function trapKeysOf(rows: string[], config: TrapConfig = {}): TrapKey[] {
    const keys = new Set<TrapKey>();
    for (const row of rows) for (const ch of row) if (MARK_KEYS[ch]) keys.add(MARK_KEYS[ch]);
    if (keys.has('timer')) keys.delete('plate');
    if (config.pipes?.length) keys.add('pipes');
    if (config.dark) keys.add('dark');
    if (config.water) keys.add('water');
    if (config.cat) keys.add('cat');
    if (config.magnet) keys.add('magnet');
    if (config.bait) keys.add('bait');
    if (config.crow) keys.add('crow');
    if (config.cliff) keys.add('cliff');
    if (config.rusty) keys.add('rusty');
    if (config.mirror) keys.add('mirror');
    if (config.cageTimer) keys.add('clock');
    return [...keys];
}
