/**
 * Chapter 5, «Испытания»: two or three traps from the chapters before get in each other's way.
 * Every level is proved: the fix wins, the baits lose, and no build of one or two pieces wins.
 *
 *  no. name            traps                                    fix  wins: 1 piece / 2 pieces
 *   1  Сенокос         high fall, mousetrap, false floor         3   0 / 0
 *   2  Воронье гнездо  rusty spring, magnet, crow                3   0 / 0
 *   3  Весы и ворона   scales, crow, false floor                 3   0 / 0
 *   4  Тихий час       noise, mousetrap                          4   0 / 0
 *   5  Отражение       cloner, turnstile, mirror, magnet         3   0 / 0
 *   6  Кошачьи часы    cat, cage clock, false floor              3   0 / 0
 *   7  Обратный билет  hidden burrow, false floor                3   0 / 0
 *   8  Мокрое дело     cloner, water                             3   0 / 0
 *   9  Подножка        domino, loose brick, false floor          3   0 / 0
 *  10  Масло и сено    oil, mousetrap, loose brick               3   0 / 0
 *  11  Липкая лента    belt, cobweb                              4   0 / 0
 *  12  Без оглядки     belt, turnstile, hidden burrow (finale)   4   0 / 0
 */
import { kit } from '../board';
import { at, map, type Designed } from './designed';

export const CH5: Designed[] = [
    {
        // The burrow is up high: a fall that long kills. The hay at the bottom is a mousetrap,
        // and the floor further on holds one rat only.
        name: 'Сенокос',
        card: 'Сено уже постелено?',
        hint: 'В сене блестит мышеловка. Ящик её захлопнет — а мягко упасть всё равно надо',
        rows: map([
            '......................',
            '#H....................',
            '#####.................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '#....M............GG##',
            '##########C###########',
            '##########.###########',
            '##########X###########',
        ]),
        kit: kit({ block: 1, hay: 2, plank: 1 }),
        traps: { cliff: { deadly: 4 } },
        quota: 3,
        fix: [at('block', 5, 8), at('hay', 5, 7), at('plank', 10, 8)],
        baits: [
            [at('hay', 5, 8), at('plank', 10, 8)],
            [at('block', 5, 8), at('plank', 10, 8)],
            [at('block', 5, 8), at('hay', 5, 7)],
        ],
    },
    {
        // The rusty spring has two jumps in it for three rats. A magnet drags iron pieces toward
        // it, and the crow carries off whatever lies nearest its perch.
        name: 'Воронье гнездо',
        card: 'Магнит, ворона и ржавая пружина',
        hint: 'Свою пружину надо подпереть, а вороне — подсунуть то, что не жалко',
        rows: map([
            '......................',
            '......................',
            '......................',
            '....###...............',
            '......................',
            '......................',
            '#H..................GG',
            '#########XXX##########',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, hay: 1, block: 1, fan: 1 }),
        traps: { rusty: { c: 8, r: 6, uses: 2 }, magnet: [2, 1], crow: [5, 2] },
        quota: 3,
        fix: [at('spring', 7, 6), at('hay', 6, 6), at('block', 4, 2)],
        baits: [
            [at('spring', 7, 6)],
            [at('spring', 7, 6), at('hay', 6, 6)],
            [at('spring', 7, 6), at('hay', 6, 6), at('fan', 6, 2)],
        ],
    },
    {
        // The bridge stands while the pan is loaded — and the crow wants whatever is nearest.
        // Past the bridge the floor holds one rat.
        name: 'Весы и ворона',
        card: 'Груз на чаше — мост поднят',
        hint: 'Под низким сводом пружина не прыгнет. Груз на чаше держит мост — пока ворона его не унесла',
        rows: map([
            '......................',
            '......................',
            '......................',
            '..###.................',
            '......&...............',
            '.........#####........',
            '#H..................GG',
            '##########===#C#######',
            '##########...#.#######',
            '##########...#.#######',
            '##########...#.#######',
            '##########XXX#X#######',
        ]),
        kit: kit({ block: 1, plank: 1, hay: 1, spring: 1 }),
        traps: { scales: { pan: [6, 4] }, crow: [3, 2] },
        quota: 3,
        fix: [at('block', 6, 3), at('hay', 4, 2), at('plank', 14, 6)],
        baits: [
            [at('block', 6, 3), at('plank', 14, 6)],
            [at('spring', 8, 6), at('plank', 14, 6)],
            [at('block', 6, 3), at('hay', 4, 2)],
        ],
    },
    {
        // Springs are loud: the third bang brings the cracked ceiling down. The quiet way up
        // starts at the foot of the wall, where the hay hides a mousetrap.
        name: 'Тихий час',
        card: 'Потолок не любит шума',
        hint: 'Лестницы тихие, но внизу у стены мышеловка. Ящик её захлопнет — дальше нужен шаг наверх',
        rows: map([
            '......................',
            '......................',
            '............######....',
            '......................',
            '..............**...GG#',
            '..........############',
            '#H.......M############',
            '######################',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ ramp: 1, block: 1, ladder: 2, spring: 1, hay: 1 }),
        traps: { noise: { limit: 3 } },
        quota: 3,
        fix: [at('ramp', 8, 6), at('block', 9, 6), at('ladder', 9, 5), at('ladder', 9, 4)],
        baits: [
            [at('spring', 7, 6)],
            [at('ladder', 9, 6), at('ladder', 9, 5)],
            [at('hay', 9, 6), at('ladder', 8, 6), at('ladder', 8, 5)],
        ],
    },
    {
        // Every rat through the cloner sends a copy back toward the pit, and the turnstile sends
        // every second one back too. Turning them round means a gate in the mirror, where it works
        // the other way — and the magnet drags iron toward the pit.
        name: 'Отражение',
        card: 'Копии бегут не туда',
        hint: 'В мерцании деталь работает наоборот. Магнит тянет железо — подоприте его',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '....#############.....',
            '#....H.....J..V....GG#',
            '##XX########C#########',
            '############.#########',
            '############.#########',
            '############.#########',
            '############X#########',
        ]),
        kit: kit({ gate: 1, plank: 1, hay: 1, spring: 1 }),
        traps: { mirror: { c0: 4, c1: 10, r0: 6, r1: 6 }, magnet: [3, 1] },
        quota: 3,
        fix: [at('gate', 8, 6, -1), at('hay', 7, 6), at('plank', 12, 6)],
        baits: [
            [at('gate', 8, 6, 1), at('hay', 7, 6), at('plank', 12, 6)],
            [at('gate', 8, 6, -1), at('plank', 12, 6)],
            [at('gate', 8, 6, -1), at('hay', 7, 6)],
        ],
    },
    {
        // The cage locks on the clock, so the rats must be thrown; the throw passes right in
        // front of the cat, who wakes every few seconds.
        name: 'Кошачьи часы',
        card: 'Быстрее, но тише',
        hint: 'Пешком не успеть, а в полёте кот увидит. Ящик перед мордой — и смотрите, куда приземлитесь',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '..............#####...',
            '......................',
            '#H..................GG',
            '###############C######',
            '###############.######',
            '###############.######',
            '###############.######',
            '###############X######',
        ]),
        kit: kit({ catapult: 1, block: 2, fan: 1, plank: 1 }),
        traps: { cat: { c: 14, r: 3 }, cageTimer: 5400 },
        quota: 3,
        fix: [at('catapult', 6, 6), at('block', 13, 3), at('plank', 15, 6)],
        baits: [
            [at('catapult', 6, 6), at('block', 13, 3)],
            [at('catapult', 5, 6), at('block', 13, 4), at('plank', 15, 6)],
            [at('catapult', 6, 6), at('plank', 15, 6)],
        ],
    },
    {
        // The rats spring over the pit onto a cracked tile. Once one is past the middle, a hidden
        // burrow lets out a rat running back toward the pit, and a spring does not jump backwards.
        // A box under the falling half of the arc: the jumpers fly over it, the newcomer bumps it.
        name: 'Обратный билет',
        card: 'У клетки кто-то скребётся',
        hint: 'Из щели выбежит крыса — назад, а пружина назад не прыгает. Поставь ей стенку там, где твои пролетают поверху',
        rows: map([
            '######################',
            '######################',
            '######################',
            '######################',
            '#........#############',
            '#.........############',
            '#.........############',
            '#H..............!..GG#',
            '######...#C###########',
            '######...#.###########',
            '######...#.###########',
            '######XXX#X###########',
        ]),
        kit: kit({ spring: 1, block: 1, plank: 1, ladder: 1, hay: 1 }),
        traps: { sneakAfter: 13 },
        quota: 3,
        fix: [at('spring', 5, 7), at('block', 9, 7), at('plank', 10, 7)],
        baits: [
            [at('spring', 5, 7), at('plank', 10, 7)],
            [at('spring', 5, 7), at('block', 9, 7)],
            [at('spring', 5, 7), at('block', 11, 7), at('plank', 10, 7)],
        ],
    },
    {
        // A spring clears the flooding basin, but every rat through the cloner sends a copy back
        // into the water, and a low ceiling refuses a spring or ramp there. A fan inside the cloner
        // throws originals and copies alike over the next pit, onto a plank.
        name: 'Мокрое дело',
        card: 'Вода прибывает, а копии бегут назад',
        hint: 'Каждая копия выбегает из машины обратно, к воде. Вентилятор прямо в машине отправит вперёд и её',
        rows: map([
            '######################',
            '######################',
            '######################',
            '######################',
            '######################',
            '#####......###########',
            '#####......###########',
            '#H.........J.......GG#',
            '######....##...#######',
            '######....##...#######',
            '############...#######',
            '############XXX#######',
        ]),
        kit: kit({ spring: 1, fan: 1, plank: 1, block: 1, hay: 1 }),
        traps: { water: { c0: 6, c1: 9, floor: 10, rim: 8 } },
        quota: 3,
        fix: [at('spring', 5, 7), at('fan', 11, 7), at('plank', 14, 7)],
        baits: [
            [at('spring', 5, 7), at('plank', 14, 7)],
            [at('spring', 5, 7), at('fan', 11, 7)],
            [at('spring', 5, 7), at('fan', 10, 7), at('plank', 14, 7)],
        ],
    },
    {
        // The first rat knocks the domino into a bridge and bounces back. Left alone, the loose
        // brick falls behind it and turns it round — and walls in everyone else under the low
        // ceiling. Held up, it turns no one, so the bouncer needs a wall of the player's own over
        // the spikes, and the cracked tile it bounced on needs a plank.
        name: 'Подножка',
        card: 'Плита ляжет мостом, кирпич — стеной',
        hint: 'Упавший кирпич вернёт первую к мосту, но запрёт остальных. Подопри его — а возвращать придётся самим',
        rows: map([
            '######################',
            '######################',
            '######################',
            '######################',
            '######################',
            '###.....##############',
            '###.H...##############',
            '#######.##############',
            '#.......#L############',
            '#............%.....GG#',
            '#......#####C#.#######',
            '#XXXXXX#####X#X#######',
        ]),
        kit: kit({ plank: 2, block: 1, ramp: 1, spring: 1 }),
        quota: 3,
        fix: [at('plank', 9, 9), at('block', 6, 9), at('plank', 12, 9)],
        baits: [
            [at('plank', 9, 9), at('plank', 12, 9)],
            [at('block', 6, 9), at('plank', 12, 9)],
            [at('plank', 9, 9), at('block', 6, 9), at('ramp', 12, 9)],
        ],
    },
    {
        // Oil carries a rat two cells, straight onto the mousetrap. The box that springs the
        // mousetrap also stops the slide, a ramp in the cell before it hops the rats over, and the
        // loose brick above their landing must be held up by something they can fall through.
        name: 'Масло и сено',
        card: 'Скользко, колко и сыплется',
        hint: 'Ящик на мышеловке заодно остановит скольжение. А кирпич подопри тем, сквозь что можно упасть',
        rows: map([
            '######################',
            '######################',
            '##########L###########',
            '########...###########',
            '#H.....K.M........GG##',
            '######################',
            '######################',
            '######################',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ block: 1, ramp: 1, plank: 1, hay: 1, ladder: 1 }),
        quota: 3,
        fix: [at('block', 9, 4), at('ramp', 8, 4), at('hay', 10, 3)],
        baits: [
            [at('ramp', 8, 4), at('hay', 10, 3)],
            [at('block', 9, 4), at('ramp', 8, 4), at('plank', 10, 3)],
            [at('block', 9, 4), at('ramp', 8, 4)],
        ],
    },
    {
        // The belt runs against the rats: on it they run on the spot. A fan's push ignores the
        // belt, but the cobweb in the middle catches a pushed rat and leaves it stranded. Planks to
        // the web, the fan inside it, a plank where the push ends: three planks are just enough.
        name: 'Липкая лента',
        card: 'Лента едет навстречу, а над ней паук',
        hint: 'Вентилятор несёт над лентой, но паутина ловит и летящих. Пусть толчок начнётся в самой паутине',
        rows: map([
            '######################',
            '######################',
            '######################',
            '######################',
            '######################',
            '######################',
            '#gg.........Y.......h#',
            '#########EEEEEE#######',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ plank: 3, fan: 1, spring: 1, block: 1 }),
        traps: { belt: { dir: 1 } },
        quota: 3,
        fix: [at('plank', 14, 6), at('plank', 13, 6), at('fan', 12, 6, -1), at('plank', 9, 6)],
        baits: [
            [at('fan', 15, 6, -1), at('plank', 12, 6), at('plank', 11, 6), at('plank', 10, 6)],
            [at('plank', 14, 6), at('plank', 13, 6), at('plank', 12, 6)],
            [at('plank', 14, 6), at('plank', 13, 6), at('fan', 12, 6, -1)],
        ],
    },
    {
        // Finale. The belt hurries the rats forward and holds fast anyone who turns back: the
        // turnstile's every second rat, and the hidden rat that comes out by the cage. A fan in
        // the turnstile sends everyone on; the hidden rat must be given planks over the far belt
        // so it can reach that fan, which throws it back toward the cage.
        name: 'Без оглядки',
        card: 'Лента торопит, вертушка спорит',
        hint: 'Кто повернёт назад, застрянет на ленте. Вертушку угомони вентилятором, а спрятанной крысе вымости к нему дорогу',
        rows: map([
            '######################',
            '######################',
            '######################',
            '######################',
            '###....###############',
            '###.H..###############',
            '######.###############',
            '#......###############',
            '#............V.....!GG',
            '#XXXX####EEE####EEE###',
            '######################',
            '######################',
        ]),
        kit: kit({ fan: 1, plank: 3, spring: 1, block: 1 }),
        traps: { belt: { dir: 1 }, sneakAfter: 17 },
        quota: 3,
        fix: [at('fan', 13, 8), at('plank', 16, 8), at('plank', 17, 8), at('plank', 18, 8)],
        baits: [
            [at('fan', 13, 8)],
            [at('plank', 16, 8), at('plank', 17, 8), at('plank', 18, 8)],
            [at('fan', 19, 8), at('plank', 16, 8), at('plank', 17, 8), at('plank', 18, 8)],
        ],
    },
];
