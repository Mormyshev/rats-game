/**
 * Chapter 4, «Подвохи подвала»: the fifteen cellar traps, one new each level, each inside a real
 * puzzle; the last levels mix two or more. Every level is proved with scripts/chapter-report.mts:
 * the fix wins, the baits lose, no pieces loses, and no build of one or two pieces wins.
 *
 * | no. | name           | idea                                                   | traps                          | fix | 1 / 2 pieces |
 * |-----|----------------|--------------------------------------------------------|--------------------------------|-----|--------------|
 * |  1  | Ощупью         | in the dark the cage is back past the burrow           | dark                           | 3+lantern | 0 / 0  |
 * |  2  | Поддувало      | plug the grille, or the draught blows rats past the spring | draught A                  |  3  | 0 / 0        |
 * |  3  | Каток          | a stop behind the spring ends the slide                | oil K                          |  3  | 0 / 0        |
 * |  4  | Мигом          | one fan wins the time and clears the spike             | timer door D + plate P         |  3  | 0 / 0        |
 * |  5  | Паучья шахта   | push the rats over the webbed shaft to the clean one   | cobweb Y, timer door           |  3  | 0 / 0        |
 * |  6  | Ржавчина       | one jump clears the rusty mouth into the clean one     | pipes                          |  3  | 0 / 0        |
 * |  7  | Прилив         | turn the rats the moment they land, before the flood   | rising water                   |  3  | 0 / 0        |
 * |  8  | Против шерсти  | fly over the belt, plank the step after; turn in the air | belt E                       |  3  | 0 / 0        |
 * |  9  | Притяжение     | the magnet is behind: hold the spring with a plank     | magnet                         |  3  | 0 / 0        |
 * | 10  | Тихий ход      | two ramps climb quietly, the second in mid-air         | noise, rocks *                 |  3  | 0 / 0        |
 * | 11  | Кошачий глаз   | the one box goes under the cat's nose, a plank in the hole | cat                        |  3  | 0 / 0        |
 * | 12  | Близнецы       | a box behind the machine turns the doubles, under the jump | cloner J                   |  3  | 0 / 0        |
 * | 13  | В такт         | never touch the blinking slabs: a fan and two planks   | rhythm O                       |  3  | 0 / 0        |
 * | 14  | Кривое зеркало | the spring faces the wrong way, braced against the magnet | mirror, magnet              |  3  | 0 / 0        |
 * | 15  | Бой часов      | jump the web, turn in the air, plug the draught, fan on the oil | cage clock, cobweb, belt, draught, oil | 4 | 0 / 0 |
 */
import { kit } from '../board';
import { at, map, type Designed } from './designed';

export const CH4: Designed[] = [
    {
        // In the dark the way right looks open; it ends in spikes. The cage is back past the
        // burrow, under a low vault with a spike in its floor and a step at its end.
        name: 'Ощупью',
        card: 'Хоть глаз выколи',
        hint: 'Фонарь можно переставлять, пока крысы в норе. Осмотрись — и не верь первому впечатлению',
        rows: map([
            '...#######............',
            '...#######............',
            '...#######............',
            '...#######............',
            '...#######............',
            '...#######............',
            '...#######............',
            '...#######............',
            'gg....................',
            '###.......H..........#',
            '######X##########XX###',
            '######################',
        ]),
        kit: kit({ gate: 1, plank: 1, ramp: 1, spring: 1, block: 1, lantern: 1 }),
        traps: { dark: true },
        quota: 3,
        fix: [at('lantern', 6, 8), at('gate', 13, 9, -1), at('plank', 6, 9), at('ramp', 3, 9, -1)],
        baits: [
            [at('lantern', 6, 8), at('spring', 15, 9), at('plank', 6, 9), at('ramp', 3, 9, -1)],
            [at('lantern', 6, 8), at('gate', 13, 9, -1), at('spring', 7, 9, -1), at('ramp', 3, 9, -1)],
            [at('lantern', 6, 8), at('gate', 13, 9, -1), at('plank', 6, 9)],
        ],
    },
    {
        // The draught throws rats three cells on, right past the spring they need. A plug in
        // the grille makes every rat walk; the spring must stand where the low beam lets it.
        name: 'Поддувало',
        card: 'Из решётки тянет',
        hint: 'Сквозняк уносит крыс мимо пружины. А если решётку чем-нибудь заткнуть?',
        rows: map([
            '......................',
            '......................',
            '......................',
            '.H....................',
            '####..................',
            '..............########',
            '...................GG.',
            '........A.........####',
            '###########XXXX#######',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, ramp: 1, hay: 1, fan: 1, block: 1 }),
        traps: { draft: { period: 1800, on: 1400, offset: 0 } },
        quota: 3,
        fall: 5,
        fix: [at('hay', 8, 7), at('spring', 10, 7), at('ramp', 17, 7)],
        baits: [
            [at('spring', 10, 7), at('ramp', 17, 7)],
            [at('hay', 8, 7), at('spring', 9, 7), at('ramp', 17, 7)],
            [at('fan', 8, 7), at('spring', 10, 7), at('ramp', 17, 7)],
        ],
    },
    {
        // Oil carries a rat two cells: the spring right after it is skipped. It cannot stand on
        // the oil (the jump falls short) or past the gap's edge (the beam stops it): a stop
        // behind the spring ends the slide. Below, the rats must still be turned off the spikes.
        name: 'Каток',
        card: 'На полу блестит лужа',
        hint: 'С масла крысу проносит мимо всего, пока она во что-нибудь не упрётся',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '###########...........',
            '......................',
            '...............K....h.',
            '#####.####XXXX########',
            '#####.################',
            '#####.################',
            '...................GG#',
            'XXX###################',
        ]),
        kit: kit({ spring: 1, block: 1, gate: 1, fan: 1, plank: 1 }),
        quota: 3,
        fall: 5,
        fix: [at('block', 13, 6), at('spring', 14, 6, -1), at('gate', 4, 10)],
        baits: [
            [at('spring', 14, 6, -1), at('gate', 4, 10)],
            [at('spring', 15, 6, -1), at('gate', 4, 10)],
            [at('plank', 13, 6), at('spring', 14, 6, -1), at('gate', 4, 10)],
        ],
    },
    {
        // The plate opens the door for a moment, and the last rat walking comes too late. The fan
        // that wins the time must also carry the rats over the spike; the plank goes past the door.
        name: 'Мигом',
        card: 'Дверь распахнётся лишь на миг',
        hint: 'Последней крысе дверь никто не придержит. Одна деталь может сделать два дела сразу',
        rows: map([
            '.........#############',
            '.........#############',
            '.........#############',
            '.........#############',
            '.........#############',
            '.........#############',
            '.........#############',
            '...............D......',
            '.H..##P##......D...GG#',
            '###########X######X###',
            '######################',
            '######################',
        ]),
        kit: kit({ ramp: 1, fan: 1, plank: 1, spring: 1, block: 1 }),
        quota: 3,
        fix: [at('ramp', 3, 8), at('fan', 10, 8), at('plank', 18, 8)],
        baits: [
            [at('ramp', 3, 8), at('plank', 11, 8), at('fan', 17, 8)],
            [at('spring', 3, 8), at('fan', 10, 8), at('plank', 18, 8)],
            [at('ramp', 3, 8), at('fan', 7, 7), at('plank', 18, 8)],
        ],
    },
    {
        // Each rat must hurry from the plate to the door. The first hole down is the quick one,
        // but a web hangs in it; the push that carries a rat over to the clean shaft is also
        // the time it needs. Below, the rats face the wrong way, and a spike guards the cage.
        name: 'Паучья шахта',
        card: 'В колодце кто-то шевелится',
        hint: 'Паутина держит крысу, а дверь ждать не станет. Колодцев-то два',
        rows: map([
            '######################',
            '######################',
            '######################',
            '######################',
            '#H........############',
            '####P#.#.#############',
            '######Y#.#############',
            '######.#.#############',
            '#....D..............##',
            '#gg..D..............##',
            '###X########XXXXXXXX##',
            '######################',
        ]),
        kit: kit({ fan: 1, gate: 1, plank: 1, spring: 1, block: 1 }),
        quota: 3,
        fall: 6,
        fix: [at('fan', 5, 4), at('gate', 8, 9, -1), at('plank', 3, 9)],
        baits: [
            [at('gate', 6, 9, -1), at('plank', 3, 9)],
            [at('block', 6, 5), at('gate', 8, 9, -1), at('plank', 3, 9)],
            [at('fan', 5, 4), at('gate', 10, 9, -1), at('plank', 3, 9)],
        ],
    },
    {
        // The rusty mouth sits in the way and throws rats onto the spikes; the clean one is up
        // on the pillar. Only one jump clears the rust and drops into it. The clean pipe lets
        // out on the high shelf, which still has a gap and a step.
        name: 'Ржавчина',
        card: 'Трубы урчат в полу',
        hint: 'Ржавая труба ведёт не туда. А чистая стоит повыше — допрыгнете?',
        rows: map([
            '......................',
            '......................',
            '..................GG..',
            '.#..............######',
            '.#########..##########',
            '......................',
            '......................',
            '.....................#',
            '........#.............',
            '.H......#.............',
            '#########XXXXXXXXXXXXX',
            '######################',
        ]),
        kit: kit({ spring: 1, fan: 1, ramp: 1, plank: 1, block: 1 }),
        traps: {
            pipes: [
                { mouth: [6, 9], exit: [20, 7], dir: -1, rusty: true },
                { mouth: [8, 7], exit: [2, 3], dir: 1, rusty: false },
            ],
        },
        quota: 3,
        fix: [at('spring', 5, 9), at('fan', 9, 3), at('ramp', 15, 3)],
        baits: [
            [at('fan', 5, 9), at('plank', 10, 3), at('ramp', 15, 3)],
            [at('spring', 4, 9), at('fan', 9, 3), at('ramp', 15, 3)],
            [at('spring', 5, 9), at('plank', 10, 3), at('ramp', 15, 3)],
        ],
    },
    {
        // The rats drop into the cellar pit facing away from the way out. Left alone they walk
        // to the far wall and back, and the rising water gets them; turned at once, they reach
        // the low tunnel home, which still has a spike and a step.
        name: 'Прилив',
        card: 'С потолка всё капает и капает',
        hint: 'Низину затопит, долго в ней не погуляешь. Выход у крыс за спиной',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '.H....................',
            '#########..........###',
            '#########..........###',
            '#########..........###',
            '#gg.................##',
            '###.................##',
            '#####X################',
            '######################',
        ]),
        kit: kit({ gate: 1, plank: 1, ramp: 1, spring: 1, block: 1 }),
        traps: { water: { c0: 9, c1: 19, floor: 10, rim: 6 } },
        quota: 3,
        fall: 6,
        fix: [at('gate', 9, 9, -1), at('plank', 5, 9), at('ramp', 3, 9, -1)],
        baits: [
            [at('plank', 5, 9), at('ramp', 3, 9, -1)],
            [at('gate', 11, 9, -1), at('plank', 5, 9), at('ramp', 3, 9, -1)],
            [at('gate', 9, 9, -1), at('block', 5, 9), at('ramp', 3, 9, -1)],
        ],
    },
    {
        // Both belts run left. Upstairs the rats walk into it and run on the spot: a push
        // carries them over the belt, and a plank must take the step the push leaves. Downstairs
        // they land facing the belt; turned in the air, they ride it home.
        name: 'Против шерсти',
        card: 'Пол ползёт навстречу',
        hint: 'Над лентой крыса летит, по доске идёт. А внизу лента сама довезёт — если смотреть в её сторону',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '######################',
            '#H..............#.....',
            '######EEEE#####.######',
            '###############.######',
            '###############.######',
            '#gg..............#####',
            '###EEEEEEEEEEEEE######',
            '######################',
        ]),
        kit: kit({ fan: 1, plank: 1, gate: 1, spring: 1, ramp: 1 }),
        traps: { belt: { dir: -1 } },
        quota: 3,
        fall: 5,
        fix: [at('fan', 6, 5), at('plank', 9, 5), at('gate', 15, 9, -1)],
        baits: [
            [at('fan', 6, 5), at('gate', 15, 9, -1)],
            [at('fan', 5, 5), at('plank', 8, 5), at('gate', 15, 9, -1)],
            [at('fan', 6, 5), at('plank', 9, 5), at('gate', 14, 9, -1)],
        ],
    },
    {
        // The magnet hangs behind the rats, so it drags the spring back from the gap. A box
        // behind the spring would hold it and stop the rats too; something they can walk
        // through has to hold it. A ramp onto the step at the cage.
        name: 'Притяжение',
        card: 'Магнит висит за спиной',
        hint: 'Магнит тянет пружину назад, а ящик сзади перегородит дорогу. Есть подпорки и помягче',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '................h.....',
            '...............#######',
            '......................',
            'gg....................',
            '###...................',
            '#######XXXX###########',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, plank: 1, ramp: 1, block: 1, fan: 1 }),
        traps: { magnet: [20, 1] },
        quota: 3,
        fall: 5,
        fix: [at('spring', 11, 8, -1), at('plank', 12, 8), at('ramp', 3, 8, -1)],
        baits: [
            [at('spring', 11, 8, -1), at('ramp', 3, 8, -1)],
            [at('spring', 11, 8, -1), at('block', 10, 8), at('ramp', 3, 8, -1)],
            [at('spring', 11, 8, -1), at('block', 12, 8), at('ramp', 3, 8, -1)],
        ],
    },
    {
        // A spring would hop the rats up into the tunnel, but every jump is a bang and the third
        // brings the cracked ceiling down on the last rat. Two ramps climb it quietly, the second
        // hanging in the air; then a plank over the hole in the tunnel floor.
        name: 'Тихий ход',
        card: 'Камни над головой еле держатся',
        hint: 'Пружины громкие — третий хлопок обрушит камни. Наверх можно и на цыпочках',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '.H....................',
            '#####......###########',
            '#####........**.....GG',
            '#####......######.####',
            '#####......######X####',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ ramp: 2, plank: 1, spring: 1, block: 1 }),
        traps: { noise: { limit: 3 } },
        quota: 3,
        fall: 5,
        fix: [at('ramp', 9, 8), at('ramp', 10, 7), at('plank', 17, 6)],
        baits: [
            [at('spring', 8, 8), at('plank', 17, 6)],
            [at('ramp', 9, 8), at('block', 10, 8), at('spring', 10, 7)],
            [at('ramp', 9, 8), at('block', 10, 8), at('ramp', 10, 7)],
        ],
    },
    {
        // The cat on the shelf watches the stretch with the hole in it. The one box is wanted
        // twice: in the hole, or under the cat's nose. The plank takes the hole, the box hides
        // the rats, and a ramp gets them up the step under the shelf.
        name: 'Кошачий глаз',
        card: 'Кот дремлет вполглаза',
        hint: 'Ящик один, а дыры две: в полу и в кошачьем обзоре. Пол, к счастью, держит и доска',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '...............#######',
            '...................GG#',
            '.H................####',
            '###########.##########',
            '###########.##########',
            '###########X##########',
            '######################',
        ]),
        kit: kit({ block: 1, plank: 1, ramp: 1, spring: 1, fan: 1 }),
        traps: { cat: { c: 15, r: 4 } },
        quota: 3,
        fix: [at('block', 14, 5), at('plank', 11, 7), at('ramp', 17, 7)],
        baits: [
            [at('block', 11, 8), at('ramp', 17, 7)],
            [at('plank', 11, 7), at('ramp', 17, 7)],
            [at('block', 11, 8), at('plank', 14, 5), at('ramp', 17, 7)],
        ],
    },
    {
        // The machine sits where the jump lands, under a low roof no jump can clear. Every rat
        // through it leaves a double that runs back toward the spikes. There is no gate: a box
        // behind the machine turns the doubles, and the jump passes right over the box.
        name: 'Близнецы',
        card: 'Машина на дороге гудит',
        hint: 'Копия бежит назад, прямо к шипам. Ворот нет — развернёт и стенка',
        rows: map([
            '..........######......',
            '..........######......',
            '..........######......',
            '..........######......',
            '..........######......',
            '..........######......',
            '..........######..GG..',
            '.H........J......#####',
            '######XXX#############',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, block: 1, ramp: 1, plank: 1, fan: 1 }),
        quota: 3,
        fix: [at('spring', 5, 7), at('block', 9, 7), at('ramp', 16, 7)],
        baits: [
            [at('spring', 5, 7), at('ramp', 16, 7)],
            [at('spring', 4, 7), at('block', 9, 7), at('ramp', 16, 7)],
            [at('spring', 5, 7), at('plank', 8, 7), at('ramp', 16, 7)],
        ],
    },
    {
        // The slabs over the pit blink out of step with the rats: whatever slab a rat lands on,
        // one of the three always finds it gone. So no rat may touch a slab: a fan set on the
        // first slab carries it over three, and the two planks pave the rest.
        name: 'В такт',
        card: 'Плиты гаснут и вспыхивают',
        hint: 'Как ни подгадывай, кто-нибудь да провалится. На мигалку лучше не наступать вовсе',
        rows: map([
            '.....############.....',
            '.....############.....',
            '.....############.....',
            '.....############.....',
            '.....############.....',
            '.....############.....',
            '.....############.....',
            '.H.................GG#',
            '########OOOOO#########',
            '########.....#########',
            '########.....#########',
            '########XXXXX#########',
        ]),
        kit: kit({ fan: 1, plank: 2, spring: 1, block: 1 }),
        traps: { rhythm: { period: 1320, on: 820, offset: 0 } },
        quota: 3,
        fix: [at('fan', 8, 7), at('plank', 11, 7), at('plank', 12, 7)],
        baits: [
            [at('fan', 8, 7)],
            [at('fan', 7, 7), at('plank', 10, 7), at('plank', 11, 7)],
            [at('plank', 8, 7), at('plank', 9, 7)],
        ],
    },
    {
        // Only one spring clears the gap, and it stands in the shimmer, where a piece acts the
        // other way round. The magnet drags it off the edge unless something stands in its way on
        // the magnet's side. A ramp up to the cage.
        name: 'Кривое зеркало',
        card: 'Воздух над ямой дрожит',
        hint: 'В мерцании пружина прыгает задом наперёд. А магнит не дремлет — подоприте',
        rows: map([
            '......................',
            '......................',
            '......................',
            '......................',
            '......................',
            '..............##......',
            '...................GG#',
            '...H..............####',
            '#XX#######XXXX########',
            '######################',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, block: 1, ramp: 1, plank: 1, fan: 1 }),
        traps: { mirror: { c0: 6, c1: 10, r0: 5, r1: 7 }, magnet: [20, 1] },
        quota: 3,
        fix: [at('spring', 10, 7, -1), at('block', 11, 7), at('ramp', 17, 7)],
        baits: [
            [at('spring', 10, 7), at('block', 11, 7), at('ramp', 17, 7)],
            [at('spring', 10, 7, -1), at('ramp', 17, 7)],
            [at('spring', 11, 7), at('block', 12, 7), at('ramp', 17, 7)],
        ],
    },
    {
        // The finale: the cage locks on the clock, and four cellar traps are in the way. The web
        // would hold each rat too long, so they jump it; they drop facing against the belt and
        // must be turned in the air; the draught would blow them past the oil; and on the oil
        // only a piece standing in the slick itself still works.
        name: 'Бой часов',
        card: 'Клетку запрут ровно в срок',
        hint: 'Здесь весь подвал разом, а часы не ждут. Каждая ловушка уже знакома',
        rows: map([
            '......................',
            '......................',
            '......................',
            '............Y.......h.',
            '###.##################',
            '###.##################',
            '###.##################',
            '###.##################',
            '#.......A.K........GG#',
            '##EEEEE####XX#EEEEE###',
            '######################',
            '######################',
        ]),
        kit: kit({ spring: 1, gate: 1, hay: 1, fan: 1, block: 1, plank: 1 }),
        traps: { belt: { dir: 1 }, draft: { period: 1800, on: 1400, offset: 0 }, cageTimer: 8600 },
        quota: 3,
        fall: 6,
        fix: [at('spring', 13, 3, -1), at('gate', 3, 8), at('hay', 8, 8), at('fan', 10, 8)],
        baits: [
            [at('gate', 3, 8), at('hay', 8, 8), at('fan', 10, 8)],
            [at('spring', 13, 3, -1), at('gate', 3, 8), at('hay', 8, 8), at('fan', 11, 8)],
            [at('spring', 13, 3, -1), at('gate', 3, 8), at('fan', 10, 8)],
        ],
    },
];
