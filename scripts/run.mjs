/**
 * Runs one of the TypeScript tools in this folder. It bundles the tool with esbuild (installed
 * with Vite) into node_modules/.cache and starts it with the arguments given.
 *
 *   npm run check                      every level proved (lessons, trap courses, chapters)
 *   npm run report -- 11 0 2           a chapter's design report: zone, level no (0 = all), max pieces
 *   npm run solve -- 201 2             brute force over one level: level id, max pieces
 *   npm run trace -- 201 block@5,9     one run's trap events and rat endings
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const TOOLS = ['check-levels', 'chapter-report', 'solve', 'trace'];
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [name, ...args] = process.argv.slice(2);

if (!TOOLS.includes(name)) {
    console.error(`usage: node scripts/run.mjs <${TOOLS.join('|')}> [arguments]`);
    process.exit(2);
}

const outfile = path.join(root, 'node_modules', '.cache', 'rats-tools', `${name}.mjs`);
await build({
    entryPoints: [path.join(root, 'scripts', `${name}.mts`)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile,
    logLevel: 'warning',
});
const result = spawnSync(process.execPath, [outfile, ...args], { stdio: 'inherit' });
process.exit(result.status ?? 1);
