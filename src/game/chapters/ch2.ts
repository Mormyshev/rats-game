/**
 * Chapter 2, «Подвохи двора»: the yard's fifteen traps, one new trap a level, each inside a
 * puzzle of two to four pieces; later levels bring an earlier trap back alongside the new one.
 * Every level is proved: the fix wins, the baits lose, no pieces loses, and the brute force
 * (scripts/chapter-report.mts) finds no win with fewer pieces than the fix (checked up to two).
 *
 * no. name              idea                                                         traps       fix  1 pc  2 pc
 *  1  Хрупкий пол       two cracks, one plank: a ramp on the second crack never lets  C            2    0     1
 *                       a rat stand on it
 *  2  Пыльная стена     the jump lands at an invisible wall; ramp up onto it          I            2    0     9
 *  3  Тугой засов       the bars open late, the first rat runs back: bridge the pit   P B          2    0     5
 *                       both ways
 *  4  Пыльный мост      a hidden bridge mid-chasm: blow the rats onto it, jump from   N            2    0     7
 *                       there (the near edge jumps into spikes)
 *  5  Ржавая клетка     the near cage is a trapdoor, the real one is below it: catch  T Q          2    0     5
 *                       the fall and turn them in
 *  6  Шаткий свод       prop the loose brick with something the rats walk through    L            2    0     2
 *  7  Хитрое сено       box the mousetrap and hop the box; hay props the brick above  M L          3    0     0
 *  8  Карусель          the second rat is turned back over the pit: a box hung in     V            3    0     0
 *                       the air under the jump
 *  9  Костяшка          the domino's rat bounces back: a ramp sends it on; the cage   % T Q        3    0     0
 *                       below is a fake
 * 10  Тяжёлая пружина   the spring itself is the weight on the pan                   & =  C       3    0     0
 * 11  Сырная полка      the rats smell the cheese mid-jump: wall off the shelf        bait  I      3    0     0
 * 12  Дань вороне       a box springs the mousetrap at «Пуск»; feed the box to the    crow  M  C   3    0     0
 *                       crow so it clears the way
 * 13  Ровно две         two jumps in the rusty spring, and the turnstile sends just   rusty  V  M  3    0     0
 *                       two rats its way: build the other way down
 * 14  Нежданный гость   the plate is behind the cage: the hidden burrow's rat opens   !  P B  C  M 3    0     0
 *                       the bars, if it gets over the spikes
 * 15  Сеновал           one hay, two deadly drops: split one in mid-air; the gate     cliff L  C   4    0     0
 *                       over the shaft props the brick and turns the rats
 */
import { kit } from '../board';
import { at, map, type Designed } from './designed';

export const CH2: Designed[] = [
    {
        // Two cracked tiles hold the first rat and break under the second, and there is one
        // plank. The second crack is at the foot of the step: a ramp on it never lets a rat stand.
        name: 'Хрупкий пол',
        card: 'Две трещины, одна доска',
        hint: 'Трещина держит только первую крысу. Но если на плитке не стоять, а сразу подпрыгнуть…',
        rows: map([
            '......................',
            '......................',
            '......................',
            '#H....................',
            '###...................',
            '.....##########....GG#',
            '................######',
            '##########C####C######',
            '##########.####.######',
            '##########.####.######',
            '##########.####.######',
            '##########X####X######',
        ]),
        kit: kit({ plank: 1, ramp: 1, block: 1, hay: 1 }),
        quota: 3,
        fix: [at('plank', 10, 6), at('ramp', 15, 6)],
        baits: [
            [at('ramp', 15, 6)],
            [at('plank', 10, 6), at('ramp', 14, 6)],
            [at('plank', 15, 6), at('ramp', 14, 6)],
        ],
    },
    {
        // Past the spikes the landing has an invisible wall: the rats bump it and run back
        // into the spikes. The way on is up onto it.
        name: 'Пыльная стена',
        card: 'Там, где пыль сползает вниз',
        hint: 'За ямой пыль сползает по невидимой стенке. Перепрыгнуть мало — на неё надо взойти',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '#gg.....I...........h#',
            '##########XXXX########',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, ramp: 1, block: 1, plank: 1 }),
        quota: 3,
        fix: [at('spring', 14, 6, -1), at('ramp', 9, 6, -1)],
        baits: [
            [at('spring', 14, 6, -1)],
            [at('spring', 14, 6, -1), at('block', 9, 6)],
            [at('spring', 15, 6, -1), at('ramp', 9, 6, -1)],
        ],
    },
    {
        // The plate opens the bars, but slowly: the first rat bumps them still shut and runs
        // back. The way over the pit has to work both ways.
        name: 'Тугой засов',
        card: 'Плита у самой решётки',
        hint: 'Решётка поднимается не сразу. Первая крыса успеет повернуть назад — пусть ей будет куда вернуться',
        rows: map([
            '......................',
            '......................',
            '......................',
            '.............#........',
            '#H...........#........',
            '###..........B........',
            '.............B.....GG#',
            '#####XX###P###########',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ plank: 2, fan: 1, block: 1 }),
        quota: 3,
        fix: [at('plank', 5, 6), at('plank', 6, 6)],
        baits: [
            [at('fan', 4, 6)],
            [at('plank', 5, 6), at('fan', 4, 6)],
        ],
    },
    {
        // The chasm is too wide for anything in the kit, but an invisible bridge stands in its
        // middle. Blow the rats onto it and jump on from there; a jump from the near edge meets spikes.
        name: 'Пыльный мост',
        card: 'Шесть клеток пустоты',
        hint: 'Пыль посреди пропасти лежит не на воздухе. А под шипы прыгать не стоит',
        rows: map([
            '......................',
            '......................',
            '......................',
            '.......#####..........',
            '........XXXX..........',
            '......................',
            '#H.................GG#',
            '########..NN..########',
            '########......########',
            '########......########',
            '########......########',
            '########XXXXXX########',
        ]),
        kit: kit({ fan: 1, spring: 1, plank: 2, block: 1 }),
        quota: 3,
        fix: [at('fan', 7, 6), at('spring', 11, 6)],
        baits: [
            [at('spring', 7, 6)],
            [at('fan', 7, 6), at('plank', 12, 6)],
            [at('plank', 8, 6), at('plank', 9, 6)],
        ],
    },
    {
        // The cage at the end of the floor is a rusty fake over a trapdoor. The real one is
        // below, in a pocket beside the shaft: the trapdoor is the way down, if the fall is caught.
        name: 'Ржавая клетка',
        card: 'Клетка совсем рядом',
        hint: 'Кривая ржавая клетка — ловушка. Но кто сказал, что в люк нельзя падать?',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '#H............QQ..####',
            '##############TT######',
            '##############..######',
            '########gg......######',
            '##############XX######',
            '######################',
        ]),
        kit: kit({ plank: 1, block: 1, spring: 1, ramp: 1 }),
        quota: 3,
        fix: [at('plank', 14, 9), at('block', 15, 9)],
        baits: [
            [at('spring', 12, 6)],
            [at('plank', 14, 9)],
            [at('block', 14, 9), at('plank', 15, 9)],
        ],
    },
    {
        // A jump up into the low tunnel, where a loose brick in the roof drops behind the first
        // rat and walls the rest in. Propped from below it stays up, but a box under it would
        // wall them in just the same.
        name: 'Шаткий свод',
        card: 'Потолок тут на честном слове',
        hint: 'Шаткий кирпич упадёт за первой крысой. Подоприте его тем, по чему можно пройти',
        rows: map([
            '......................',
            '......................',
            '......................',
            '..........#####L######',
            '...................GG#',
            '.........#############',
            '#H.......#############',
            '########X#############',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, plank: 1, block: 1, ramp: 1 }),
        quota: 3,
        fix: [at('spring', 7, 6), at('plank', 15, 4)],
        baits: [
            [at('spring', 7, 6)],
            [at('spring', 7, 6), at('block', 15, 4)],
            [at('spring', 7, 6), at('ramp', 15, 4)],
        ],
    },
    {
        // Out along the upper passage under a loose brick, down to the floor below and back
        // along the low passage, where the hay hides a mousetrap. A box on it springs it, and
        // then the box is in the way.
        name: 'Хитрое сено',
        card: 'Сено внизу подозрительно блестит',
        hint: 'В сене мышеловка: ящик её захлопнет, но через ящик ещё надо перебраться. А шаткий кирпич наверху подоприте мягким',
        rows: map([
            '......................',
            '......................',
            '########L######.......',
            '#H....................',
            '###############.......',
            '###############.......',
            '......................',
            '#gg......M...........#',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ hay: 1, plank: 1, ramp: 1, block: 1 }),
        quota: 3,
        fall: 5,
        fix: [at('hay', 8, 3), at('block', 9, 7), at('ramp', 10, 7, -1)],
        baits: [
            [at('hay', 8, 3), at('ramp', 10, 7, -1)],
            [at('block', 9, 7), at('ramp', 10, 7, -1)],
            [at('hay', 8, 3), at('plank', 9, 7), at('ramp', 10, 7, -1)],
        ],
    },
    {
        // The jump lands right on the turnstile, and it sends the second rat back over the pit.
        // A box hung in the air under the jump turns her round; a ramp there hits the low roof.
        name: 'Карусель',
        card: 'Каждая вторая — назад',
        hint: 'Вторую крысу вертушка развернёт прямо к яме. Остановите её — хоть в воздухе',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '...........######..GG#',
            '#H.........V......####',
            '#######XXXX###########',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, block: 1, ramp: 1, plank: 1, hay: 1 }),
        quota: 3,
        fix: [at('spring', 6, 6), at('block', 10, 6), at('ramp', 17, 6)],
        baits: [
            [at('spring', 6, 6), at('ramp', 17, 6)],
            [at('spring', 6, 6), at('ramp', 10, 6), at('block', 17, 6)],
            [at('spring', 6, 6), at('plank', 10, 6), at('ramp', 17, 6)],
        ],
    },
    {
        // The slab falls into a bridge when a rat bumps it, and that rat bounces back toward the
        // spikes the fan blew it over: a ramp facing on sends it back. Below, the cage at the
        // end of the floor is a fake; the real one is back the other way.
        name: 'Костяшка',
        card: 'Плита ляжет мостом',
        hint: 'Плита ляжет мостом, но крыса, что её толкнёт, отскочит к шипам. И присмотритесь к клетке внизу',
        rows: map([
            '......................',
            '......................',
            '......................',
            '#........%............',
            '#H.......%............',
            '###XX#####..####......',
            '......................',
            '......................',
            '......................',
            '#.gg..............QQ.#',
            '##################TT##',
            '##################XX##',
        ]),
        kit: kit({ fan: 1, ramp: 1, block: 1, plank: 1 }),
        quota: 3,
        fall: 6,
        fix: [at('fan', 2, 4), at('ramp', 6, 4), at('block', 17, 9)],
        baits: [
            [at('fan', 2, 4), at('block', 17, 9)],
            [at('fan', 2, 4), at('ramp', 6, 4)],
            [at('fan', 2, 4), at('ramp', 6, 4), at('plank', 18, 9)],
        ],
    },
    {
        // The bridge up on the shelf stands while the pan is loaded, and every piece in the kit
        // is needed somewhere else. The pan sits right where the jump has to start.
        name: 'Тяжёлая пружина',
        card: 'На чашу положить нечего',
        hint: 'Чаше всё равно, какой на ней груз. Даже если он и так при деле',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '....................GG',
            '#H..........###===#C##',
            '####&XXX#######...#.##',
            '###############XXX#X##',
        ]),
        kit: kit({ spring: 1, ramp: 1, plank: 1, block: 1 }),
        traps: { scales: { pan: [4, 10] } },
        quota: 3,
        fix: [at('spring', 4, 9), at('ramp', 11, 9), at('plank', 19, 8)],
        baits: [
            [at('spring', 3, 9), at('ramp', 11, 9), at('plank', 19, 8)],
            [at('spring', 4, 9), at('ramp', 11, 9)],
            [at('block', 4, 9), at('spring', 3, 9), at('ramp', 11, 9)],
        ],
    },
    {
        // The cheese on the shelf is level with the top of the jump: a rat smells it in the
        // air and lands facing back toward the spikes. Further on, an invisible wall.
        name: 'Сырная полка',
        card: 'Сыр видно с высоты прыжка',
        hint: 'Крыса учует сыр прямо в прыжке и развернётся. Загородите полку — а дальше пыль сползает по стенке',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '....#.................',
            '#H............I....GG#',
            '######XXX#############',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, block: 1, ramp: 1, plank: 1 }),
        traps: { bait: [4, 6] },
        quota: 3,
        fix: [at('spring', 5, 8), at('block', 6, 6), at('ramp', 13, 8)],
        baits: [
            [at('spring', 5, 8), at('ramp', 13, 8)],
            [at('spring', 5, 8), at('plank', 6, 6), at('ramp', 13, 8)],
            [at('spring', 5, 8), at('block', 6, 6)],
        ],
    },
    {
        // A box on the mousetrap springs it the moment «Пуск» is pressed, and then it only
        // walls the way. The crow carries off the piece nearest its perch: let it take the box.
        name: 'Дань вороне',
        card: 'Ворона унесёт ближнее',
        hint: 'Ворона утащит то, что к ней ближе. Пусть берёт то, что уже сделало своё дело',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '............#.........',
            '......................',
            '......................',
            '#H..........M......GG#',
            '####XX##########C#####',
            '################.#####',
            '################X#####',
        ]),
        kit: kit({ fan: 1, block: 1, plank: 1, ramp: 1 }),
        traps: { crow: [12, 4] },
        quota: 3,
        fix: [at('fan', 3, 8), at('block', 12, 8), at('plank', 16, 8)],
        baits: [
            [at('fan', 3, 8), at('block', 12, 8), at('plank', 12, 4), at('ramp', 16, 8)],
            [at('fan', 3, 8), at('block', 12, 8), at('ramp', 11, 8)],
            [at('fan', 3, 8), at('plank', 16, 8)],
        ],
    },
    {
        // The rusty spring has two jumps in it and there are three rats, but the turnstile
        // sends the second one back the other way, down the far shaft. Leave it be and build
        // both ways down to the cage.
        name: 'Ровно две',
        card: 'Ржавая пружина выдержит двоих',
        hint: 'Прыжков два, а крыс три. Посчитайте, сколько из них вообще дойдёт до пружины',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '#...H..V.............#',
            '#.#########XXXX#####.#',
            '#.##################.#',
            '#....................#',
            '#...M......GG........#',
            '################X#####',
        ]),
        kit: kit({ block: 1, ramp: 1, plank: 1, hay: 1 }),
        traps: { rusty: { c: 10, r: 6, uses: 2 } },
        quota: 3,
        fall: 5,
        fix: [at('block', 4, 10), at('ramp', 3, 10), at('plank', 16, 10)],
        baits: [
            [at('ramp', 7, 6), at('plank', 16, 10)],
            [at('block', 4, 10), at('plank', 16, 10)],
            [at('ramp', 3, 10), at('plank', 16, 10), at('hay', 4, 10)],
        ],
    },
    {
        // The plate that opens the bars lies past the cage, where none of ours can get. A rat
        // from a hidden burrow behind it will come the other way and step on it, if it can get
        // over the spikes. Meanwhile ours wait, running back and forth over a cracked tile.
        name: 'Нежданный гость',
        card: 'Решётка заперта с той стороны',
        hint: 'До плиты за клеткой вашим не дойти. А вот из щели у стены кто-то выйдет навстречу',
        rows: map([
            '......................',
            '......................',
            '......................',
            '#H...........#........',
            '###..........#........',
            '.............B........',
            '.M...........B.GG...!#',
            '########C#########PX##',
            '########.#############',
            '########.#############',
            '########.#############',
            '########X#############',
        ]),
        kit: kit({ plank: 2, block: 1, hay: 1 }),
        traps: { sneakAfter: 9 },
        quota: 3,
        fix: [at('plank', 8, 6), at('block', 2, 6), at('plank', 19, 6)],
        baits: [
            [at('plank', 8, 6), at('block', 2, 6)],
            [at('plank', 8, 6), at('plank', 19, 6), at('hay', 1, 6)],
            [at('block', 2, 6), at('plank', 19, 6)],
        ],
    },
    {
        // Finale. Two falls too high to survive and one bale of hay. The narrow shaft needs the
        // hay; the first drop can be broken in two in mid-air. Over the shaft's mouth hangs a
        // loose brick that would bury the hay: what props it must let the rats fall, and turn
        // them toward the cage. Along the bottom, a cracked tile.
        name: 'Сеновал',
        card: 'Сена хватит на один прыжок',
        hint: 'Сено одно, а обрывов два: первый можно разбить на два шага. Кирпич над колодцем подопрёт то, что не мешает падать',
        rows: map([
            '......................',
            '#H....................',
            '#####.................',
            '......................',
            '........######L##.....',
            '.................#....',
            '##############.#######',
            '##############.#######',
            '##############.#######',
            '##############.#######',
            '#.gg.................#',
            '#########C#######X####',
        ]),
        kit: kit({ gate: 1, hay: 1, plank: 1, block: 1, spring: 1 }),
        traps: { cliff: { deadly: 4 } },
        quota: 4,
        fix: [at('block', 5, 3), at('gate', 14, 5, -1), at('hay', 14, 10), at('plank', 9, 10)],
        baits: [
            [at('block', 5, 3), at('gate', 14, 10, -1), at('plank', 9, 10)],
            [at('hay', 5, 5), at('gate', 14, 5, -1), at('plank', 9, 10)],
            [at('block', 5, 3), at('plank', 14, 5), at('hay', 14, 10), at('gate', 15, 10, -1)],
        ],
    },
];
