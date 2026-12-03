/**
 * «Обучение»: one short level per piece. The winning build is shown as ghosts from the start
 * (free, no star lost), and the card says what the piece does. The checker proves each build.
 */
import { board, cage, kit, mass, pit, put, span, type Kit } from './board';
import type { LevelDef } from './levels';
import type { TrapStep } from './trap-scenes';
import type { TrapConfig } from './traps';
import { withFall } from './chapters/designed';

export const TUTORIAL_ZONE = 5;

interface Lesson {
    name: string;
    card: string;
    hint: string;
    rows: string[];
    kit: Kit;
    fix: TrapStep[];
    traps?: TrapConfig;
}

/** Floor along row 7, wall and burrow on the left, cage on the right. */
function yard(hole = 1): string[] {
    const rows = board();
    mass(rows, 0, 21, 7);
    put(rows, 6, 0, '#');
    put(rows, 6, hole, 'H');
    cage(rows, 6, 19, 1);
    put(rows, 6, 21, '#');
    return rows;
}

/** Burrow facing right, cage behind it on the left, spikes ahead on the right. */
function backward(): string[] {
    const rows = board();
    mass(rows, 0, 21, 7);
    put(rows, 6, 0, '#');
    cage(rows, 6, 1, -1);
    put(rows, 6, 7, 'H');
    pit(rows, [15, 16], 7);
    put(rows, 6, 21, '#');
    return rows;
}

function stepUp(): string[] {
    const rows = board();
    mass(rows, 0, 21, 7);
    mass(rows, 12, 21, 5);
    put(rows, 6, 0, '#');
    put(rows, 6, 1, 'H');
    cage(rows, 4, 19, 1);
    put(rows, 4, 21, '#');
    return rows;
}

function ledge(): string[] {
    const rows = yard();
    put(rows, 6, 10, '#');
    return rows;
}

function lowRoof(): string[] {
    const rows = yard();
    pit(rows, [9, 10], 7);
    span(rows, 5, 8, 11, '#');
    return rows;
}

function highBurrow(): string[] {
    const rows = board();
    mass(rows, 0, 21, 9);
    span(rows, 3, 0, 4, '#');
    put(rows, 2, 0, '#');
    put(rows, 2, 1, 'H');
    cage(rows, 8, 19, 1);
    put(rows, 8, 21, '#');
    return rows;
}

/** A wall hangs over a pit just ahead of the burrow and drops into it as a bridge, a little after «Пуск». */
function slowBridge(): string[] {
    const rows = yard();
    pit(rows, [5], 7);
    put(rows, 0, 5, 'W');
    for (let r = 1; r <= 7; r++) put(rows, r, 5, 'w');
    return rows;
}

function widePit(): string[] {
    const rows = yard();
    pit(rows, [7, 8, 9, 10, 11, 12, 13], 7);
    return rows;
}

/** Pieces with no facing (as UNDIRECTED in logic.ts; kept here so the level files need not import the engine). */
const STILL: ReadonlyArray<string> = ['block', 'ladder', 'hay', 'plank', 'lantern', 'umbrella', 'hourglass', 'cheese'];

const at = (kind: TrapStep['item']['kind'], c: number, r: number, dir: 1 | -1 = 1): TrapStep =>
    ({ c, r, item: STILL.includes(kind) ? { kind } : { kind, dir } } as TrapStep);

const LESSONS: Lesson[] = [
    {
        name: 'Ящик-мостик', card: 'Крысы бегут сами', hint: 'Ящик в яме — это пол. Поставь его на мерцающее место',
        rows: (() => { const r = yard(); pit(r, [9], 7); return r; })(), kit: kit({ block: 1 }), fix: [at('block', 9, 7)],
    },
    {
        name: 'Ящик-стена', card: 'Стена разворачивает', hint: 'Упершись в ящик, крыса бежит назад — к клетке за норой',
        rows: backward(), kit: kit({ block: 1 }), fix: [at('block', 10, 6)],
    },
    {
        name: 'Пружина', card: 'Прыжок через яму', hint: 'Пружина бросает крысу на пять клеток вперёд',
        rows: (() => { const r = yard(); pit(r, [9, 10, 11], 7); return r; })(), kit: kit({ spring: 1 }), fix: [at('spring', 8, 6)],
    },
    {
        name: 'Лестница', card: 'Вверх по ступенькам', hint: 'Лестницы ставятся друг на друга. Наверху крыса сходит вбок',
        rows: stepUp(), kit: kit({ ladder: 3 }), fix: [at('ladder', 11, 6), at('ladder', 11, 5), at('ladder', 11, 4)],
    },
    {
        name: 'Горка', card: 'Ступенька вверх', hint: 'Горка поднимает крысу на одну клетку — через уступ',
        rows: ledge(), kit: kit({ ramp: 1 }), fix: [at('ramp', 9, 6)],
    },
    {
        name: 'Вентилятор', card: 'Низкий потолок', hint: 'Под низким потолком пружина не прыгнет. Вентилятор толкает прямо',
        rows: lowRoof(), kit: kit({ fan: 1 }), fix: [at('fan', 8, 6)],
    },
    {
        name: 'Ворота', card: 'Поворот назад', hint: 'Ворота задают направление. Щёлкни по ним, чтобы развернуть',
        rows: backward(), kit: kit({ gate: 1 }), fix: [at('gate', 9, 6, -1)],
    },
    {
        name: 'Мягкая посадка', card: 'Сено смягчит удар', hint: 'С четырёх клеток падать нельзя. Сено смягчит удар',
        rows: highBurrow(), kit: kit({ hay: 1 }), fix: [at('hay', 5, 8)], traps: { cliff: { deadly: 4 } },
    },
    {
        name: 'Доска', card: 'Пол на одну клетку', hint: 'Доска — пол прямо там, где лежит. По ней можно пройти над ямой',
        rows: (() => { const r = yard(); pit(r, [10], 7); return r; })(), kit: kit({ plank: 1 }), fix: [at('plank', 10, 6)],
    },
    {
        name: 'Катапульта', card: 'Самая широкая яма', hint: 'Пружине не допрыгнуть. Катапульта бросает на восемь клеток',
        rows: widePit(), kit: kit({ catapult: 1 }), fix: [at('catapult', 6, 6)],
    },
    {
        name: 'Фонарь', card: 'Темно, хоть глаз выколи', hint: 'Фонарь освещает дорогу. В темноте прячется яма',
        rows: (() => { const r = yard(); pit(r, [11], 7); return r; })(), kit: kit({ lantern: 1, block: 1 }),
        fix: [at('lantern', 8, 6), at('block', 11, 7)], traps: { dark: true },
    },
    {
        name: 'Зонтик', card: 'Плавный спуск', hint: 'Крыса берёт зонтик на бегу и плавно спускается с любой высоты',
        rows: highBurrow(), kit: kit({ umbrella: 1 }), fix: [at('umbrella', 3, 2)], traps: { cliff: { deadly: 4 } },
    },
    {
        name: 'Песочные часы', card: 'Не спеши', hint: 'Часы держат крысу секунду. Пусть плита сначала ляжет мостом',
        rows: slowBridge(), kit: kit({ hourglass: 1 }), fix: [at('hourglass', 3, 6)],
    },
    {
        name: 'Сыр-приманка', card: 'Крыса идёт на запах', hint: 'Сыр учуют за четыре клетки, если между ними нет стены',
        rows: backward(), kit: kit({ cheese: 1 }), fix: [at('cheese', 4, 6)],
    },
];

export function tutorialLevels(): LevelDef[] {
    return LESSONS.map((lesson, index) => ({
        id: (TUTORIAL_ZONE - 1) * 20 + index + 1,
        zone: TUTORIAL_ZONE,
        no: index + 1,
        name: lesson.name,
        card: lesson.card,
        hint: lesson.hint,
        win: 'Получилось! Дальше — новая деталь',
        quota: 3,
        kit: lesson.kit,
        spawnEvery: 880,
        guide: [],
        rows: lesson.rows,
        traps: withFall(lesson.traps),
        tutorial: true,
    }));
}

/** The build each lesson teaches, by level id. */
export function tutorialSolution(levelId: number): TrapStep[] | null {
    const index = levelId - (TUTORIAL_ZONE - 1) * 20 - 1;
    return index >= 0 && index < LESSONS.length ? LESSONS[index].fix : null;
}
