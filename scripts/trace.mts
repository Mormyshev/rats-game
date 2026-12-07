/** Prints a run's trap events and rat endings: npm run trace -- <level id> <kind@c,r[>|<]>... */
import { getLevel } from '../src/game/levels.ts';
import { createWorld, placeItem, SIM_STEP_MS, startRun, tick, type Item } from '../src/game/logic.ts';

const [id, ...steps] = process.argv.slice(2);
const world = createWorld(getLevel(Number(id)));
for (const s of steps) {
    const m = /^(\w+)([<>]?)@(\d+),(\d+)$/.exec(s);
    if (!m) throw new Error(s);
    const item = (m[2] ? { kind: m[1], dir: m[2] === '>' ? 1 : -1 } : { kind: m[1] }) as Item;
    console.log('place', s, placeItem(world, Number(m[3]), Number(m[4]), item));
}
startRun(world);
const seen = new Set<string>();
for (let f = 0; f < 4000 && !world.finished; f++) {
    tick(world, SIM_STEP_MS);
    for (const e of world.traps?.events ?? []) {
        const key = `${e.kind}@${e.c},${e.r}@${e.at}`;
        if (seen.has(key)) continue;
        seen.add(key);
        console.log(Math.round(e.at), e.kind, e.c, e.r);
    }
    for (const rat of world.rats) {
        const key = `rat${rat.id}${rat.saved ? 's' : rat.died ? 'd' : ''}`;
        if ((rat.saved || rat.died) && !seen.has(key)) {
            seen.add(key);
            console.log(Math.round(world.time), `rat ${rat.id} ${rat.saved ? 'saved' : 'died'} at ${rat.c},${rat.r}`);
        }
    }
}
console.log('end', world.finished, world.saved, Math.round(world.time), JSON.stringify(world.traps?.rusty));
