/**
 * Proves every level in the game. Run after any level change:
 *   npm run check
 *
 * - lessons: the lesson's build wins with the kit, and no pieces at all does not;
 * - trap courses (the trap demo and the trap book): each course's fix wins and its start build loses;
 * - chapter levels: the fix wins with the kit, every bait loses, no pieces does not win, and no
 *   single piece wins. (That no two-piece build wins either is proved by scripts/chapter-report.mts,
 *   too slow to run here.)
 */
import { CHAPTER_LEVELS, chapterBaits, chapterSolution } from '../src/game/chapters/index.ts';
import { mapProblem } from '../src/game/chapters/designed.ts';
import { LEVELS } from '../src/game/levels.ts';
import { createWorld, placeItem, SIM_STEP_MS, startRun, tick, type Item } from '../src/game/logic.ts';
import { TRAP_SCENES } from '../src/game/trap-scenes.ts';
import { TUTORIAL_ZONE, tutorialSolution } from '../src/game/tutorial.ts';
import type { LevelDef } from '../src/game/levels.ts';
import { show, solve } from './solve.mts';

type Step = { c: number; r: number; item: Item };

const problems: string[] = [];

function run(level: LevelDef, steps: Step[], strict: boolean, frames = 4000) {
    const world = createWorld(level);
    for (const step of steps) {
        const placed = placeItem(world, step.c, step.r, { ...step.item });
        if (!placed && strict) problems.push(`${level.name}: kit refuses ${step.item.kind} at ${step.c},${step.r}`);
        if (!placed && !strict) world.items[step.r][step.c] = { ...step.item };
    }
    startRun(world);
    for (let frame = 0; frame < frames && !world.finished; frame++) tick(world, SIM_STEP_MS);
    return world;
}

// Level ids are unique.
const ids = new Set<number>();
for (const level of LEVELS) {
    if (ids.has(level.id)) problems.push(`level id ${level.id} is used twice`);
    ids.add(level.id);
}

// Lessons.
const lessons = LEVELS.filter((level) => level.zone === TUTORIAL_ZONE);
for (const level of lessons) {
    const won = run(level, tutorialSolution(level.id) ?? [], true);
    if (won.finished !== 'win') problems.push(`lesson ${level.name}: its build ends ${won.finished} saved ${won.saved}/${level.quota}`);
    if (run(level, [], false).finished === 'win') problems.push(`lesson ${level.name}: wins with no pieces`);
}
console.log(`${lessons.length} lessons ok`);

// Trap courses: the demo page and the trap book are built on them.
for (const [key, scene] of Object.entries(TRAP_SCENES)) {
    const level: LevelDef = {
        id: 0, zone: 0, no: 0, name: key, card: '', hint: '', win: '', quota: scene.quota, kit: {} as LevelDef['kit'],
        spawnEvery: scene.spawnEvery ?? 880, guide: [], rows: scene.rows, traps: scene.traps,
    };
    if (run(level, scene.fix, false, 3000).finished !== 'win') problems.push(`trap course ${key}: the fix does not win`);
    if (run(level, scene.start, false, 3000).finished === 'win') problems.push(`trap course ${key}: the start build wins`);
}
console.log(`${Object.keys(TRAP_SCENES).length} trap courses ok`);

// Chapters.
let count = 0;
for (const zone of Object.keys(CHAPTER_LEVELS).map(Number)) {
    for (const level of LEVELS.filter((item) => item.zone === zone)) {
        count++;
        const tag = `${zone}-${level.no} ${level.name}`;
        const size = mapProblem(level.rows);
        if (size) {
            problems.push(`${tag}: ${size}`);
            continue;
        }
        const fix = (chapterSolution(level.id) ?? []) as Step[];
        if (fix.length === 0) problems.push(`${tag}: no build`);
        const won = run(level, fix, true);
        if (won.finished !== 'win') problems.push(`${tag}: the build ends ${won.finished ?? 'stuck'} saved ${won.saved}/${level.quota}`);
        chapterBaits(level.id).forEach((bait, i) => {
            if (run(level, bait as Step[], false).finished === 'win') problems.push(`${tag}: bait ${i + 1} wins`);
        });
        if (run(level, [], false).finished === 'win') problems.push(`${tag}: wins with no pieces`);
        const used = new Set(fix.map((step) => step.item.kind));
        const stock = Object.values(level.kit).reduce((sum, n) => sum + n, 0);
        const decoyKind = Object.entries(level.kit).some(([tool, n]) => n > 0 && !used.has(tool as Step['item']['kind']));
        if (!decoyKind && stock <= fix.length) problems.push(`${tag}: the kit has no decoy`);
        if (fix.length >= 2) {
            const single = solve(level, 1, 1);
            if (single.wins.length > 0) problems.push(`${tag}: one piece wins (${show(single.wins[0])})`);
        }
    }
}
console.log(`${count} chapter levels ok`);

if (problems.length > 0) {
    console.error(problems.join('\n'));
    throw new Error(`${problems.length} level problems`);
}
