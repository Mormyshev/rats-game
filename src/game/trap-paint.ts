import * as Phaser from 'phaser';
import { ART_SCALE, wallKeys } from './assets';
import { COLS, ROWS, TILE } from './theme';

/** Shared painting helpers for the trap view: bricks as board-view paints them, and small maths. */

export const CELL = TILE * ART_SCALE;

export type Solid = (c: number, r: number) => boolean;

export const smooth = (k: number) => {
    const s = Math.max(0, Math.min(1, k));
    return s * s * (3 - 2 * s);
};

/** Steady pseudo-random numbers, so hay and sand look the same every frame. */
export function noise(i: number): number {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
}

/** Bricks as board-view paints them (pattern, top ledge, shaded open sides). */
export function paintCells(scene: Phaser.Scene, ctx: CanvasRenderingContext2D, solid: Solid, cells: Array<[number, number]>) {
    const keys = wallKeys(scene);
    const brick = scene.textures.get(keys.brick).getSourceImage() as CanvasImageSource;
    const ledge = scene.textures.get(keys.ledge).getSourceImage() as HTMLImageElement;
    const pattern = ctx.createPattern(brick, 'repeat');
    const spanPx = 3 * CELL;
    const ledgeH = Math.round((ledge.height * spanPx) / ledge.width);
    const is = (c: number, r: number) => c >= 0 && r >= 0 && c < COLS && r < ROWS && solid(c, r);
    for (const [c, r] of cells) {
        const x = c * CELL;
        const y = r * CELL;
        if (pattern) {
            ctx.fillStyle = pattern;
            ctx.fillRect(x, y, CELL, CELL);
        }
        if (!is(c, r + 1)) {
            const shade = ctx.createLinearGradient(0, y + CELL - 22, 0, y + CELL);
            shade.addColorStop(0, 'rgba(0,0,0,0)');
            shade.addColorStop(1, 'rgba(0,0,0,0.55)');
            ctx.fillStyle = shade;
            ctx.fillRect(x, y + CELL - 22, CELL, 22);
        }
        for (const side of [-1, 1] as const) {
            if (is(c + side, r)) continue;
            const edgeX = side === -1 ? x : x + CELL - 16;
            const shade = ctx.createLinearGradient(edgeX, 0, edgeX + 16, 0);
            shade.addColorStop(side === -1 ? 0 : 1, 'rgba(0,0,0,0.5)');
            shade.addColorStop(side === -1 ? 1 : 0, 'rgba(0,0,0,0)');
            ctx.fillStyle = shade;
            ctx.fillRect(edgeX, y, 16, CELL);
        }
        if (!is(c, r - 1)) {
            const sx = ((c % 3) * ledge.width) / 3;
            ctx.drawImage(ledge, sx, 0, ledge.width / 3, ledge.height, x, y, CELL, ledgeH);
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillRect(x, y + ledgeH, CELL, 3);
        }
    }
}

export function putCanvas(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, canvas);
}

/** A whole-board picture of the cells `paint` picks. */
export function boardTexture(scene: Phaser.Scene, key: string, solid: Solid, paint: Solid): string {
    const canvas = document.createElement('canvas');
    canvas.width = COLS * CELL;
    canvas.height = ROWS * CELL;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        const cells: Array<[number, number]> = [];
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (paint(c, r)) cells.push([c, r]);
        paintCells(scene, ctx, solid, cells);
    }
    putCanvas(scene, key, canvas);
    return key;
}

/** A block of cells as its own picture, the brick pattern lined up with the board's. */
export function cellsTexture(scene: Phaser.Scene, key: string, solid: Solid, c: number, r: number, w = 1, h = 1): string {
    const canvas = document.createElement('canvas');
    canvas.width = CELL * w;
    canvas.height = CELL * h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.translate(-c * CELL, -r * CELL);
        const cells: Array<[number, number]> = [];
        for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) cells.push([x, y]);
        paintCells(scene, ctx, solid, cells);
    }
    putCanvas(scene, key, canvas);
    return key;
}
