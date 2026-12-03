/**
 * Chapter 6, «Механизмы»: timing and machines. Rats must reach a breathing door on the beat, a
 * turnstile splits the bunch, clones grow the quota and run back to the plates, magnets drag the
 * pieces that other machines need, and noise is wanted for once.
 *
 * | no. | name             | idea                                              | machines                                | fix | 1 / 2 |
 * |-----|------------------|---------------------------------------------------|-----------------------------------------|-----|-------|
 * | 1   | Парашют          | the drop lands on the rusty spring: only an umbrella | rusty spring, cliff                   | 2   | 0 / umbrella only |
 * | 2   | Мост по часам    | the wall drops into the pit as a bridge: wait for it | falling wall                          | 2   | 0 / hourglass only |
 * | 3   | Развилка         | the rat sent back takes its own road              | turnstile, rusty spring, belt, cliff    | 3   | 0 / 0 |
 * | 4   | Гиря             | prop the iron, weigh the pan with what isn't iron | scales, magnet, mousetrap               | 3   | 0 / 0 |
 * | 5   | Тормоза          | planks on the belt brake rats onto the beat       | belt, rhythm door                       | 3   | 0 / 0 |
 * | 6   | Эхо              | the copy presses the plate, the original waits    | cloner, timer door, belt                | 3   | 0 / 0 |
 * | 7   | Попутный ветер   | wait at the door, turn back to meet the gust      | rhythm door, vent, belt, cliff          | 3   | 0 / 0 |
 * | 8   | Камнепад         | circle on a spring until the noise plugs the hole | noise (rocks)                           | 3   | 0 / 0 |
 * | 9   | Последний звонок | a gate on the cloner turns the copy at once       | cage clock, cloner                      | 3   | 0 / 0 |
 * | 10  | Перетяжка        | pin the fan the magnet drags onto the belt        | magnet, belt                            | 3   | 0 / 0 |
 * | 11  | Буря             | one hay softens the drop and pins the gate        | rhythm door, vent, magnet, belt, cliff  | 4   | 0 / 0 |
 * | 12  | Часовщик         | copies press, originals wait, the clock hurries   | cloner, timer door, scales, belt, clock | 4   | 0 / 0 |
 *
 * Every level is proved with scripts/chapter-report.mts: the fix wins, the baits lose, and no build
 * of one or two pieces wins.
 */
import { kit } from '../board';
import { at, map, type Designed } from './designed';

export const CH6: Designed[] = [
    {
        // The burrow's ledge ends over the level's rusty spring, six cells down: a drop that kills, and
        // hay cannot go on the spring. An umbrella taken on the ledge brings each rat down onto it gently;
        // the spring throws it over the pit, and one more gap before the cage wants a floor.
        name: 'Парашют',
        card: 'Пружина внизу',
        hint: 'С такой высоты на пружину не прыгнешь, а сено на неё не положишь. Спуститься можно и плавно',
        rows: map([
            '......................',
            '......................',
            '#H....................',
            '#########.............',
            '......................',
            '......................',
            '......................',
            '......................',
            '..................GG#.',
            '##########...###.#####',
            '##########...###.#####',
            '##########XXX###X#####',
        ]),
        kit: kit({ umbrella: 1, hay: 1, plank: 2, block: 1 }),
        traps: { rusty: { c: 9, r: 8, uses: 3 }, cliff: { deadly: 4 } },
        quota: 3,
        fix: [at('umbrella', 4, 2), at('plank', 16, 8)],
        baits: [
            [at('hay', 9, 7), at('plank', 16, 8)],
            [at('plank', 9, 2), at('hay', 10, 8)],
        ],
    },
    {
        // A wall hangs over the pit by the burrow and drops into it as a bridge a moment after «Пуск».
        // A rat there before it falls in; the hourglass holds each one until the bridge is down. The one
        // spring is wanted for the pit before the cage, so it cannot jump the first.
        name: 'Мост по часам',
        card: 'Плита ляжет мостом',
        hint: 'Кто прибежит раньше плиты — упадёт в яму. Пусть подождут, а пружину сберегите для второй ямы',
        rows: map([
            '......W...............',
            '......w...............',
            '......w...............',
            '......w...............',
            '......w...............',
            '......w...............',
            '#H....w...........GG#.',
            '######w########...####',
            '######.########...####',
            '######.########...####',
            '######.########...####',
            '######X########XXX####',
        ]),
        kit: kit({ hourglass: 1, spring: 1, block: 1 }),
        quota: 3,
        fix: [at('hourglass', 4, 6), at('spring', 13, 6)],
        baits: [
            [at('block', 6, 7), at('spring', 13, 6)],
            [at('block', 5, 6), at('spring', 13, 6)],
        ],
    },
    {
        // The turnstile sends every second rat back, and the rusty spring has two jumps for the two
        // that go on. The one sent back must take the low road: a drop too high to survive and a belt
        // running the wrong way. Stopping it or gating the turnstile sends all three to the spring.
        name: 'Развилка',
        card: 'Вертушка делит стаю',
        hint: 'Ржавой пружины хватит на двоих. Того, кого вертушка развернёт, не тащите обратно — дайте ему свою дорогу',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '.........HV........GG#',
            '.........###XXXX######',
            '.........#############',
            '..........############',
            'gg........############',
            '##EEEE################',
        ]),
        kit: kit({ hay: 1, fan: 1, plank: 2, block: 1, gate: 1 }),
        traps: { belt: { dir: 1 }, rusty: { c: 12, r: 6, uses: 2 }, cliff: { deadly: 4 } },
        quota: 3,
        fix: [at('hay', 8, 10), at('fan', 5, 10, -1), at('plank', 2, 10)],
        baits: [
            [at('block', 8, 6), at('fan', 5, 10, -1), at('plank', 2, 10)],
            [at('gate', 10, 6), at('hay', 8, 10), at('fan', 5, 10, -1)],
            [at('hay', 8, 10), at('plank', 4, 10), at('plank', 5, 10)],
        ],
    },
    {
        // The bridge stands while the pan is loaded. The magnet drags every iron piece toward it: the
        // spring over the mousetrap must be propped by something, and the weight on the pan must not be iron.
        name: 'Гиря',
        card: 'Магнит любит железо',
        hint: 'Магнит утащит всё железное. Пружину подоприте, а на чашу положите то, что ему не по зубам',
        rows: map([
            '......................',
            '......................',
            '......#...............',
            '....&##...............',
            '.........#####........',
            '.........#####........',
            '###H...M............GG',
            '#########===##########',
            '#########...##########',
            '#########...##########',
            '#########...##########',
            '#########XXX##########',
        ]),
        kit: kit({ spring: 1, block: 1, ramp: 1, gate: 1, fan: 1 }),
        traps: { scales: { pan: [4, 3] }, magnet: [16, 0] },
        quota: 3,
        fix: [at('spring', 5, 6), at('block', 6, 6), at('ramp', 4, 2)],
        baits: [
            [at('spring', 5, 6), at('block', 6, 6), at('gate', 4, 2)],
            [at('spring', 5, 6), at('ramp', 4, 2)],
            [at('block', 7, 6), at('ramp', 6, 6), at('fan', 4, 2)],
        ],
    },
    {
        // The belt rushes the rats to a door that breathes; a rat that comes too early turns back and
        // runs on the spot forever. Planks on the belt brake them onto the beat — exactly three.
        name: 'Тормоза',
        card: 'Лента торопит, дверь дышит',
        hint: 'Лента везёт слишком резво: дверь ещё не вдохнула. Доска на ленте — неплохой тормоз',
        rows: map([
            '..............#.......',
            '..............#.......',
            '..............#.......',
            '..............#.......',
            '..............#.......',
            '..............O.......',
            '#H............O.....GG',
            '##########EEEE########',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ plank: 3, block: 1, hay: 1 }),
        traps: { belt: { dir: 1 }, rhythm: { period: 880, on: 760, offset: 380 } },
        quota: 3,
        fix: [at('plank', 10, 6), at('plank', 11, 6), at('plank', 12, 6)],
        baits: [
            [at('plank', 10, 6), at('plank', 11, 6)],
            [at('plank', 11, 6), at('plank', 12, 6), at('plank', 13, 6)],
            [at('plank', 10, 6), at('plank', 12, 6), at('plank', 13, 6)],
        ],
    },
    {
        // Only a copy reaches the plate behind the cloner. The originals must wait at the door (a gate
        // in front of it holds them), the copies need a plank over the pit, and the last copy, with no one
        // left to press for it, must spring off the plate fast enough to meet its own door.
        name: 'Эхо',
        card: 'Копия бежит к кнопке',
        hint: 'Кнопку нажмёт копия, а оригиналу пора научиться ждать. Последней копии никто не поможет — ей придётся поспешить',
        rows: map([
            '.............#........',
            '.............#........',
            '#H...........#........',
            '#######......#........',
            '.............#........',
            '.............D........',
            '##.......J...D.....GG#',
            '##P#X#####EEE#########',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ gate: 1, fan: 1, spring: 1, block: 1, plank: 1 }),
        traps: { belt: { dir: 1 } },
        quota: 3,
        fall: 5,
        fix: [at('gate', 12, 6), at('plank', 4, 6), at('spring', 2, 6)],
        baits: [
            [at('gate', 12, 6), at('plank', 4, 6)],
            [at('plank', 4, 6), at('spring', 2, 6)],
            [at('gate', 12, 6), at('plank', 4, 6), at('fan', 2, 6)],
        ],
    },
    {
        // The vent and the door breathe on one beat. Wait at the door (a gate), land softly (hay), and
        // turn back below at the one cell that brings every rat to the vent on the gust.
        name: 'Попутный ветер',
        card: 'Ветер дует по часам',
        hint: 'Дверь и ветер дышат в такт. Подождите у двери, а внизу развернитесь вовремя',
        rows: map([
            '......#...............',
            '......#...............',
            '......O...............',
            '......O.............h#',
            '#####.#EEE############',
            '#####.################',
            '#####.################',
            '#####.################',
            '......................',
            '#.........A.......GG.#',
            '###########XX#########',
            '######################',
        ]),
        kit: kit({ gate: 2, ramp: 1, hay: 1 }),
        traps: { belt: { dir: -1 }, rhythm: { period: 1320, on: 1150, offset: 0 }, draft: { period: 1320, on: 300, offset: 150 }, cliff: { deadly: 4 } },
        quota: 3,
        fix: [at('gate', 7, 3, -1), at('hay', 5, 9), at('gate', 3, 9)],
        baits: [
            [at('gate', 7, 3, -1), at('hay', 5, 9)],
            [at('hay', 5, 9), at('gate', 3, 9)],
            [at('gate', 7, 3, -1), at('hay', 5, 9), at('gate', 2, 9)],
        ],
    },
    {
        // Noise brings the rocks down to plug the hole, so the rats must circle until four bangs: a
        // spring in the pit throws them back up, a block on the near hole stops their arc on the floor,
        // and a gate turns them back before the spikes by the burrow.
        name: 'Камнепад',
        card: 'Потолку нужен шум',
        hint: 'Камни заткнут дыру, если как следует пошуметь. Пусть крысы покатаются по кругу',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '...#############......',
            '#..H...............GG#',
            '#XX####.#*******######',
            '##########..#...######',
            '#############...######',
            '#############...######',
            '#############XXX######',
        ]),
        kit: kit({ spring: 1, block: 1, gate: 1, hay: 1 }),
        traps: { noise: { limit: 4 } },
        quota: 3,
        spawnEvery: 1100,
        fix: [at('spring', 11, 8, -1), at('block', 7, 7), at('gate', 5, 6)],
        baits: [
            [at('spring', 11, 8, -1), at('gate', 5, 6)],
            [at('spring', 11, 8, -1), at('block', 7, 7)],
            [at('spring', 10, 8), at('block', 7, 7), at('gate', 5, 6)],
        ],
    },
    {
        // The cage shuts on the clock and the copies count too. The gate behind the cloner is too slow:
        // a gate on the cloner itself turns each copy at once, and two springs save the rest.
        name: 'Последний звонок',
        card: 'Клетка закроется по часам',
        hint: 'Копию можно развернуть прямо там, где она родилась. Дальше — только прыжки',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '##########............',
            '...H.J.............GG#',
            'XXX#########XXX#######',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ gate: 1, spring: 2, block: 1, plank: 1 }),
        traps: { cageTimer: 5100 },
        quota: 3,
        fix: [at('gate', 5, 6), at('spring', 10, 6), at('spring', 15, 6)],
        baits: [
            [at('gate', 4, 6), at('spring', 10, 6), at('spring', 15, 6)],
            [at('gate', 5, 6), at('spring', 10, 6)],
            [at('gate', 5, 6), at('spring', 11, 6), at('spring', 16, 6)],
        ],
    },
    {
        // A belt runs against the rats. The fan that would hop them over it is dragged by the magnet
        // onto the belt: a plank pins it, and a second plank covers the belt cell where the rats land.
        name: 'Перетяжка',
        card: 'Лента назад, магнит вперёд',
        hint: 'Магнит тянет вентилятор на ленту. Доска его удержит — и ещё одна нужна там, где крыса приземлится',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '######################',
            '#H...............GG#..',
            '########EEEE########..',
            '######################',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ fan: 1, plank: 2, block: 1, gate: 1 }),
        traps: { belt: { dir: -1 }, magnet: [20, 6] },
        quota: 3,
        fix: [at('fan', 8, 6), at('plank', 9, 6), at('plank', 11, 6)],
        baits: [
            [at('fan', 8, 6), at('plank', 11, 6)],
            [at('fan', 8, 6), at('plank', 9, 6)],
            [at('plank', 8, 6), at('plank', 9, 6), at('fan', 10, 6)],
        ],
    },
    {
        // The machine from «Попутный ветер» with a magnet that drags the gates away. Hay pins the door
        // gate; the hay that softens the drop also pins the lower gate at the one cell that meets the gust.
        name: 'Буря',
        card: 'Ветер, дверь и магнит',
        hint: 'Всё как с попутным ветром, только магнит утаскивает ворота. Сено ему не по зубам — и падать на него мягко',
        rows: map([
            '......#...............',
            '......#...............',
            '......O...............',
            '......O.............h#',
            '#####.#EEE############',
            '#####.################',
            '#####.################',
            '#####.################',
            '......................',
            '#.........A.......GG.#',
            '###########XX#########',
            '######################',
        ]),
        kit: kit({ gate: 2, hay: 2, fan: 1 }),
        traps: { belt: { dir: -1 }, rhythm: { period: 1320, on: 1150, offset: 0 }, draft: { period: 1320, on: 300, offset: 800 }, cliff: { deadly: 4 }, magnet: [21, 0] },
        quota: 3,
        fix: [at('gate', 7, 3, -1), at('hay', 8, 3), at('hay', 5, 9), at('gate', 4, 9)],
        baits: [
            [at('gate', 7, 3, -1), at('hay', 5, 9), at('gate', 4, 9)],
            [at('gate', 7, 3, -1), at('hay', 8, 3), at('hay', 5, 9)],
            [at('gate', 7, 3, -1), at('hay', 8, 3), at('gate', 4, 9), at('hay', 3, 9)],
        ],
    },
    {
        // The finale: copies press the plate behind the cloner while the originals wait at the door; the
        // copies cross a bridge that needs a weight on the pan; the last copy springs off the plate; and
        // the cage clock wants one more spring after the door. A gate on the cloner (the trick before) fails here.
        name: 'Часовщик',
        card: 'Всё по часам',
        hint: 'Кнопку жмут копии, мост держит груз, а клетка ждать не станет. Последней копии — пружину прямо на кнопку',
        rows: map([
            '........#.............',
            '........#.............',
            '........#...........h#',
            '........#..&...#######',
            '........#.............',
            '........D.............',
            '#gg.....D...J.......##',
            '#########EEE#####=#P##',
            '#################.####',
            '#################.####',
            '#################.####',
            '#################X####',
        ]),
        kit: kit({ gate: 1, spring: 2, hay: 1, fan: 1 }),
        traps: { belt: { dir: -1 }, scales: { pan: [11, 3] }, cageTimer: 8500 },
        quota: 3,
        fall: 5,
        fix: [at('gate', 9, 6, -1), at('hay', 11, 2), at('spring', 19, 6, -1), at('spring', 7, 6, -1)],
        baits: [
            [at('gate', 9, 6, -1), at('hay', 11, 2), at('spring', 19, 6, -1)],
            [at('gate', 12, 6), at('hay', 11, 2), at('spring', 19, 6, -1), at('spring', 7, 6, -1)],
            [at('gate', 9, 6, -1), at('hay', 11, 2), at('fan', 19, 6, -1), at('spring', 7, 6, -1)],
        ],
    },
];
