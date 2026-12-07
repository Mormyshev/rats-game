import { LevelDef } from './levels';
import { Dir, slideKind } from './logic';
import { COLS, CREAM, GOLD, ROWS, TILE, WHITE } from './theme';

export interface Star {
    x: number;
    y: number;
    r: number;
    phase: number;
    speed: number;
    base: number;
}

function mulberry32(seed: number) {
    let a = seed;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function makeStars(count: number, width: number, height: number, seed: number): Star[] {
    const rand = mulberry32(seed);
    const stars: Star[] = [];
    for (let i = 0; i < count; i++) {
        stars.push({
            x: rand() * width,
            y: rand() * height,
            r: rand() < 0.85 ? 1 : 1.6,
            phase: rand() * Math.PI * 2,
            speed: 0.6 + rand() * 1.6,
            base: 0.35 + rand() * 0.65,
        });
    }
    return stars;
}

export const SKY = makeStars(80, 1280, 520, 42);

export function drawStars(g: Phaser.GameObjects.Graphics, stars: Star[], time: number) {
    for (const star of stars) {
        const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * star.speed + star.phase));
        g.fillStyle(WHITE, star.base * twinkle);
        g.fillCircle(star.x, star.y, star.r);
    }
}

export function drawCrescent(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number) {
    g.lineStyle(2, WHITE, 1);
    g.beginPath();
    g.arc(x, y, r, Math.PI * 0.55, Math.PI * 1.72, false);
    g.strokePath();
    g.beginPath();
    g.arc(x + r * 0.42, y - r * 0.06, r * 0.78, Math.PI * 0.72, Math.PI * 1.58, false);
    g.strokePath();
}

export function drawBrickMass(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number) {
    const course = 14;
    const brick = 28;
    g.lineStyle(1, WHITE, 0.95);
    const rows = Math.ceil(h / course);
    for (let i = 0; i <= rows; i++) {
        const yy = y + i * course;
        if (yy > y + h + 0.1) break;
        const lineY = Math.min(yy, y + h);
        g.lineBetween(x, lineY, x + w, lineY);
        if (yy >= y + h) break;
        const offset = (i % 2) * (brick / 2);
        const y2 = Math.min(y + h, yy + course);
        for (let vx = x + offset; vx <= x + w + 0.1; vx += brick) {
            g.lineBetween(vx, yy, vx, y2);
        }
    }
    g.lineStyle(3, WHITE, 1);
    g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    g.lineStyle(1.5, WHITE, 1);
    const inset = 12;
    g.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
}

export function drawHouse(g: Phaser.GameObjects.Graphics, x: number, groundY: number) {
    const w = 118;
    const h = 70;
    const wallTop = groundY - h;
    const roof = wallTop - 52;
    g.lineStyle(2, WHITE, 1);
    g.strokeRect(x, wallTop, w, h);
    g.beginPath();
    g.moveTo(x - 12, wallTop);
    g.lineTo(x + w / 2, roof);
    g.lineTo(x + w + 12, wallTop);
    g.strokePath();
    g.strokeRect(x + w / 2 - 11, groundY - 34, 22, 34);
    g.strokeRect(x + 18, wallTop + 16, 20, 16);
    g.beginPath();
    g.moveTo(x + 18, wallTop + 24);
    g.lineTo(x + 38, wallTop + 24);
    g.moveTo(x + 28, wallTop + 16);
    g.lineTo(x + 28, wallTop + 32);
    g.strokePath();
    g.strokeRect(x + w - 34, roof + 14, 14, 26);
}

export function drawFence(g: Phaser.GameObjects.Graphics, x: number, groundY: number, posts: number) {
    const gap = 24;
    const height = 32;
    g.lineStyle(2, WHITE, 1);
    for (let i = 0; i < posts; i++) {
        const px = x + i * gap;
        g.lineBetween(px, groundY, px, groundY - height);
    }
    const end = x + (posts - 1) * gap;
    g.lineBetween(x, groundY - 11, end, groundY - 11);
    g.lineBetween(x, groundY - 22, end, groundY - 22);
}

export function drawRat(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    dir: Dir,
    phase: number,
    scale = 1,
    alpha = 1,
) {
    const s = scale;
    const wag = Math.sin(phase) * 4 * s;
    const tailX = x - dir * 11 * s;

    g.lineStyle(2, CREAM, alpha);
    g.beginPath();
    g.moveTo(tailX, y + 1 * s);
    g.lineTo(tailX - dir * 8 * s, y - 7 * s + wag);
    g.lineTo(tailX - dir * 14 * s, y - 16 * s - wag * 0.3);
    g.strokePath();

    g.fillStyle(CREAM, alpha);
    g.fillEllipse(x, y, 28 * s, 15 * s);

    const earX = x + dir * 2 * s;
    const earY = y - 8 * s;
    g.fillCircle(earX, earY, 5.2 * s);
    g.fillStyle(0x1a1a1a, alpha);
    g.fillCircle(earX + dir * 0.4 * s, earY + 0.4 * s, 2.3 * s);

    g.fillStyle(0x161616, alpha);
    g.fillCircle(x + dir * 8 * s, y - 1 * s, 1.7 * s);
    g.fillStyle(GOLD, alpha);
    g.fillCircle(x + dir * 13 * s, y + 1.5 * s, 1.7 * s);

    g.lineStyle(1.5, 0xd5d2cb, alpha);
    const step = Math.sin(phase * 2);
    g.beginPath();
    g.moveTo(x - dir * 6 * s, y + 6 * s);
    g.lineTo(x - dir * (6 + step * 3) * s, y + 11 * s);
    g.moveTo(x + dir * 5 * s, y + 6 * s);
    g.lineTo(x + dir * (5 - step * 3) * s, y + 11 * s);
    g.strokePath();
}

export function drawFarmer(g: Phaser.GameObjects.Graphics, x: number, footY: number, time: number) {
    const bob = Math.sin(time * 2.1) * 1.6;
    const y = footY + bob;
    g.lineStyle(2.5, GOLD, 1);
    g.beginPath();
    g.moveTo(x - 4, y - 48);
    g.lineTo(x - 16, y);
    g.moveTo(x + 4, y - 48);
    g.lineTo(x + 15, y);
    g.moveTo(x, y - 48);
    g.lineTo(x, y - 96);
    g.moveTo(x, y - 80);
    g.lineTo(x - 24, y - 66);
    g.moveTo(x, y - 80);
    g.lineTo(x + 22, y - 92);
    g.strokePath();
    g.strokeCircle(x, y - 110, 14);
    drawRat(g, x + 1, y - 132, 1, time * 3.2, 1.05, 1);
}

function brickAt(level: LevelDef, c: number, r: number): boolean {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    return level.rows[r][c] === '#';
}

export function drawLevelStructure(g: Phaser.GameObjects.Graphics, level: LevelDef, ox: number, oy: number) {
    g.fillStyle(0x000000, 1);
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const ch = level.rows[r][c];
            if (ch === '.' || ch === 'W' || ch === 'w' || ch === 'Z' || slideKind(ch)) continue;
            g.fillRect(ox + c * TILE, oy + r * TILE, TILE, TILE);
        }
    }

    const course = 12;
    const brick = 24;
    g.lineStyle(1, WHITE, 0.92);

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (!brickAt(level, c, r)) continue;
            const x = ox + c * TILE;
            const y = oy + r * TILE;
            for (let i = 0; i < 4; i++) {
                const y0 = y + i * course;
                if (i > 0) g.lineBetween(x, y0, x + TILE, y0);
                const globalCourse = r * 4 + i;
                if (globalCourse % 2 === 0) {
                    if (brickAt(level, c - 1, r)) g.lineBetween(x, y0, x, y0 + course);
                    g.lineBetween(x + brick, y0, x + brick, y0 + course);
                } else {
                    g.lineBetween(x + brick / 2, y0, x + brick / 2, y0 + course);
                    g.lineBetween(x + brick * 1.5, y0, x + brick * 1.5, y0 + course);
                }
            }
        }
    }

    g.lineStyle(2.5, WHITE, 1);
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (!brickAt(level, c, r)) continue;
            const x = ox + c * TILE;
            const y = oy + r * TILE;
            if (!brickAt(level, c, r - 1)) g.lineBetween(x, y, x + TILE, y);
            if (!brickAt(level, c, r + 1)) g.lineBetween(x, y + TILE, x + TILE, y + TILE);
            if (!brickAt(level, c - 1, r)) g.lineBetween(x, y, x, y + TILE);
            if (!brickAt(level, c + 1, r)) g.lineBetween(x + TILE, y, x + TILE, y + TILE);
        }
    }

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const ch = level.rows[r][c];
            if (ch === 'X') drawSpikes(g, ox, oy, c, r);
            if (ch === 'H') drawHole(g, ox, oy, c, r, 1);
            if (ch === 'h') drawHole(g, ox, oy, c, r, -1);
        }
    }

<<<<<<< HEAD
    const goal = goalBounds(level);
    if (goal) drawMachine(g, ox, oy, goal.c0, goal.r0, goal.c1, goal.r1, goal.face, 0.5);
}

export function goalBounds(level: LevelDef): { c0: number; r0: number; c1: number; r1: number; face: Dir } | null {
    let c0 = COLS;
    let r0 = ROWS;
    let c1 = -1;
    let r1 = -1;
    let face: Dir = 1;
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const ch = level.rows[r][c];
            if (ch !== 'G' && ch !== 'g') continue;
            c0 = Math.min(c0, c);
            r0 = Math.min(r0, r);
            c1 = Math.max(c1, c);
            r1 = Math.max(r1, r);
            if (ch === 'g') face = -1;
        }
    }
    if (c1 < 0) return null;
    return { c0, r0, c1, r1, face };
=======
    for (const goal of goalCages(level)) drawMachine(g, ox, oy, goal.c0, goal.r0, goal.c1, goal.r1, goal.face, 0.5);
}

/**
 * Every cage on the board: each run of touching cage cells is one cage. A level may have two
 * (a rat sent the other way has a cage of its own), so never one box around all of them.
 */
export function goalCages(level: LevelDef): Array<{ c0: number; r0: number; c1: number; r1: number; face: Dir }> {
    const isCage = (c: number, r: number) => r >= 0 && r < ROWS && c >= 0 && c < COLS && (level.rows[r][c] === 'G' || level.rows[r][c] === 'g');
    const seen = new Set<string>();
    const cages: Array<{ c0: number; r0: number; c1: number; r1: number; face: Dir }> = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (!isCage(c, r) || seen.has(`${c},${r}`)) continue;
            const cage = { c0: c, r0: r, c1: c, r1: r, face: 1 as Dir };
            const stack: Array<[number, number]> = [[c, r]];
            seen.add(`${c},${r}`);
            while (stack.length > 0) {
                const [x, y] = stack.pop()!;
                cage.c0 = Math.min(cage.c0, x);
                cage.c1 = Math.max(cage.c1, x);
                cage.r0 = Math.min(cage.r0, y);
                cage.r1 = Math.max(cage.r1, y);
                if (level.rows[y][x] === 'g') cage.face = -1;
                for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as Array<[number, number]>) {
                    if (!isCage(nx, ny) || seen.has(`${nx},${ny}`)) continue;
                    seen.add(`${nx},${ny}`);
                    stack.push([nx, ny]);
                }
            }
            // The door goes on the side the rats can come from: against a wall on one side and open
            // on the other, the open side wins whatever letter the map used.
            const wall = (x: number) => x < 0 || x >= COLS || level.rows[cage.r1][x] === '#';
            const leftOpen = !wall(cage.c0 - 1);
            const rightOpen = !wall(cage.c1 + 1);
            if (leftOpen !== rightOpen) cage.face = leftOpen ? 1 : -1;
            cages.push(cage);
        }
    }
    return cages;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
}

export function drawMachine(
    g: Phaser.GameObjects.Graphics,
    ox: number,
    oy: number,
    c0: number,
    r0: number,
    c1: number,
    r1: number,
    face: Dir,
    glow: number,
) {
    const x = ox + c0 * TILE;
    const w = (c1 - c0 + 1) * TILE;
    const top = oy + r0 * TILE + 10;
    const bottom = oy + (r1 + 1) * TILE - 3;
    const boxL = x + 6;
    const boxR = x + w - 6;
    const hinge = face === 1 ? boxL : boxR;
    const far = face === 1 ? boxR : boxL;

    g.lineStyle(2, WHITE, 1);
    g.strokeRect(boxL, top, boxR - boxL, bottom - top);

    const inner = hinge + face * 16;
    const bar0 = Math.min(inner, far);
    const bar1 = Math.max(inner, far);
    const bars = 3;
    for (let i = 0; i <= bars; i++) {
        const bx = bar0 + ((bar1 - bar0) * i) / bars;
        g.lineBetween(bx, top, bx, bottom);
    }

    g.lineStyle(2, GOLD, 1);
    g.beginPath();
    g.moveTo(hinge, top);
    g.lineTo(hinge - face * 22, top + 12);
    g.lineTo(hinge - face * 20, bottom);
    g.lineTo(hinge, bottom);
    g.strokePath();

    const cx = far - face * 14;
    const cy = bottom - 11;
    g.fillStyle(GOLD, 0.35 + glow * 0.65);
    g.fillTriangle(cx - face * 6, cy + 5, cx + face * 7, cy + 5, cx + face * 1, cy - 7);
    g.lineStyle(1.5, GOLD, 1);
    g.strokeTriangle(cx - face * 6, cy + 5, cx + face * 7, cy + 5, cx + face * 1, cy - 7);
    g.fillStyle(0x000000, 1);
    g.fillCircle(cx, cy, 1.4);
    g.fillCircle(cx + face * 3, cy + 2.5, 1);
}

export function drawSpikes(g: Phaser.GameObjects.Graphics, ox: number, oy: number, c: number, r: number) {
    const x = ox + c * TILE;
    const y = oy + r * TILE;
    g.lineStyle(2, WHITE, 1);
    const n = 3;
    const w = TILE / n;
    for (let i = 0; i < n; i++) {
        const x0 = x + i * w;
        g.strokeTriangle(x0 + 3, y + TILE - 6, x0 + w / 2, y + 10, x0 + w - 3, y + TILE - 6);
    }
}

export function drawHole(g: Phaser.GameObjects.Graphics, ox: number, oy: number, c: number, r: number, dir: Dir) {
    const floorY = oy + (r + 1) * TILE - 1;
    const mouthX = ox + c * TILE + (dir === 1 ? 4 : TILE - 4);
    const radius = 17;

    g.fillStyle(0x000000, 1);
    g.beginPath();
    g.arc(mouthX, floorY, radius, Math.PI, 0, true);
    g.closePath();
    g.fillPath();

    g.lineStyle(2, WHITE, 1);
    g.beginPath();
    g.arc(mouthX, floorY, radius, Math.PI, 0, true);
    g.strokePath();

    g.lineStyle(1.5, WHITE, 0.75);
    g.beginPath();
    g.arc(mouthX - dir * 5, floorY, 9, Math.PI, 0, true);
    g.strokePath();
}

export function drawShaft(
    g: Phaser.GameObjects.Graphics,
    ox: number,
    oy: number,
    c0: number,
    c1: number,
    home: number,
    seal: number,
) {
    const x = ox + c0 * TILE + 4;
    const y = oy + home * TILE + 4;
    const w = (c1 - c0 + 1) * TILE - 8;
    const h = (seal - home + 1) * TILE - 8;
    g.lineStyle(1, WHITE, 0.28);
    g.strokeRect(x, y, w, h);
}

export function drawSlab(
    g: Phaser.GameObjects.Graphics,
    ox: number,
    oy: number,
    c0: number,
    c1: number,
    top: number,
    height: number,
    slide: number,
) {
    const x = ox + c0 * TILE;
    const y = oy + (top + slide) * TILE;
    const w = (c1 - c0 + 1) * TILE;
    const h = height * TILE;
    g.fillStyle(0x000000, 1);
    g.fillRect(x + 1, y + 1, w - 2, h - 2);

    g.lineStyle(1, WHITE, 0.9);
    const course = 12;
    for (let i = 1; i * course < h; i++) {
        const y0 = y + i * course;
        g.lineBetween(x + 3, y0, x + w - 3, y0);
        const shift = i % 2 === 0 ? 0 : 12;
        const yTop = Math.max(y0 - course, y + 2);
        const yBot = Math.min(y0, y + h - 3);
        for (let bx = 24 + shift; bx < w - 6; bx += 24) {
            if (yBot > yTop) g.lineBetween(x + bx, yTop, x + bx, yBot);
        }
    }

    g.lineStyle(2.5, WHITE, 1);
    g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.lineStyle(2.5, GOLD, 1);
    g.lineBetween(x + 4, y + h - 2, x + w - 4, y + h - 2);
}

function slideArrow(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    dc: number,
    dr: number,
    alpha: number,
) {
    const cx = x + TILE / 2;
    const cy = y + TILE / 2;
    const tipX = cx + dc * 10;
    const tipY = cy + dr * 10;
    const backX = cx - dc * 6;
    const backY = cy - dr * 6;
    const px = -dr * 7;
    const py = dc * 7;
    g.lineStyle(2, GOLD, alpha);
    g.lineBetween(tipX, tipY, backX + px, backY + py);
    g.lineBetween(tipX, tipY, backX - px, backY - py);
}

/** Faint socket left where a sliding brick started. */
export function drawSlideMark(
    g: Phaser.GameObjects.Graphics,
    ox: number,
    oy: number,
    c: number,
    r: number,
    dc: number,
    dr: number,
) {
    const x = ox + c * TILE;
    const y = oy + r * TILE;
    g.lineStyle(1, GOLD, 0.4);
    g.strokeRect(x + 10, y + 10, TILE - 20, TILE - 20);
    slideArrow(g, x, y, dc, dr, 0.45);
}

/** One cell of a brick that slides into an oncoming rat. `c` and `r` may be fractional. */
export function drawSlide(
    g: Phaser.GameObjects.Graphics,
    ox: number,
    oy: number,
    c: number,
    r: number,
    dc: number,
    dr: number,
    flee = false,
) {
    const x = ox + c * TILE;
    const y = oy + r * TILE;
    g.fillStyle(flee ? WHITE : GOLD, 1);
    g.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
    g.fillStyle(0x000000, 1);
    g.fillRect(x + 5, y + 5, TILE - 10, TILE - 10);
    g.lineStyle(1.5, WHITE, 1);
    g.lineBetween(x + 8, y + 20, x + TILE - 8, y + 20);
    g.lineBetween(x + 8, y + 34, x + TILE - 8, y + 34);
    g.lineBetween(x + 22, y + 8, x + 22, y + 20);
    g.lineBetween(x + 12, y + 20, x + 12, y + 34);
    g.lineBetween(x + 34, y + 20, x + 34, y + 34);
    if (dc !== 0 || dr !== 0) slideArrow(g, x, y, dc, dr, 1);
}

/** Blade parked in the floor, then rising into the walk cell. `rise` is 0..1. */
export function drawSaw(
    g: Phaser.GameObjects.Graphics,
    ox: number,
    oy: number,
    c: number,
    r: number,
    rise: number,
    elapsed: number,
) {
    const cx = ox + c * TILE + TILE / 2;
    const floorTop = oy + (r + 1) * TILE;
    const radius = 18;
    const top = floorTop - 8 - rise * 36;
    const cy = top + radius;
    const spin = elapsed / (rise > 0.15 ? 60 : 150);
    const teeth = 7;

    g.lineStyle(2.5, WHITE, 1);
    g.beginPath();
    g.arc(cx, cy, radius, Math.PI, 0, true);
    g.strokePath();

    g.lineStyle(2, GOLD, 1);
    for (let i = 0; i < teeth; i++) {
        const turn = spin % Math.PI;
        const angle = Math.PI + ((i + turn) % teeth) / teeth * Math.PI;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        g.lineBetween(px, py, px + Math.cos(angle) * 7, py + Math.sin(angle) * 7);
    }

    g.lineStyle(2, WHITE, 0.85);
    g.lineBetween(cx - radius, floorTop - 1, cx + radius, floorTop - 1);
}

/** The cell where a плита props the wall. */
export function drawSocket(g: Phaser.GameObjects.Graphics, ox: number, oy: number, c: number, r: number) {
    const x = ox + c * TILE;
    const y = oy + r * TILE;
    const m = 10;
    g.lineStyle(1.5, GOLD, 0.9);
    g.lineBetween(x + m, y + m, x + m + 8, y + m);
    g.lineBetween(x + m, y + m, x + m, y + m + 8);
    g.lineBetween(x + TILE - m, y + TILE - m, x + TILE - m - 8, y + TILE - m);
    g.lineBetween(x + TILE - m, y + TILE - m, x + TILE - m, y + TILE - m - 8);
}

export function drawBlock(g: Phaser.GameObjects.Graphics, x: number, y: number, tile: number, alpha = 1) {
    const m = 8;
    g.lineStyle(2, GOLD, alpha);
    g.strokeRect(x + m, y + m, tile - m * 2, tile - m * 2);
    g.lineStyle(1.5, GOLD, alpha);
    g.beginPath();
    g.moveTo(x + m + 3, y + tile / 2);
    g.lineTo(x + tile - m - 3, y + tile / 2);
    g.moveTo(x + tile / 2, y + m + 3);
    g.lineTo(x + tile / 2, y + tile - m - 3);
    g.strokePath();
}

export function drawSpring(g: Phaser.GameObjects.Graphics, x: number, y: number, tile: number, dir: Dir, alpha = 1) {
    const cx = x + tile / 2;
    const base = y + tile - 10;
    g.lineStyle(2, GOLD, alpha);
    g.beginPath();
    g.moveTo(cx, base);
    const coils = 4;
    for (let i = 0; i < coils; i++) {
        const yy = base - (i + 1) * 7;
        const xx = cx + (i % 2 === 0 ? 8 : -8);
        g.lineTo(xx, yy);
    }
    g.strokePath();

    const ay = y + 14;
    g.beginPath();
    g.moveTo(cx - dir * 4, ay);
    g.lineTo(cx + dir * 8, ay);
    g.strokePath();
    g.fillStyle(GOLD, alpha);
    g.fillTriangle(cx + dir * 12, ay, cx + dir * 5, ay - 4, cx + dir * 5, ay + 4);
}

export function drawLadder(g: Phaser.GameObjects.Graphics, x: number, y: number, tile: number, alpha = 1) {
    const top = y + 8;
    const bottom = y + tile - 8;
    const left = x + 14;
    const right = x + tile - 14;
    g.lineStyle(2, GOLD, alpha);
    g.lineBetween(left, top, left, bottom);
    g.lineBetween(right, top, right, bottom);
    const rungs = 4;
    for (let i = 1; i <= rungs; i++) {
        const yy = top + ((bottom - top) * i) / (rungs + 1);
        g.lineBetween(left, yy, right, yy);
    }
    const ax = x + tile / 2;
    const ay = y + 12;
    g.lineBetween(ax - 6, ay + 6, ax, ay);
    g.lineBetween(ax, ay, ax + 6, ay + 6);
}

export function drawRamp(g: Phaser.GameObjects.Graphics, x: number, y: number, tile: number, dir: Dir, alpha = 1) {
    const lowX = dir === 1 ? x + 10 : x + tile - 10;
    const highX = dir === 1 ? x + tile - 10 : x + 10;
    const lowY = y + tile - 10;
    const highY = y + 12;
    g.lineStyle(2, GOLD, alpha);
    g.lineBetween(x + 8, lowY, x + tile - 8, lowY);
    g.lineBetween(lowX, lowY, highX, highY);
    g.lineBetween(highX, highY, highX, lowY);
    const ay = highY + 8;
    g.fillStyle(GOLD, alpha);
    g.fillTriangle(highX + dir * 8, ay, highX, ay - 4, highX, ay + 4);
}

export function drawFan(g: Phaser.GameObjects.Graphics, x: number, y: number, tile: number, dir: Dir, alpha = 1) {
    const cx = x + tile / 2 - dir * 4;
    const cy = y + tile / 2;
    g.lineStyle(2, GOLD, alpha);
    g.strokeCircle(cx, cy, 8);
    g.lineBetween(cx - 6, cy, cx + 6, cy);
    g.lineBetween(cx, cy - 6, cx, cy + 6);
    g.lineBetween(cx - 4, cy - 4, cx + 4, cy + 4);
    const ax = x + tile / 2 + dir * 8;
    const ay = y + tile / 2;
    g.lineBetween(ax - dir * 6, ay, ax, ay);
    g.fillStyle(GOLD, alpha);
    g.fillTriangle(ax + dir * 7, ay, ax, ay - 4, ax, ay + 4);
}

export function drawGate(g: Phaser.GameObjects.Graphics, x: number, y: number, tile: number, dir: Dir, alpha = 1) {
    const top = y + 10;
    const bottom = y + tile - 10;
    const left = x + 14;
    const right = x + tile - 14;
    g.lineStyle(2, GOLD, alpha);
    g.lineBetween(left, top, left, bottom);
    g.lineBetween(right, top, right, bottom);
    const cy = y + tile / 2;
    const tip = x + tile / 2 + dir * 8;
    const back = x + tile / 2 - dir * 4;
    g.lineBetween(back, cy - 7, tip, cy);
    g.lineBetween(tip, cy, back, cy + 7);
}

export function drawPiece(
    g: Phaser.GameObjects.Graphics,
    kind: 'block' | 'spring' | 'ladder' | 'ramp' | 'fan' | 'gate',
    x: number,
    y: number,
    tile: number,
    dir: Dir,
    alpha = 1,
) {
    if (kind === 'block') drawBlock(g, x, y, tile, alpha);
    else if (kind === 'spring') drawSpring(g, x, y, tile, dir, alpha);
    else if (kind === 'ladder') drawLadder(g, x, y, tile, alpha);
    else if (kind === 'ramp') drawRamp(g, x, y, tile, dir, alpha);
    else if (kind === 'fan') drawFan(g, x, y, tile, dir, alpha);
    else drawGate(g, x, y, tile, dir, alpha);
}

<<<<<<< HEAD
=======
/** Five-point star, filled gold when earned, a faint outline when not. */
export function drawStar(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, filled: boolean, alpha = 1) {
    const points: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const radius = i % 2 === 0 ? r : r * 0.45;
        points.push({ x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius });
    }
    if (filled) {
        g.fillStyle(GOLD, alpha);
        g.fillPoints(points as Phaser.Math.Vector2[], true);
    }
    g.lineStyle(1.5, GOLD, filled ? alpha : alpha * 0.45);
    g.strokePoints(points as Phaser.Math.Vector2[], true);
}

/**
 * A thrown-object arc for a launch path whose x moves one cell per step: a parabola through the
 * start, the highest interior point and the end. Returned as y for a given x, in the points' units.
 * Horizontal speed stays constant along a launch, so following this in time is a real throw:
 * steepest right after the push, slowing to the top, speeding up on the way down.
 */
export function launchArc(points: Array<[number, number]>): (x: number) => number {
    const first = points[0];
    const last = points[points.length - 1];
    if (points.length < 3 || first[0] === last[0]) {
        return (x) => first[1] + ((last[1] - first[1]) * (x - first[0])) / ((last[0] - first[0]) || 1);
    }
    // A launch moves one column a step, so the curve can pass through the middle of every cell the
    // rat really flies through. A single parabola through the top cell bulged past them, into the
    // brick of a low roof or a box beside the flight.
    const pts = [...points].sort((a, b) => a[0] - b[0]);
    const n = pts.length;
    for (let i = 1; i < n; i++) if (pts[i][0] === pts[i - 1][0]) return (x) => first[1] + ((last[1] - first[1]) * (x - first[0])) / (last[0] - first[0]);
    const lean = (i: number, j: number) => (pts[j][1] - pts[i][1]) / (pts[j][0] - pts[i][0]);
    const tangent = pts.map((_, i) => (i === 0 ? lean(0, 1) : i === n - 1 ? lean(n - 2, n - 1) : lean(i - 1, i + 1)));
    return (x) => {
        if (x <= pts[0][0]) return pts[0][1];
        if (x >= pts[n - 1][0]) return pts[n - 1][1];
        let i = 0;
        while (i < n - 2 && x > pts[i + 1][0]) i++;
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        const h = x1 - x0;
        const s = (x - x0) / h;
        const s2 = s * s;
        const s3 = s2 * s;
        return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * h * tangent[i] + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * h * tangent[i + 1];
    };
}

/** Height of a running rat's body above the floor it stands on. */
const RAT_BODY = 13;
const LIGHT_GAP = 20;
const LIGHT_SPEED = 0.05;
const ARROW_SIZE = 8;
/** Lights fade out over this distance before the arrowhead, so none ever sits on it. */
const LIGHT_FADE_OUT = 26;
/** A rat this close to the path counts as riding it. */
const RIDER_REACH = 30;
/** Lights up to this far ahead of a riding rat are hidden under its body, then fade back in. */
const RIDER_CLEAR = 18;
const RIDER_FADE = 22;

/**
 * Where a launcher sends a rat: golden lights running along a smooth curve from the
 * piece to its landing cell, ending in an arrowhead. `alpha` below 1 draws it faint.
 */
export function drawGlowPath(
    g: Phaser.GameObjects.Graphics,
    fromC: number,
    fromR: number,
    cells: Array<[number, number]>,
    ox: number,
    oy: number,
    elapsed: number,
    alpha = 1,
    startLift = 0,
    riders: Array<{ x: number; y: number }> = [],
) {
    if (cells.length === 0) return;
    // Drawn at the height of a rat's body (its feet are on the cell floor), so the rat flies along the lights.
    const centre = (c: number, r: number) => ({ x: ox + c * TILE + TILE / 2, y: oy + (r + 1) * TILE - RAT_BODY });
    // The same throw the rat flies (board-view drawRat): a curve through its cells, then to pixels.
    const arc = launchArc([[fromC, fromR - startLift / TILE], ...cells]);
    const endC = cells[cells.length - 1][0];
    const samples = Math.max(8, Math.abs(endC - fromC) * 12);
    const path = Array.from({ length: samples + 1 }, (_, i) => {
        const c = fromC + ((endC - fromC) * i) / samples;
        return centre(c, arc(c));
    });
    const acc = [0];
    for (let i = 1; i < path.length; i++) acc.push(acc[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
    const total = acc[acc.length - 1];
    const at = (d: number) => {
        let i = 1;
        while (i < acc.length - 1 && acc[i] < d) i++;
        const seg = acc[i] - acc[i - 1] || 1;
        const t = (d - acc[i - 1]) / seg;
        const a = path[i - 1];
        const b = path[i];
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
    };

    // A rat flying this path "collects" the lights: those it has passed or is passing go dark.
    let reached = -Infinity;
    for (const rider of riders) {
        let best = Infinity;
        let at = 0;
        for (let i = 0; i < path.length; i++) {
            const gap = Math.hypot(path[i].x - rider.x, path[i].y - rider.y);
            if (gap < best) {
                best = gap;
                at = acc[i];
            }
        }
        if (best < RIDER_REACH) reached = Math.max(reached, at);
    }

    const stop = total - ARROW_SIZE * 1.4;
    const shift = (elapsed * LIGHT_SPEED) % LIGHT_GAP;
    for (let d = shift; d < stop; d += LIGHT_GAP) {
        const collected = Math.max(0, Math.min(1, (d - reached - RIDER_CLEAR) / RIDER_FADE));
        const fade = Math.min(1, d / 24, (stop - d) / LIGHT_FADE_OUT, collected);
        if (fade <= 0.02) continue;
        const p = at(d);
        const a = alpha * fade;
        g.fillStyle(GOLD, 0.16 * a);
        g.fillCircle(p.x, p.y, 7.5);
        g.fillStyle(GOLD, 0.4 * a);
        g.fillCircle(p.x, p.y, 4.2);
        g.fillStyle(0xfff0c0, 0.95 * a);
        g.fillCircle(p.x, p.y, 2.2);
    }

    // The arrowhead marks where the rat lands; while one is on its way it would fly through it.
    if (riders.length > 0) return;
    const tip = at(total);
    const cos = Math.cos(tip.angle);
    const sin = Math.sin(tip.angle);
    const point = (fx: number, fy: number) => ({ x: tip.x + fx * cos - fy * sin, y: tip.y + fx * sin + fy * cos });
    const head = [point(ARROW_SIZE, 0), point(-ARROW_SIZE * 0.7, -ARROW_SIZE * 0.75), point(-ARROW_SIZE * 0.35, 0), point(-ARROW_SIZE * 0.7, ARROW_SIZE * 0.75)];
    g.fillStyle(GOLD, 0.95 * alpha);
    g.fillPoints(head as Phaser.Math.Vector2[], true);
    g.lineStyle(1.5, 0x5a3a10, 0.9 * alpha);
    g.strokePoints(head as Phaser.Math.Vector2[], true);
}

>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
export function drawArc(
    g: Phaser.GameObjects.Graphics,
    cells: Array<[number, number]>,
    ox: number,
    oy: number,
    alpha = 1,
) {
    if (cells.length === 0) return;
    g.lineStyle(1.5, GOLD, alpha);
    g.beginPath();
    cells.forEach(([c, r], index) => {
        const x = ox + c * TILE + TILE / 2;
        const y = oy + r * TILE + TILE / 2;
        if (index === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
    });
    g.strokePath();
    g.fillStyle(GOLD, alpha);
    for (const [c, r] of cells) {
        g.fillCircle(ox + c * TILE + TILE / 2, oy + r * TILE + TILE / 2, 3.2);
    }
}
