/**
 * Chapter 1, «Двор»: the pieces start working together. Each level has one idea, the later
 * ones two or three; the finale asks for all of it, with a fall high enough to kill.
 *
 * Proved for every level: the fix wins, the baits lose, no pieces loses, and no build with
 * fewer pieces than the fix wins. The 1- and 2-piece searches went over every open cell of the
 * board, not only the cells near a floor. «2 pc» for a two-piece level counts the fix itself and
 * its twins (the same idea one cell over or facing the other way).
 *
 * | no. | name           | the idea                                                        | fix | 1 pc | 2 pc |
 * |-----|----------------|-----------------------------------------------------------------|-----|------|------|
 * |  1  | Ступенька      | the spring hits the ledge face; a box under the cut-off arc     |  2  |  0   |  1   |
 * |  2  | Низкий свод    | no jumping under the low roof: a fan, and a plank to finish     |  2  |  0   |  2   |
 * |  3  | Две плиты      | one wall must not fall, the other must fall to floor level      |  2  |  0   |  2   |
 * |  4  | Пилорама       | from the floor the catapult ends on the last saw: lift it first |  2  |  0   |  1   |
 * |  5  | Решето         | a spring from the floor always lands in a hole; jump from one   |  2  |  0   |  2   |
 * |  6  | Беглый пол     | the floor runs away: plank the hole, then jump the gap          |  2  |  0   |  2   |
 * |  7  | Кусака         | no turning round on a biting brick: turn them, spring back      |  2  |  0   |  2   |
 * |  8  | Перехват       | a plank catches them facing the brick; a ladder steps away      |  2  |  0   |  2   |
 * |  9  | Обратный ход   | turn them at the burrow, climb the step on ladders              |  3  |  0   |  0   |
 * | 10  | Глухая пружина | a spring that cannot jump is a wall; the other one jumps        |  2  |  0   |  2   |
 * | 11  | Окно           | spikes past the window: fly out of the well, then a fan         |  2  |  0   |  1   |
 * | 12  | Подпорка       | fan upstairs; hold the wall out of the catapult's flight        |  3  |  0   |  0   |
 * | 13  | Островок       | stop the wall level with the floor, land on it, spring on       |  3  |  0   |  0   |
 * | 14  | Серпантин      | ladder catch, a dud spring to turn, a fan over the pit          |  3  |  0   |  0   |
 * | 15  | Большой двор   | plank, hay for the long fall, fan, catapult over the guard      |  4  |  0   |  0   |
 */
import { kit } from '../board';
import { at, map, type Designed } from './designed';

export const CH1: Designed[] = [
    {
        // The spring flies at the ledge and its arc stops against the face, over the spikes.
        // A box where the arc stops is a step onto the ledge.
        name: 'Ступенька',
        card: 'Шипы у самого уступа',
        hint: 'Прыжок обрывается о край уступа. Где обрывается — там и нужна опора',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '...........#######GG.#',
            '#H......XXX###########',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, block: 2, gate: 1 }),
        quota: 3,
        fix: [at('spring', 7, 8), at('block', 10, 7)],
        baits: [[at('spring', 7, 8)], [at('spring', 6, 8), at('block', 10, 7)], [at('spring', 7, 8), at('gate', 10, 6)]],
    },
    {
        // Under the low roof a spring cannot jump; a fan pushes three cells, one short of the
        // spikes' far side, so a plank takes the last step.
        name: 'Низкий свод',
        card: 'Потолок над самой головой',
        hint: 'Тут не подпрыгнешь — зато можно сдуть. Только одного дуновения на всю яму мало',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '#H....................',
            '#####.................',
            '#.....################',
            '#.................GG.#',
            '#######XXXX###########',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, fan: 1, plank: 1, block: 1 }),
        quota: 3,
        fix: [at('fan', 7, 8), at('plank', 10, 8)],
        baits: [[at('fan', 6, 8), at('plank', 9, 8)], [at('spring', 6, 8), at('plank', 7, 8)], [at('fan', 7, 8)]],
    },
    {
        // The door wall must stay up: a box under it. The bridge wall must come down, but only
        // to floor level: a box one cell under the floor, deep in the pit.
        name: 'Две плиты',
        card: 'Одна должна упасть, другая — нет',
        hint: 'Ящик держит плиту. Вопрос только — на какой высоте',
        rows: map([
            '......##########WW####',
            '......##########ww####',
            '......##########ww####',
            '#H....##W#######ww####',
            '#####.##W#######ww####',
            '......##W#######ww####',
            '......##w#######ww####',
            '#.......w.......ww.GG#',
            '################ww####',
            '################ww####',
            '################ww####',
            '################XX####',
        ]),
        kit: kit({ block: 2, plank: 1, gate: 1 }),
        quota: 3,
        fall: 5,
        fix: [at('block', 8, 6), at('block', 16, 9)],
        baits: [[at('block', 8, 6), at('block', 16, 8)], [at('block', 8, 6), at('block', 16, 10)], [at('block', 8, 6), at('plank', 16, 7)]],
    },
    {
        // From the floor the catapult's eight cells end on the last saw. A ramp lifts the rat
        // into a catapult hanging over the first saw, and the throw lands on the shelf.
        name: 'Пилорама',
        card: 'Восемь пил в ряд',
        hint: 'С пола бросок кончается ровно на последней пиле. Бросайте не с пола',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '...................GG#',
            '#H.....ZZZZZZZZ#######',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ catapult: 1, ramp: 1, spring: 1, block: 1 }),
        quota: 3,
        fix: [at('ramp', 6, 8), at('catapult', 7, 7)],
        baits: [[at('catapult', 6, 8)], [at('ramp', 5, 8), at('catapult', 6, 7)], [at('ramp', 6, 8), at('spring', 7, 7)]],
    },
    {
        // Holes every other cell: a spring jumps five, so from a tooth it lands in a hole.
        // It has to take off from over a hole, and one plank covers the hole before it.
        name: 'Решето',
        card: 'Пол в дырах',
        hint: 'Пружина всегда приземляется в дырку. Почти всегда',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '#H.................GG#',
            '#######X#X#X#X########',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, plank: 1, block: 1 }),
        quota: 3,
        fix: [at('plank', 7, 8), at('spring', 9, 8)],
        baits: [[at('spring', 6, 8), at('plank', 11, 8)], [at('plank', 7, 8), at('spring', 8, 8)], [at('spring', 6, 8)]],
    },
    {
        // The brick in the floor runs off ahead of the rats and leaves a shaft behind it. A
        // plank over the hole, a spring over the gap.
        name: 'Беглый пол',
        card: 'Пол убегает из-под лап',
        hint: 'Пугливый кирпич удирает, а дыра остаётся. Дальше — обычный прыжок',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '#H.................GG#',
            '########F####XXXX#####',
            '########X#############',
            '######################',
        ]),
        kit: kit({ plank: 2, spring: 1, block: 1 }),
        quota: 3,
        fix: [at('plank', 8, 8), at('spring', 12, 8)],
        baits: [[at('spring', 12, 8)], [at('plank', 8, 8), at('spring', 11, 8)], [at('plank', 8, 8), at('plank', 13, 8)]],
    },
    {
        // The brick at the end bites: a rat cannot turn round on it as on a wall. Turn them
        // first, then throw them back up onto the ledge.
        name: 'Кусака',
        card: 'Не всякая стена отпускает',
        hint: 'Об этот кирпич не развернёшься. Развернуть придётся вам, а наверх — прыжком',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '.GG...................',
            '####..................',
            '####.X........H.<.....',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, block: 1, gate: 1 }),
        quota: 3,
        fix: [at('block', 15, 8), at('spring', 6, 8, -1)],
        baits: [[at('block', 15, 8), at('spring', 7, 8, -1)], [at('spring', 15, 8, -1)], [at('block', 15, 8)]],
    },
    {
        // A plank would catch the falling rats facing the brick, and the brick bites. A ladder
        // steps them off to the free side by itself.
        name: 'Перехват',
        card: 'Поймать на лету',
        hint: 'Доска ловит — и ставит носом к кусаке. А кто сам выбирает, куда сойти?',
        rows: map([
            '......................',
            '......................',
            '......................',
            '#H...........#########',
            '############.#########',
            '#GG...######.#########',
            '###...######.#########',
            '##>..........<########',
            '############X#########',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ ladder: 2, plank: 1, gate: 1, spring: 1 }),
        quota: 3,
        fall: 5,
        fix: [at('ladder', 12, 7), at('spring', 5, 7, -1)],
        baits: [[at('plank', 12, 7), at('spring', 5, 7, -1)], [at('ladder', 12, 7), at('spring', 6, 7, -1)], [at('ladder', 12, 7)]],
    },
    {
        // The brick beside the burrow bites, so the rats must be turned at once, and the way
        // home is a step up that only a ladder climbs.
        name: 'Обратный ход',
        card: 'Кусака у самой норы',
        hint: 'Разворачивать надо прямо у норы. А на ступеньку не запрыгнуть — только залезть',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '#GG...................',
            '######........H.<XXXX#',
            '######################',
            '######################',
        ]),
        kit: kit({ ladder: 3, gate: 1, plank: 1 }),
        quota: 3,
        fix: [at('gate', 15, 9, -1), at('ladder', 6, 9), at('ladder', 6, 8)],
        baits: [[at('gate', 15, 9, -1), at('ladder', 6, 9)], [at('gate', 15, 9, -1), at('ladder', 7, 9), at('ladder', 7, 8)], [at('ladder', 15, 9), at('ladder', 15, 8)]],
    },
    {
        // No block, no gate: under the low roof a spring cannot jump, and a spring that cannot
        // jump turns the rat round like a wall. At the mouth of the tunnel the second one jumps.
        name: 'Глухая пружина',
        card: 'Пружины и низкий потолок',
        hint: 'Пружина, которой некуда прыгнуть, тоже на что-то годится',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '........##############',
            '#GG.XXXX........H.X..#',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 2, plank: 2 }),
        quota: 3,
        fix: [at('spring', 17, 8), at('spring', 8, 8, -1)],
        baits: [[at('spring', 17, 8), at('spring', 7, 8, -1)], [at('plank', 17, 8), at('spring', 8, 8, -1)], [at('spring', 17, 8), at('spring', 9, 8, -1)]],
    },
    {
        // The rats drop down a well. Its one window opens onto spikes, so they must fly out of
        // it, and the fan under the low roof takes them on over the spike pit.
        name: 'Окно',
        card: 'Из колодца — через окно',
        hint: 'За окном шипы: вылезти нельзя, только вылететь',
        rows: map([
            '................#.....',
            '................#.....',
            '#H..............#.....',
            '###############.#.....',
            '....#####.....#.#.....',
            '....#####.....#.#.....',
            '....#####.....#.#.....',
            '....#####.......#.....',
            '#GG..........X#.#.....',
            '#####XXX#######.#.....',
            '###############.#.....',
            '###############X######',
        ]),
        kit: kit({ spring: 2, fan: 1, plank: 1, ladder: 1 }),
        quota: 3,
        fall: 7,
        fix: [at('spring', 15, 8, -1), at('fan', 7, 8, -1)],
        baits: [[at('ladder', 15, 7), at('fan', 7, 8, -1)], [at('spring', 15, 8, -1), at('fan', 8, 8, -1)], [at('spring', 15, 8, -1), at('spring', 10, 8, -1)]],
    },
    {
        // Upstairs a fan under the low roof; downstairs the catapult throws them back over the
        // saws, and the wall hanging over the saws drops right into the flight. Hold it up —
        // but not with a box in the flight itself.
        name: 'Подпорка',
        card: 'Плита над пилами',
        hint: 'Плита рухнет прямо в полёт. Подоприте её — только не на пути броска',
        rows: map([
            '......................',
            '......................',
            '.....#######..........',
            '#H....................',
            '#######XXX##########..',
            '......W...............',
            '......W...............',
            '......w...............',
            '......w...............',
            '#GG...ZZZZZZZ........#',
            '######################',
            '######################',
        ]),
        kit: kit({ fan: 1, catapult: 1, block: 1, spring: 1, plank: 1 }),
        quota: 3,
        fall: 7,
        fix: [at('fan', 7, 3), at('block', 6, 7), at('catapult', 13, 9, -1)],
        baits: [[at('fan', 7, 3), at('block', 6, 8), at('catapult', 13, 9, -1)], [at('fan', 7, 3), at('catapult', 13, 9, -1)], [at('fan', 6, 3), at('block', 6, 7), at('catapult', 13, 9, -1)]],
    },
    {
        // The wall over the pit must stop level with the floor: an island in the saws. The
        // catapult lands them on it, and from its top a spring drops them into the cage.
        name: 'Островок',
        card: 'Посреди пил есть где встать',
        hint: 'Плите нужно встать вровень с полом. Дальше — с неё',
        rows: map([
            '......................',
            '......................',
            '......................',
            '#H....................',
            '####################..',
            '.........WW...........',
            '.........ww...........',
            '.........ww...........',
            '......#..ww...........',
            '####XGGZZwwZZZZZZ....#',
            '#########ww###########',
            '#########XX###########',
        ]),
        kit: kit({ catapult: 1, spring: 1, block: 1, plank: 1, fan: 1 }),
        quota: 3,
        fall: 7,
        fix: [at('block', 9, 10), at('catapult', 17, 9, -1), at('spring', 10, 8, -1)],
        baits: [[at('catapult', 17, 9, -1), at('spring', 9, 9, -1)], [at('block', 9, 10), at('catapult', 17, 9, -1), at('spring', 9, 8, -1)], [at('block', 9, 9), at('catapult', 17, 9, -1), at('spring', 10, 7, -1)]],
    },
    {
        // Three floors. A ladder catches them in the shaft beside the biting brick; at the
        // bottom another brick, and in the low tunnel only a spring that cannot jump turns
        // them; a fan carries them over the spikes.
        name: 'Серпантин',
        card: 'Три этажа, два кусаки',
        hint: 'Внизу у стены кусака, а развернуть вроде нечем. Вроде',
        rows: map([
            '......................',
            '......................',
            '#H...............#####',
            '################.#####',
            '################.#####',
            '################.#####',
            '#................<####',
            '##.#############X#####',
            '##.###################',
            '##.###################',
            '#>.................GG#',
            '##########XXX#########',
        ]),
        kit: kit({ ladder: 1, spring: 2, fan: 1, plank: 1 }),
        quota: 3,
        fall: 5,
        fix: [at('ladder', 16, 6), at('spring', 2, 10), at('fan', 10, 10)],
        baits: [[at('plank', 16, 6), at('spring', 2, 10), at('fan', 10, 10)], [at('ladder', 16, 6), at('fan', 2, 10), at('spring', 10, 10)], [at('ladder', 16, 6), at('spring', 2, 10), at('fan', 9, 10)]],
    },
    {
        // The finale. The floor of the top tunnel runs away; the shaft at the end is a fall
        // that kills unless it lands on hay; under the low roof a fan crosses the spikes; and
        // the cage is guarded by a biting brick behind the saws, so one exact throw drops
        // them in from above.
        name: 'Большой двор',
        card: 'Всё, чему научились',
        hint: 'Пол убегает, падать высоко, а клетку сторожит кусака. По порядку — и без спешки',
        rows: map([
            '####################..',
            '#H...................#',
            '######F#############.#',
            '######X#############.#',
            '...................#.#',
            '...................#.#',
            '...................#.#',
            '...................#.#',
            '...................#.#',
            '.............######..#',
            '#GG>ZZZZZZ...........#',
            '###############XXX####',
        ]),
        kit: kit({ plank: 1, hay: 1, fan: 1, catapult: 1, spring: 1, block: 1 }),
        traps: { cliff: { deadly: 4 } },
        quota: 4,
        fix: [at('plank', 6, 1), at('hay', 20, 10), at('fan', 17, 10, -1), at('catapult', 10, 10, -1)],
        baits: [[at('plank', 6, 1), at('fan', 17, 10, -1), at('catapult', 10, 10, -1)], [at('plank', 6, 1), at('hay', 20, 10), at('fan', 18, 10, -1), at('catapult', 10, 10, -1)], [at('plank', 6, 1), at('hay', 20, 10), at('fan', 17, 10, -1), at('catapult', 11, 10, -1)]],
    },
];
