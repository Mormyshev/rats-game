import type { LevelDef } from './levels';
import { tutorialSolution } from './tutorial';
import { chapterSolution } from './chapters';
import { createWorld, placeItem, SIM_STEP_MS, startRun, tick, type Item } from './logic';

export interface SolutionStep {
    c: number;
    r: number;
    item: Item;
}

function candidates(levelId: number): SolutionStep[][] {
    const list: SolutionStep[][] = [];
    const lesson = tutorialSolution(levelId);
    if (lesson) list.push(lesson.map((step) => ({ ...step, item: { ...step.item } })));
    const designed = chapterSolution(levelId);
    if (designed) list.push(designed.map((step) => ({ ...step, item: { ...step.item } })));
    return list.filter((steps) => steps && steps.length > 0);
}

/** True when this build saves every rat on the level as it is now. */
export function buildWins(level: LevelDef, steps: SolutionStep[]): boolean {
    const world = createWorld(level);
    for (const step of steps) {
        if (!placeItem(world, step.c, step.r, { ...step.item })) return false;
    }
    startRun(world);
    for (let frame = 0; frame < 30000 && !world.finished; frame++) tick(world, SIM_STEP_MS);
    return world.finished === 'win';
}

/** A build that wins the level as currently loaded, or null if none of the known ones does. */
export function findSolution(level: LevelDef): SolutionStep[] | null {
    for (const steps of candidates(level.id)) {
        if (buildWins(level, steps)) return steps;
    }
    return null;
}
