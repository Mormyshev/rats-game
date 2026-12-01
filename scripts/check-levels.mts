import { LEVELS } from '../src/game/levels.ts';
import { YARD_LATE_BAITS, YARD_LATE_SOLUTIONS, ZONE2_SOLUTIONS, ZONE2_WRONG } from './course-data.ts';
import { createWorld, Dir, isSolid, Item, placeItem, startRun, tick, Tool } from '../src/game/logic.ts';
import { COLS } from '../src/game/theme.ts';

type Step = { c: number; r: number; item: Item };

function piece(kind: Tool, c: number, r: number, dir: Dir = 1): Step {
    if (kind === 'block' || kind === 'ladder') return { c, r, item: { kind } };
    return { c, r, item: { kind, dir } };
}

const SOLUTIONS: Step[][] = [
    [piece('block', 8, 8), piece('block', 9, 8)],
    [piece('ladder', 6, 9), piece('ladder', 6, 8), piece('ladder', 6, 7), piece('ladder', 6, 6)],
    [piece('ramp', 9, 7), piece('block', 13, 5)],
    [piece('fan', 6, 5), piece('block', 14, 7)],
    ...YARD_LATE_SOLUTIONS,
];

const BAITS: Step[][] = [
    [piece('block', 4, 7)],
    [piece('ladder', 3, 9), piece('ladder', 3, 8)],
    [piece('ramp', 6, 7), piece('block', 2, 5)],
    [piece('fan', 6, 5), piece('block', 8, 5)],
    ...YARD_LATE_BAITS,
];

function fail(message: string): never {
    throw new Error(message);
}

function run(levelIndex: number, steps: Step[]) {
    const level = LEVELS[levelIndex];
    const world = createWorld(level);
    for (const step of steps) {
        if (!placeItem(world, step.c, step.r, step.item)) {
            fail(`${level.id} ${level.name}: refused ${step.item.kind} at ${step.c},${step.r}`);
        }
    }
    startRun(world);
    for (let frame = 0; frame < 30000 && !world.finished; frame++) tick(world, 16);
    return world;
}

function dump(levelIndex: number, steps: Step[]) {
    const level = LEVELS[levelIndex];
    const world = run(levelIndex, steps);
    const map = level.rows.map((row, r) => `${String(r).padStart(2, ' ')} ${row}`).join('\n');
    const rats = world.rats.map((rat) => `${rat.c},${rat.r}${rat.saved ? ' saved' : ''}${rat.died ? ' dead' : ''} dir=${rat.dir}`).join(' | ');
    return `${level.no} ${level.name}: finished=${world.finished} saved=${world.saved}/${level.quota} dead=${world.dead} spawned=${world.spawned}\n${map}\n${rats}`;
}

function auditWin(levelIndex: number, steps: Step[]) {
    const level = LEVELS[levelIndex];
    const world = createWorld(level);
    for (const step of steps) {
        if (!placeItem(world, step.c, step.r, step.item)) fail(`${level.no} ${level.name}: refused ${step.item.kind} at ${step.c},${step.r}`);
    }
    startRun(world);
    const prev = new Map<number, { c: number; r: number; dir: Dir }>();
    for (let frame = 0; frame < 30000 && !world.finished; frame++) {
        for (const rat of world.rats) prev.set(rat.id, { c: rat.c, r: rat.r, dir: rat.dir });
        tick(world, 16);
        for (const rat of world.rats) {
            const was = prev.get(rat.id);
            if (!was || rat.saved || rat.died) continue;
            if (rat.c === was.c && rat.r === was.r && rat.dir !== was.dir) {
                const item = world.items[rat.r][rat.c];
                if (item && item.kind !== 'block' && item.kind !== 'ladder') continue;
                const wallC = rat.c + was.dir;
                if (wallC < 0 || wallC >= COLS) {
                    fail(`${level.no} ${level.name}: turn at the map edge ${rat.c},${rat.r}\n${dump(levelIndex, steps)}`);
                }
                const blocked = isSolid(world, wallC, rat.r);
                if (!blocked) {
                    fail(`${level.no} ${level.name}: turn without a wall at ${rat.c},${rat.r} toward ${wallC}\n${dump(levelIndex, steps)}`);
                }
            }
        }
    }
    if (world.finished !== 'win' || world.saved !== level.quota || world.dead !== 0) {
        fail(`${dump(levelIndex, steps)}`);
    }
    for (const rat of world.rats) {
        if (!rat.saved) continue;
        const ch = level.rows[rat.r][rat.c];
        if (ch === 'G' && rat.dir !== 1) fail(`${level.no} ${level.name}: entered cage facing left`);
        if (ch === 'g' && rat.dir !== -1) fail(`${level.no} ${level.name}: entered cage facing right`);
    }
}

const zone1 = LEVELS.filter((level) => level.zone === 1);
const zone2 = LEVELS.filter((level) => level.zone === 2);
if (zone1.length !== 20 || zone2.length !== 20) fail(`zones ${zone1.length}/${zone2.length}`);
if (SOLUTIONS.length !== 20 || BAITS.length !== 20) fail('zone 1 scripts drifted');
if (ZONE2_SOLUTIONS.length !== 20 || ZONE2_WRONG.length !== 20) fail('zone 2 scripts drifted');

const names = new Set<string>();
for (const level of LEVELS) {
    if (names.has(level.name)) fail(`duplicate name ${level.name}`);
    names.add(level.name);
}

for (let i = 0; i < zone1.length; i++) {
    const level = zone1[i];
    const index = LEVELS.indexOf(level);
    try {
        auditWin(index, SOLUTIONS[i]);
    } catch (error) {
        fail(error instanceof Error ? error.message : String(error));
    }
    const lost = run(index, BAITS[i]);
    if (lost.finished !== 'lose' || lost.dead === 0) {
        fail(`${level.id} ${level.name} bait: finished=${lost.finished} dead=${lost.dead} saved=${lost.saved} spawned=${lost.spawned}`);
    }
}

const errors: string[] = [];
for (let i = 0; i < zone2.length; i++) {
    const level = zone2[i];
    const index = LEVELS.indexOf(level);
    if (ZONE2_WRONG[i].length < 2) errors.push(`${level.no} ${level.name}: need 3 variants`);
    try {
        auditWin(index, ZONE2_SOLUTIONS[i]);
    } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
    }
    ZONE2_WRONG[i].forEach((bait, baitIndex) => {
        try {
            const lost = run(index, bait);
            if (lost.finished !== 'lose' || lost.dead === 0) {
                errors.push(`${level.no} ${level.name} bait ${baitIndex + 1}:\n${dump(index, bait)}`);
            }
        } catch (error) {
            errors.push(`${level.no} ${level.name} bait ${baitIndex + 1}: ${error instanceof Error ? error.message : String(error)}`);
        }
    });
}
if (errors.length > 0) fail(`${errors.length} problems\n\n${errors.join('\n\n')}`);

function schemeOf(steps: Step[]): string {
    return steps.map((step) => step.item.kind).join('>');
}

function oneApart(a: string[], b: string[]): boolean {
    if (Math.abs(a.length - b.length) !== 1) return false;
    const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
    let index = 0;
    let skips = 0;
    for (const token of longer) {
        if (index < shorter.length && shorter[index] === token) index++;
        else skips++;
    }
    return index === shorter.length && skips === 1;
}

function rate(levelIndex: number, steps: Step[]): number {
    const level = LEVELS[levelIndex];
    const world = createWorld(level);
    for (const step of steps) placeItem(world, step.c, step.r, step.item);
    startRun(world);
    const rows = new Set<number>();
    const cells = new Set<string>();
    let reversals = 0;
    for (const step of steps) {
        if (step.item.kind !== 'block' && step.item.kind !== 'ladder' && step.item.dir === -1) reversals++;
    }
    const used = new Set(steps.map((step) => step.item.kind));
    let decoys = 0;
    for (const [kind, count] of Object.entries(level.kit)) {
        if (count > 0 && !used.has(kind as Tool)) decoys++;
    }
    const first = () => world.rats.find((rat) => rat.id === 1);
    for (let frame = 0; frame < 30000 && !world.finished; frame++) {
        const rat = first();
        if (rat && !rat.died) {
            rows.add(rat.r);
            cells.add(`${rat.c},${rat.r}`);
        }
        tick(world, 16);
    }
    const spikes = level.rows.join('').split('').filter((cell) => cell === 'X').length;
    const pieces = steps.length;
    const kinds = used.size;
    const rooms = Math.max(1, rows.size);
    return 5 * pieces + 6 * kinds + 4 * reversals + 3 * decoys + 2 * (rooms - 1) + cells.size + spikes;
}

const allSteps = [...SOLUTIONS, ...ZONE2_SOLUTIONS];
const schemes: string[][] = [];
let prev = 0;
for (let i = 0; i < LEVELS.length; i++) {
    const key = schemeOf(allSteps[i]).split('>');
    const score = rate(i, allSteps[i]);
    for (let earlier = 0; earlier < schemes.length; earlier++) {
        if (schemes[earlier].join('>') === key.join('>')) {
            fail(`same scheme ${LEVELS[i].name} and ${LEVELS[earlier].name}: ${key.join('>')}`);
        }
        if (oneApart(schemes[earlier], key)) {
            fail(`similar scheme ${LEVELS[i].name} [${key.join('>')}] and ${LEVELS[earlier].name} [${schemes[earlier].join('>')}]`);
        }
    }
    if (score <= prev) fail(`${LEVELS[i].zone}-${LEVELS[i].no} ${LEVELS[i].name} scores ${score}, previous is ${prev}`);
    console.log(`${LEVELS[i].zone}-${String(LEVELS[i].no).padStart(2, '0')} ${LEVELS[i].name} [${key.join('>')}] ${score}`);
    schemes.push(key);
    prev = score;
}

console.log('40 puzzles ok');
