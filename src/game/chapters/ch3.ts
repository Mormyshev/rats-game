/**
 * Chapter 3, «Подвал»: walls that will not stand still. Classic hazards only — falling slabs held
 * at exactly the right height, bricks that lunge or run away, saws, low vaults — used harder than in
 * chapter 1. Every level is proved: the fix wins, the baits lose, no pieces loses, and the brute
 * force finds no win with one or two pieces (scripts/chapter-report.mts).
 *
 * | no. | name           | idea                                                           | fix | 1 pc | 2 pc |
 * | --- | -------------- | -------------------------------------------------------------- | --- | ---- | ---- |
 * | 1   | Висячая стена  | prop the slab in the roof gap, not in the tunnel               | 3   | 0    | 0    |
 * | 2   | Сырой туннель  | fan across a gap under a low vault, a plank catches in a shaft | 3   | 0    | 0    |
 * | 3   | Кусачие стены  | both dead ends lunge: turn the rats twice, exactly             | 3   | 0    | 0    |
 * | 4   | Зубастый порог | saw at the step's foot: ladder a cell short, plank over it     | 3   | 0    | 0    |
 * | 5   | Мост сверху    | the falling roof is the bridge if held flush with the floor    | 3   | 0    | 0    |
 * | 6   | На спине       | ramp onto the lunging bricks' backs, a floor over the saw      | 3   | 0    | 0    |
 * | 7   | Пол-беглец     | the floor brick runs off: lay a plank on top of it             | 3   | 0    | 0    |
 * | 8   | Чистое небо    | catapult over everything; hold the slab out of the throw       | 3   | 0    | 0    |
 * | 9   | Вираж          | the plank fills the catch cell, so turn the rats in the fall   | 3   | 0    | 0    |
 * | 10  | Толстая плита  | two slab bridges: the thick one needs its block a row deeper   | 3   | 0    | 0    |
 * | 11  | Люк            | the slab's shaft is the only way down: hold it above the walk  | 3   | 0    | 0    |
 * | 12  | Беглая пара    | a two-cell runaway floor under a low roof wants a fan          | 3   | 0    | 0    |
 * | 13  | Бумеранг       | a catapult turned backwards throws the rats up to the cage     | 3   | 0    | 0    |
 * | 14  | Три этажа      | one shaft: prop above, turn in the fall, catch at the tunnel   | 3   | 0    | 0    |
 * | 15  | Сердце подвала | finale: runaway pair, shaft drop, turn, thick slab bridge      | 4   | 0    | 0    |
 */
import { kit } from '../board';
import { at, map, type Designed } from './designed';

export const CH3: Designed[] = [
    {
        // The wall drops into the low tunnel and seals it. The only cell that holds it up is
        // the gap in the roof: one row lower and the block itself bars the way.
        name: 'Висячая стена',
        card: 'Стена висит на честном слове',
        hint: 'Стену можно подпереть. Только не загораживайте проход сами',
        rows: map([
            '......WW..............',
            '......WW..............',
            '######ww######........',
            '.H....ww..............',
            '##############........',
            '......................',
            '......................',
            '#gg...................',
            '#####.................',
            '############X#########',
            '######################',
            '######################',
        ]),
        kit: kit({ block: 1, plank: 1, ramp: 1, gate: 1, hay: 1 }),
        quota: 3,
        fall: 6,
        fix: [at('block', 6, 2), at('plank', 12, 8), at('ramp', 5, 8, -1)],
        baits: [
            [at('block', 6, 3), at('plank', 12, 8), at('ramp', 5, 8, -1)],
            [at('block', 6, 2), at('ramp', 5, 8, -1)],
            [at('block', 6, 2), at('plank', 12, 8), at('ramp', 5, 8)],
        ],
    },
    {
        // The tunnel is too low for a spring and the gap too wide for a plank: only a fan
        // carries a rat across, and only from the very edge. Below, the shaft must catch them.
        name: 'Сырой туннель',
        card: 'Здесь не распрыгаешься',
        hint: 'Под таким сводом не прыгнешь, и доска короче дыры. А в колодце крысам нужна полочка',
        rows: map([
            '######################',
            '##.###################',
            '##.................h##',
            '##.######XX###########',
            '##.###################',
            '##....................',
            '##....................',
            '##.................GG.',
            '##...............#####',
            '##...............#####',
            '##.###################',
            '##X###################',
        ]),
        kit: kit({ fan: 1, plank: 1, spring: 1, block: 1, hay: 1 }),
        quota: 3,
        fall: 8,
        fix: [at('fan', 11, 2, -1), at('plank', 2, 9), at('spring', 14, 9)],
        baits: [
            [at('fan', 12, 2, -1), at('plank', 2, 9), at('spring', 14, 9)],
            [at('fan', 11, 2, -1), at('spring', 14, 9)],
            [at('fan', 11, 2, -1), at('plank', 2, 9), at('spring', 13, 9)],
        ],
    },
    {
        // Both dead ends are bricks that lunge at whoever walks up to them: the rats must be
        // turned before the end of the ledge and again where they land.
        name: 'Кусачие стены',
        card: 'Стенка тянется навстречу',
        hint: 'До кирпича со стрелкой лучше не дотрагиваться. Развернуть крыс придётся дважды',
        rows: map([
            '######################',
            '.............#########',
            '....H........<########',
            '...###################',
            '...###########........',
            '......................',
            '......................',
            '.>....................',
            '##########X#######..##',
            '##########X#######..##',
            '##########X#######GG##',
            '######################',
        ]),
        kit: kit({ gate: 2, plank: 1, ramp: 1, hay: 1 }),
        quota: 3,
        fall: 6,
        fix: [at('gate', 12, 2, -1), at('gate', 2, 7), at('plank', 10, 7)],
        baits: [
            [at('gate', 12, 2, -1), at('gate', 3, 7), at('plank', 10, 7)],
            [at('gate', 12, 2, -1), at('plank', 10, 7)],
            [at('gate', 12, 2, -1), at('gate', 2, 7)],
        ],
    },
    {
        // A saw waits at the foot of the step, under a roof too low for a spring. The ladder
        // must stand a cell short of it, and the rats need something to step onto at the top.
        name: 'Зубастый порог',
        card: 'Ступенька с зубами',
        hint: 'На пилу лестницу не поставишь. А сойти с лестницы куда-то надо',
        rows: map([
            '######################',
            '######################',
            '######################',
            '..H.......############',
            '#########.############',
            '#########.############',
            '#########.############',
            '#########.############',
            '#########.........GG##',
            '#.............Z#######',
            '######################',
            '######################',
        ]),
        kit: kit({ ladder: 2, plank: 1, block: 1, gate: 1, hay: 1 }),
        quota: 3,
        fall: 7,
        fix: [at('ladder', 13, 9), at('ladder', 13, 8), at('plank', 14, 8)],
        baits: [
            [at('ladder', 13, 9), at('ladder', 13, 8), at('plank', 14, 9)],
            [at('ladder', 13, 9), at('ladder', 13, 8)],
            [at('ladder', 14, 9), at('ladder', 14, 8), at('plank', 15, 7)],
        ],
    },
    {
        // The roof over the pit is a falling slab: let it drop and it sinks below the floor, hold
        // it one row lower and it lies flush, a bridge. Past the drop a brick lunges at the rats.
        name: 'Мост сверху',
        card: 'Потолок рухнет — и пусть',
        hint: 'Плита всё равно упадёт. Решите, на какой высоте ей остановиться',
        rows: map([
            '######################',
            '######################',
            '######################',
            '######WWWW############',
            '.H....wwww............',
            '######wwww#########...',
            '######wwww#########...',
            '######....#########...',
            '######....#########...',
            '######....#gg........>',
            '######....#####X######',
            '######XXXX############',
        ]),
        kit: kit({ block: 1, gate: 1, plank: 1, fan: 1, hay: 1 }),
        quota: 3,
        fall: 6,
        fix: [at('block', 7, 6), at('gate', 20, 9, -1), at('plank', 15, 9)],
        baits: [
            [at('block', 7, 5), at('gate', 20, 9, -1), at('plank', 15, 9)],
            [at('gate', 20, 9, -1), at('plank', 15, 9)],
            [at('block', 7, 6), at('plank', 15, 9)],
        ],
    },
    {
        // A saw guards the lunging bricks: the ramp lifts the rats onto the bricks' backs, but the
        // cell it lands them on is over the saw. Below, a gap under a low roof wants a fan.
        name: 'На спине',
        card: 'Пила, а за ней кусачий кирпич',
        hint: 'По кирпичам можно пройти поверху — если есть где приземлиться над пилой',
        rows: map([
            '######################',
            '######################',
            '###...................',
            '###........>>Z......h#',
            '###.##################',
            '##..##################',
            '##..##################',
            '##..##################',
            '##..##################',
            '...................GG.',
            '##########XX##########',
            '######################',
        ]),
        kit: kit({ ramp: 1, plank: 1, fan: 1, block: 1, hay: 1 }),
        quota: 3,
        fall: 7,
        fix: [at('ramp', 14, 3, -1), at('plank', 13, 2), at('fan', 9, 9)],
        baits: [
            [at('ramp', 14, 3, -1), at('fan', 9, 9)],
            [at('ramp', 14, 3, -1), at('plank', 13, 2), at('fan', 8, 9)],
            [at('fan', 14, 3, -1), at('plank', 13, 2), at('ramp', 9, 9)],
        ],
    },
    {
        // The marked floor brick runs off as soon as a rat comes near and leaves a hole over the
        // spikes. Down below, a lunging brick waits where the rats land, and a gap under a low roof.
        name: 'Пол-беглец',
        card: 'Пол уходит из-под лап',
        hint: 'Этот кирпич не станет вас ждать. Постелите свой пол поверх',
        rows: map([
            '######################',
            '######################',
            '######################',
            '#H....................',
            '#######F#########.####',
            '#######.#########.####',
            '#######X#########.####',
            '#################.####',
            '#################.####',
            '#gg...............>###',
            '#####XX###############',
            '######################',
        ]),
        kit: kit({ plank: 1, gate: 1, fan: 1, block: 1, hay: 1 }),
        quota: 3,
        fall: 7,
        fix: [at('plank', 7, 3), at('gate', 17, 9, -1), at('fan', 7, 9, -1)],
        baits: [
            [at('gate', 17, 9, -1), at('fan', 7, 9, -1)],
            [at('plank', 7, 3), at('gate', 17, 9, -1), at('fan', 8, 9, -1)],
            [at('plank', 7, 3), at('fan', 7, 9, -1)],
        ],
    },
    {
        // Only a catapult clears the saw, the pits and the lunging brick — but the slab overhead
        // drops right into the top of the throw unless it is held up, and the throw lands over a pit.
        name: 'Чистое небо',
        card: 'Лететь далеко, а сверху плита',
        hint: 'Пешком тут не пройти. Полёту нужно чистое небо и твёрдая земля в конце',
        rows: map([
            '######################',
            '######################',
            '......................',
            '........WWW...........',
            '........www...........',
            '........www...........',
            '......................',
            '......................',
            '#H....Z...<.......GG..',
            '#######XX##XXX########',
            '######################',
            '######################',
        ]),
        kit: kit({ catapult: 1, block: 1, plank: 1, fan: 1, hay: 1 }),
        quota: 3,
        fix: [at('catapult', 5, 8), at('block', 9, 4), at('plank', 13, 8)],
        baits: [
            [at('catapult', 5, 8), at('plank', 13, 8)],
            [at('catapult', 5, 8), at('block', 9, 5), at('plank', 13, 8)],
            [at('catapult', 4, 8), at('block', 9, 4), at('plank', 12, 8)],
        ],
    },
    {
        // The rats come out facing a lunging brick, and the shaft they drop down ends in spikes
        // beside another. The plank that catches them fills the cell a gate would need, so the
        // second turn has to happen in the fall.
        name: 'Вираж',
        card: 'Развернуть, поймать и снова развернуть',
        hint: 'Две вещи в одну клетку не поставишь. Но колодец-то высокий',
        rows: map([
            '######################',
            '######################',
            '###>....h.......######',
            '###############.######',
            '###############.######',
            '###############.######',
            '###############.######',
            '###############.######',
            '##gg............<#####',
            '###############X######',
            '######################',
            '######################',
        ]),
        kit: kit({ gate: 2, plank: 1, block: 1, hay: 1 }),
        quota: 3,
        fall: 7,
        fix: [at('gate', 4, 2), at('gate', 15, 6, -1), at('plank', 15, 8)],
        baits: [
            [at('gate', 4, 2), at('plank', 15, 8)],
            [at('gate', 4, 2), at('gate', 14, 8, -1), at('plank', 15, 8)],
            [at('gate', 4, 2), at('gate', 15, 6, -1)],
        ],
    },
    {
        // Two roof slabs drop into two pits. The thin one lies flush on a block one row under the
        // floor, the thick one needs its block a row deeper. Where the rats land, a brick lunges.
        name: 'Толстая плита',
        card: 'Две плиты — два моста',
        hint: 'Плиты разной толщины. Мост ровный, только если верх плиты вровень с полом',
        rows: map([
            '######################',
            '##########WWW#########',
            '######WWW#WWW#########',
            '.H....www.www....#####',
            '######www#www###.#####',
            '######www#www###.#####',
            '######www#www###.#####',
            '######XXX#www###.#####',
            '##########XXX###.#####',
            '################.#####',
            '#gg..............>####',
            '######################',
        ]),
        kit: kit({ block: 2, gate: 1, plank: 1, hay: 1 }),
        quota: 3,
        fall: 8,
        fix: [at('block', 7, 5), at('block', 11, 6), at('gate', 16, 10, -1)],
        baits: [
            [at('block', 7, 5), at('block', 11, 5), at('gate', 16, 10, -1)],
            [at('block', 7, 6), at('block', 11, 6), at('gate', 16, 10, -1)],
            [at('block', 7, 5), at('block', 11, 6)],
        ],
    },
    {
        // The only way down is the slab's own shaft, a hole in the floor. Hold the slab above the
        // walk and the rats drop through; hold it any lower and they are stuck or walled off.
        name: 'Люк',
        card: 'Вниз — только через шахту',
        hint: 'Шахта — это и есть дверь вниз. Держите плиту так, чтобы дверь осталась открытой',
        rows: map([
            '######################',
            '########W#############',
            '########w#############',
            '.H......w............#',
            '########w#############',
            '########w#############',
            '########w#############',
            '########w#############',
            '########w#############',
            '#gg.....w..........>##',
            '####X#################',
            '######################',
        ]),
        kit: kit({ block: 1, gate: 1, plank: 1, ramp: 1, hay: 1 }),
        quota: 3,
        fall: 7,
        fix: [at('block', 8, 2), at('gate', 18, 9, -1), at('plank', 4, 9)],
        baits: [
            [at('block', 8, 3), at('gate', 18, 9, -1), at('plank', 4, 9)],
            [at('block', 8, 4), at('gate', 18, 9, -1), at('plank', 4, 9)],
            [at('block', 8, 2), at('plank', 4, 9)],
        ],
    },
    {
        // Two marked floor bricks run off together and leave a hole two cells wide under a low
        // roof: no plank covers it. Further on a slab drops into the tunnel, and down below the
        // cage sits on a ledge two rows up.
        name: 'Беглая пара',
        card: 'Пол сбегает вдвоём',
        hint: 'Одной доской две клетки не закрыть, а прыгать под таким сводом некуда',
        rows: map([
            '#############W########',
            '#############W########',
            '#############w########',
            '.H...........w........',
            '######FF##########....',
            '######..##########....',
            '######XX##########....',
            '##gg..................',
            '######................',
            '######................',
            '######################',
            '######################',
        ]),
        kit: kit({ fan: 1, block: 1, spring: 1, plank: 1, hay: 1 }),
        quota: 3,
        fall: 7,
        fix: [at('fan', 5, 3), at('block', 13, 2), at('spring', 8, 9, -1)],
        baits: [
            [at('plank', 6, 3), at('block', 13, 2), at('spring', 8, 9, -1)],
            [at('fan', 4, 3), at('block', 13, 2), at('spring', 8, 9, -1)],
            [at('fan', 5, 3), at('block', 13, 3), at('spring', 8, 9, -1)],
        ],
    },
    {
        // The cage is up on the ledge behind the rats: only a catapult turned backwards throws them
        // up there, and only from the two cells between the pit and the saw. A slab hangs over the
        // ledge's low tunnel.
        name: 'Бумеранг',
        card: 'Клетка за спиной и выше головы',
        hint: 'Катапульта бросает туда, куда смотрит, а не туда, куда шла крыса',
        rows: map([
            '######################',
            '######################',
            '####W#################',
            '####W#################',
            '####w###..............',
            '#gg.w.................',
            '########..............',
            '......................',
            '#H..........Z........<',
            '#########X############',
            '######################',
            '######################',
        ]),
        kit: kit({ catapult: 1, block: 1, plank: 1, spring: 1, hay: 1 }),
        quota: 3,
        fix: [at('plank', 9, 8), at('catapult', 11, 8, -1), at('block', 4, 4)],
        baits: [
            [at('plank', 9, 8), at('catapult', 11, 8), at('block', 4, 4)],
            [at('plank', 9, 8), at('catapult', 11, 8, -1)],
            [at('plank', 9, 8), at('catapult', 11, 8, -1), at('block', 4, 5)],
        ],
    },
    {
        // One shaft, three jobs: the slab must be held above the corridor so the rats can drop in,
        // they must be turned on the way down, and caught at the side tunnel over the spikes,
        // where a brick lunges from the right.
        name: 'Три этажа',
        card: 'Один колодец, три заботы',
        hint: 'Шахта плиты — единственный путь вниз. А у каждой заботы в колодце своя высота',
        rows: map([
            '######################',
            '############W#########',
            '############w#########',
            '.H..........w.......##',
            '############w#########',
            '############w#########',
            '############w#########',
            '############w#########',
            '#gg.........w<########',
            '############X#########',
            '######################',
            '######################',
        ]),
        kit: kit({ block: 1, gate: 1, plank: 1, ramp: 1, hay: 1 }),
        quota: 3,
        fall: 6,
        fix: [at('block', 12, 2), at('gate', 12, 5, -1), at('plank', 12, 8)],
        baits: [
            [at('block', 12, 3), at('gate', 12, 5, -1), at('plank', 12, 8)],
            [at('block', 12, 2), at('plank', 12, 8)],
            [at('block', 12, 2), at('gate', 12, 5, -1)],
        ],
    },
    {
        // The finale, everything at once: a two-cell runaway floor under a low roof, the only way
        // down through a slab's shaft, a lunging brick where the rats land, and a thick roof slab
        // over the last pit that lies flush only on a block two rows down.
        name: 'Сердце подвала',
        card: 'Всё, чему научил подвал',
        hint: 'Пол бегает, плиты падают, кирпич кусается. А толстой плите и подпорка нужна поглубже',
        rows: map([
            '######################',
            '###############W######',
            '###############w######',
            '.H.............w.....#',
            '######FF#######w######',
            '######..#WWW###w######',
            '######XX#WWW###w######',
            '#gg......www...w<#####',
            '#########www##########',
            '#########www##########',
            '#########www##########',
            '#########XXX##########',
        ]),
        kit: kit({ fan: 1, block: 2, gate: 1, plank: 1, hay: 1 }),
        quota: 4,
        fall: 5,
        fix: [at('fan', 5, 3), at('block', 15, 2), at('gate', 15, 5, -1), at('block', 10, 10)],
        baits: [
            [at('fan', 5, 3), at('block', 15, 2), at('gate', 15, 5, -1), at('block', 10, 9)],
            [at('plank', 6, 3), at('block', 15, 2), at('gate', 15, 5, -1), at('block', 10, 10)],
            [at('fan', 5, 3), at('block', 15, 3), at('gate', 15, 5, -1), at('block', 10, 10)],
        ],
    },
];
