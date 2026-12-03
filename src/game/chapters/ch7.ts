/**
 * Chapter 7, «Кошмар»: everything at once, in the dark. Every level is pitch black but for the
 * burrow, the rats' own glow and the lantern in the kit; two or three traps meet the classic
 * hazards, and each build needs four or five pieces.
 *
 * Proved (docs/level-design-guide.md): the fix wins, the baits lose, no pieces lose, and the brute
 * force finds no win with fewer pieces. "3" is an exhaustive search over the solver's cells and the
 * whole kit, pruned by one exact rule: in a winning build each piece changes the run of the pieces
 * before it before that run fails.
 *
 * | no. | name            | idea                                                        | traps                  | fix | wins 1 / 2 / 3 |
 * |-----|-----------------|-------------------------------------------------------------|------------------------|-----|----------------|
 * | 1   | Тесный лаз      | a cracked ceiling held up by something you can walk through | loose, false floor     | 4   | 0 / 0 / 0      |
 * | 2   | Чёрный ход      | the cage hangs over the saw; a hidden rat needs its own way | turnstile, sneak       | 4   | 0 / 0 / 0      |
 * | 3   | Падающий мост   | the falling wall is the bridge, stopped by the only block   | mousetrap, false floor | 4   | 0 / 0 / 0      |
 * | 4   | Ложная клетка   | the fake cage is a trapdoor, and the only way down          | trapdoor, wall, cliff  | 4   | 0 / 0 / 0      |
 * | 5   | Копия-ключ      | the copy that runs back is the one who opens the bars       | cloner, plate, cobweb  | 4   | 0 / 0 / 0      |
 * | 6   | Воронья тьма    | the magnet drags the climbing spring, the crow takes a piece | magnet, crow           | 5   | 0 / 0 / 0      |
 * | 7   | Ржавая тишина   | the rusty spring spends two of three bangs: the rest quietly | rusty, noise, cliff    | 5   | 0 / 0 / 0      |
 * | 8   | Последний свет  | finale: crack, falling bridge, crow and a biting brick      | loose, crow            | 5   | 0 / 0 / 0      |
 *
 * Hazards: saws in every level; spikes, falling walls (3, 5, 8), lunging bricks (1, 8).
 */
import { kit } from '../board';
import { at, map, type Designed } from './designed';

export const CH7: Designed[] = [
    {
        // The cracked brick drops after the first rat and walls the low corridor: the rest turn back
        // onto the spikes. It needs a prop the rats can walk through — the lantern will do. Past the saw
        // the rats drop to a floor that ends in a lunging brick, and its false floor holds one rat.
        name: 'Тесный лаз',
        card: 'Темно, тесно и потолок трещит',
        hint: 'Треснувший кирпич держится, пока под ним что-то стоит. Желательно — не стена',
        rows: map([
            '......................',
            '......................',
            '....###L##............',
            '#XH.........Z.........',
            '###################...',
            '##....................',
            '##....................',
            '##....................',
            '##gg.................<',
            '##########C###########',
            '##########.###########',
            '##########X###########',
        ]),
        kit: kit({ spring: 2, block: 1, lantern: 1, plank: 1, fan: 1, hay: 1 }),
        traps: { dark: true },
        quota: 3,
        fall: 6,
        fix: [at('lantern', 7, 3), at('spring', 10, 3), at('block', 20, 8), at('plank', 10, 8)],
        baits: [
            [at('spring', 10, 3), at('block', 20, 8), at('plank', 10, 8)],
            [at('block', 7, 3), at('spring', 10, 3), at('plank', 10, 8)],
            [at('lantern', 7, 3), at('spring', 10, 3), at('plank', 10, 8)],
        ],
    },
    {
        // The cage hangs on a ledge right over the saw: a spring throws the rats in. The turnstile
        // sends every second rat back to the spikes behind the burrow, and once a rat is out a
        // hidden burrow on the right lets out one more, running left — over a pit, toward the saw.
        name: 'Чёрный ход',
        card: 'Клетка висит прямо над пилой',
        hint: 'Вертушка разворачивает каждую вторую. А справа в темноте кто-то скребётся',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '............GG........',
            '............##........',
            '#XH...V....Z........!#',
            '##################.###',
            '##################.###',
            '##################X###',
        ]),
        kit: kit({ spring: 2, gate: 1, plank: 1, lantern: 1, block: 1, fan: 1, ramp: 1 }),
        traps: { dark: true, sneakAfter: 3 },
        quota: 3,
        fix: [at('gate', 4, 8), at('spring', 10, 8), at('plank', 18, 8), at('spring', 16, 8, -1)],
        baits: [
            [at('gate', 4, 8), at('spring', 10, 8)],
            [at('spring', 10, 8), at('plank', 18, 8), at('spring', 16, 8, -1)],
            [at('gate', 4, 8), at('spring', 10, 8), at('spring', 16, 8, -1)],
        ],
    },
    {
        // The wall over the pit falls by itself, but too deep: a block placed low in the pit stops it
        // flush with the floor. That block is the only one, so the mousetrap must be jumped, not
        // shut. Past the bridge a false floor, then a ledge with the cage.
        name: 'Падающий мост',
        card: 'Стена падает. Пусть упадёт куда надо',
        hint: 'Стене нужна опора, и поглубже. А ящик у вас один',
        rows: map([
            '......................',
            '...........WWWWW......',
            '...........wwwww......',
            '...........wwwww......',
            '...........wwwww......',
            '...........wwwww....GG',
            '#H.....M...wwwww....##',
            '###########wwwww#C####',
            '###########wwwww#.####',
            '##########XwwwwwX.####',
            '###########wwwww#.####',
            '#################X####',
        ]),
        kit: kit({ block: 1, spring: 1, ramp: 1, plank: 2, fan: 1, lantern: 1 }),
        traps: { dark: true },
        quota: 3,
        fix: [at('spring', 6, 6), at('block', 13, 8), at('plank', 17, 6), at('ramp', 19, 6)],
        baits: [
            [at('block', 7, 6), at('ramp', 6, 6), at('plank', 17, 6), at('spring', 19, 6)],
            [at('spring', 6, 6), at('block', 13, 7), at('plank', 17, 6), at('ramp', 19, 6)],
            [at('spring', 6, 6), at('block', 13, 8), at('ramp', 19, 6)],
        ],
    },
    {
        // Two cages in the dark: the one on the top floor is a trapdoor, and it is the only way down
        // to the real one. The drop is deadly without hay. Below, an invisible wall turns the rats
        // back, and a saw guards the cage.
        name: 'Ложная клетка',
        card: 'Две клетки. Одна врёт',
        hint: 'Лживая клетка — это люк. Вниз так вниз, только приземляйтесь мягко',
        rows: map([
            '......................',
            '......................',
            '......................',
            '#QQ.................h#',
            '#TT###########C#######',
            '#..###########X#######',
            '.....................#',
            '.....................#',
            '........I......Z...GG#',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ plank: 1, hay: 1, ramp: 1, spring: 1, lantern: 1, block: 1, gate: 1, fan: 1 }),
        traps: { dark: true, cliff: { deadly: 4 } },
        quota: 3,
        fix: [at('plank', 14, 3), at('hay', 2, 8), at('ramp', 7, 8), at('spring', 13, 8)],
        baits: [
            [at('plank', 14, 3), at('ramp', 7, 8), at('spring', 13, 8)],
            [at('plank', 14, 3), at('hay', 2, 8), at('spring', 13, 8)],
            [at('hay', 2, 8), at('ramp', 7, 8), at('spring', 13, 8)],
        ],
    },
    {
        // Each rat through the cloner sends a copy back past the burrow — onto the plate that opens
        // the bars, which nobody else can reach. Turn the copies only after the plate, before the
        // spikes. A wall comes down behind the burrow and must be held up from mid-air, and the rats
        // that jump the saw cannot come back: the cobweb holds them long enough for the bars.
        name: 'Копия-ключ',
        card: 'Копия бежит назад. Пусть бежит',
        hint: 'Плиту за норой нажмёт только тот, кто бежит назад. Не разворачивайте его раньше времени',
        rows: map([
            '..................#...',
            '..................#...',
            '.......W..........#...',
            '.......w..........#...',
            '.......w..........#...',
            '.......w..........#...',
            '.......w..........B...',
            '.......w..........B.GG',
            'X......wHJ...Z...YB.##',
            '#####P################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, block: 1, gate: 1, ramp: 1, lantern: 1, plank: 1, fan: 1 }),
        traps: { dark: true },
        quota: 3,
        fix: [at('spring', 12, 8), at('block', 7, 6), at('gate', 4, 8), at('ramp', 19, 8)],
        baits: [
            [at('spring', 12, 8), at('block', 7, 6), at('gate', 6, 8), at('ramp', 19, 8)],
            [at('spring', 12, 8), at('gate', 4, 8), at('ramp', 19, 8)],
            [at('spring', 12, 8), at('block', 7, 6), at('ramp', 19, 8)],
        ],
    },
    {
        // A climb: the only spring lifts the rats onto the ledge, and the magnet drags it back toward
        // the burrow unless something stands in its way — something the rats can walk through. The
        // saw on the ledge must be boxed and ramped. The crow takes the piece nearest its perch:
        // give it the lantern.
        name: 'Воронья тьма',
        card: 'Магнит тянет, ворона ворует',
        hint: 'Пружина уползёт к магниту, если её не подпереть. А ворона любит всё, что блестит',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '..............Z.....GG',
            '..........############',
            '#XH.......############',
            '######################',
        ]),
        kit: kit({ spring: 1, block: 1, ramp: 1, lantern: 1, hay: 1, plank: 1, fan: 1, gate: 1 }),
        traps: { dark: true, magnet: [0, 0], crow: [11, 5] },
        quota: 3,
        fix: [at('spring', 8, 10), at('hay', 7, 10), at('block', 14, 8), at('ramp', 13, 8), at('lantern', 11, 7)],
        baits: [
            [at('spring', 8, 10), at('block', 7, 10), at('ramp', 13, 8), at('lantern', 11, 7)],
            [at('spring', 8, 10), at('hay', 7, 10), at('block', 14, 8), at('ramp', 13, 8)],
            [at('spring', 8, 10), at('block', 14, 8), at('ramp', 13, 8), at('lantern', 11, 7)],
        ],
    },
    {
        // Down three floors. The rusty spring throws the first two rats over the pit and breaks; the
        // other two need a bridge. Its two bangs leave one before the ceiling over the cage comes
        // down, so the saw at the bottom must be crossed quietly, box and ramp, and the long drop
        // to the bottom floor needs hay.
        name: 'Ржавая тишина',
        card: 'Потолок считает прыжки',
        hint: 'Ржавой пружины хватит на двоих, и оба раза она грохнет. Третьего грохота потолок не простит',
        rows: map([
            '......................',
            '......................',
            '#H....................',
            '#######..###########..',
            '......#XX#............',
            '#.....................',
            '#.####################',
            '#.....................',
            '#.....................',
            '#.....................',
            '#........Z.......*GG##',
            '######################',
        ]),
        kit: kit({ plank: 2, hay: 1, block: 1, ramp: 1, spring: 1, fan: 1, lantern: 1 }),
        traps: { dark: true, rusty: { c: 6, r: 2, uses: 2 }, noise: { limit: 3 }, cliff: { deadly: 4 } },
        quota: 4,
        fix: [at('plank', 7, 2), at('plank', 8, 2), at('hay', 1, 10), at('block', 9, 10), at('ramp', 8, 10)],
        baits: [
            [at('plank', 7, 2), at('plank', 8, 2), at('hay', 1, 10), at('spring', 8, 10)],
            [at('hay', 1, 10), at('block', 9, 10), at('ramp', 8, 10)],
            [at('plank', 7, 2), at('plank', 8, 2), at('block', 9, 10), at('ramp', 8, 10)],
        ],
    },
    {
        // The finale, everything at once: a cracked ceiling to prop, a falling wall to stop flush in
        // the pit with the only block, a lunging brick at the foot of the drop, a saw before the cage
        // — and a crow that takes whatever lies nearest its perch, unless it gets the lantern first.
        name: 'Последний свет',
        card: 'Всё сразу. В темноте',
        hint: 'Трещина, падающая стена, ворона и кусачий кирпич. Вороне отдайте то, что не жалко',
        rows: map([
            '..........WWW.........',
            '..........www.........',
            '....##L##.www##.......',
            '#H........www.........',
            '##########www#######..',
            '#########XwwwX######..',
            '##########www#######..',
            '......................',
            '......................',
            '......................',
            '#gg.......Z..........<',
            '######################',
        ]),
        kit: kit({ block: 1, spring: 1, gate: 1, lantern: 1, hay: 1, plank: 1, fan: 1, ramp: 1 }),
        traps: { dark: true, crow: [15, 8] },
        quota: 3,
        fall: 8,
        fix: [at('hay', 6, 3), at('block', 11, 5), at('gate', 20, 10, -1), at('spring', 12, 10, -1), at('lantern', 16, 10)],
        baits: [
            [at('hay', 6, 3), at('block', 11, 5), at('gate', 20, 10, -1), at('spring', 12, 10, -1)],
            [at('hay', 6, 3), at('block', 11, 5), at('spring', 12, 10, -1), at('lantern', 16, 10)],
            [at('lantern', 6, 3), at('block', 11, 5), at('gate', 20, 10, -1), at('spring', 12, 10, -1)],
        ],
    },
];
