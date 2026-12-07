import * as Phaser from 'phaser';
import { isSolid, type World } from './logic';
import { COLS, ORIGIN_X, ORIGIN_Y, ROWS, TILE } from './theme';

/**
 * Every level has its own deadly height (LevelDef.traps.cliff): a fall of that many cells or more
 * kills, unless the rat lands on hay. These are the ledge edges a walking rat would drop off from
 * that high with the pieces as they stand now, so the board itself shows where a fall kills.
 */

export interface Lip { c: number; r: number; dir: 1 | -1 }

/** Floor under a rat standing at c, r: solid ground below, or a plank in its own cell. */
function floor(world: World, c: number, r: number): boolean {
    return r + 1 >= ROWS || isSolid(world, c, r + 1) || world.items[r][c]?.kind === 'plank';
}

const open = (world: World, c: number, r: number) => c >= 0 && c < COLS && r >= 0 && r < ROWS && !isSolid(world, c, r);

export function deadlyLips(world: World, deadly: number): Lip[] {
    const lips: Lip[] = [];
    for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < COLS; c++) {
            if (!open(world, c, r) || !floor(world, c, r)) continue;
            for (const dir of [-1, 1] as const) {
                const nc = c + dir;
                if (!open(world, nc, r) || floor(world, nc, r)) continue;
                // Down the column next to the ledge, to where the rat would come to rest.
                // A piece in the way (hay, a spring, a ladder) is where the fall ends.
                let y = r;
                while (!floor(world, nc, y) && y + 1 < ROWS && open(world, nc, y + 1)) {
                    y++;
                    if (world.items[y][nc]) break;
                }
                if (y - r < deadly) continue;
                if (world.items[y][nc]?.kind === 'hay') continue;
                lips.push({ c, r, dir });
            }
        }
    }
    return lips;
}

/** A small red arrow down over the drop at each deadly edge, breathing gently. */
export function drawFallMarks(g: Phaser.GameObjects.Graphics, lips: Lip[], time: number) {
    const pulse = 0.6 + 0.3 * Math.sin(time / 420);
    for (const lip of lips) {
        const edge = ORIGIN_X + (lip.c + (lip.dir === 1 ? 1 : 0)) * TILE;
        const x = edge + lip.dir * 10;
        const y = ORIGIN_Y + (lip.r + 1) * TILE + 6;
        g.fillStyle(0xff6a3d, 0.16 * pulse);
        g.fillCircle(x, y + 5, 11);
        g.lineStyle(2.5, 0xff6a3d, pulse);
        for (const dy of [0, 7]) {
            g.beginPath();
            g.moveTo(x - 6, y + dy);
            g.lineTo(x, y + dy + 5);
            g.lineTo(x + 6, y + dy);
            g.strokePath();
        }
    }
}
