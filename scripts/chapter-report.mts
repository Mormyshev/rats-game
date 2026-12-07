/**
 * Design report for a chapter: for each level, how its build and its baits end, and how many
 * builds of each size win (by brute force, scripts/solve.mts). A good hard level shows no wins
 * below its build's size and few at it.
 *
 *   npm run report -- <zone> [level no] [max pieces]      (for example: npm run report -- 11 0 2)
 */
import { chapterBaits, chapterSolution } from '../src/game/chapters/index.ts';
import { mapProblem } from '../src/game/chapters/designed.ts';
import { getLevel, levelsIn } from '../src/game/levels.ts';
import { candidates, play, show, solve, type Build } from './solve.mts';

const zone = Number(process.argv[2]);
const only = Number(process.argv[3] ?? 0);
const max = Number(process.argv[4] ?? 2);
for (const level of levelsIn(zone)) {
    if (only && level.no !== only) continue;
    const size = mapProblem(level.rows);
    if (size) {
        console.log(`
${level.no}. ${level.name}: ${size}`);
        continue;
    }
    const fix = (chapterSolution(level.id) ?? []) as Build;
    const end = (build: Build) => {
        const world = play(getLevel(level.id), build, 4000);
        return `${world.finished ?? 'stuck'} ${world.saved}/${level.quota}`;
    };
    console.log(`\n${level.no}. ${level.name}  fix (${fix.length}): ${end(fix)}  ${show(fix)}`);
    for (const bait of chapterBaits(level.id)) console.log(`   bait: ${end(bait as Build)}  ${show(bait as Build)}`);
    const cells = candidates(level);
    for (let size = 1; size <= Math.min(max, fix.length); size++) {
        const t0 = Date.now();
        const { wins, tried } = solve(level, size, 30, cells);
        console.log(`   ${size} pieces: ${wins.length}${wins.length >= 30 ? '+' : ''} wins / ${tried} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
        for (const build of wins.slice(0, 6)) console.log('      ', show(build));
    }
}
