import * as Phaser from 'phaser';
import type { HatId } from './wallet';

/**
 * Hats for the rats, drawn in code over the rat's head. `x`,`y` is the rat's body (as BoardView
 * returns it), `dir` the way it faces, `k` the scale (1 on the board).
 */
export function drawHat(g: Phaser.GameObjects.Graphics, id: HatId, x: number, y: number, dir: 1 | -1, k = 1) {
    const hx = x + dir * 13 * k;
    const hy = y - 9 * k;
    const s = (v: number) => v * k;
    const outline = 0x2a170a;
    switch (id) {
        case 'cap':
            g.fillStyle(outline, 1);
            g.fillEllipse(hx, hy, s(16), s(10));
            g.fillStyle(0xc0392b, 1);
            g.fillEllipse(hx, hy, s(14), s(8));
            g.fillStyle(outline, 1);
            g.fillRect(hx + dir * s(3), hy + s(1), dir * s(9), s(3));
            g.fillStyle(0xe8e0d0, 1);
            g.fillCircle(hx, hy - s(4), s(1.6));
            break;
        case 'bow':
            g.fillStyle(outline, 1);
            g.fillTriangle(hx, hy, hx - s(8), hy - s(5), hx - s(8), hy + s(5));
            g.fillTriangle(hx, hy, hx + s(8), hy - s(5), hx + s(8), hy + s(5));
            g.fillStyle(0xff7eb6, 1);
            g.fillTriangle(hx, hy, hx - s(6.5), hy - s(3.5), hx - s(6.5), hy + s(3.5));
            g.fillTriangle(hx, hy, hx + s(6.5), hy - s(3.5), hx + s(6.5), hy + s(3.5));
            g.fillStyle(0xd94c8a, 1);
            g.fillCircle(hx, hy, s(2.2));
            break;
        case 'flower':
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                g.fillStyle(outline, 1);
                g.fillCircle(hx + Math.cos(a) * s(4.5), hy - s(2) + Math.sin(a) * s(4.5), s(3.4));
            }
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                g.fillStyle(0xffffff, 1);
                g.fillCircle(hx + Math.cos(a) * s(4.5), hy - s(2) + Math.sin(a) * s(4.5), s(2.6));
            }
            g.fillStyle(0xf2c12e, 1);
            g.fillCircle(hx, hy - s(2), s(2.6));
            break;
        case 'chef':
            g.fillStyle(outline, 1);
            g.fillRect(hx - s(7), hy - s(4), s(14), s(7));
            g.fillCircle(hx - s(4), hy - s(8), s(5));
            g.fillCircle(hx + s(4), hy - s(8), s(5));
            g.fillCircle(hx, hy - s(11), s(5));
            g.fillStyle(0xf6f3ec, 1);
            g.fillRect(hx - s(6), hy - s(3), s(12), s(5));
            g.fillCircle(hx - s(4), hy - s(8), s(4));
            g.fillCircle(hx + s(4), hy - s(8), s(4));
            g.fillCircle(hx, hy - s(11), s(4));
            break;
        case 'helmet':
            g.fillStyle(outline, 1);
            g.slice(hx, hy + s(2), s(9), Math.PI, 0, false);
            g.fillPath();
            g.fillRect(hx - s(11), hy + s(1), s(22), s(3));
            g.fillStyle(0xe3b23c, 1);
            g.slice(hx, hy + s(2), s(7.5), Math.PI, 0, false);
            g.fillPath();
            g.fillStyle(0xfff3b0, 1);
            g.fillCircle(hx + dir * s(2), hy - s(2), s(2.4));
            break;
        case 'pirate':
            g.fillStyle(outline, 1);
            g.fillTriangle(hx - s(12), hy + s(2), hx + s(12), hy + s(2), hx, hy - s(10));
            g.fillStyle(0x1b1b24, 1);
            g.fillTriangle(hx - s(10), hy + s(1), hx + s(10), hy + s(1), hx, hy - s(8));
            g.fillStyle(0xe3b23c, 1);
            g.fillRect(hx - s(10), hy, s(20), s(1.5));
            g.fillStyle(0xffffff, 1);
            g.fillCircle(hx, hy - s(3), s(1.8));
            break;
        case 'crown':
            g.fillStyle(outline, 1);
            g.fillRect(hx - s(9), hy - s(2), s(18), s(6));
            g.fillTriangle(hx - s(9), hy - s(1), hx - s(5), hy - s(1), hx - s(8), hy - s(10));
            g.fillTriangle(hx - s(3), hy - s(1), hx + s(3), hy - s(1), hx, hy - s(12));
            g.fillTriangle(hx + s(5), hy - s(1), hx + s(9), hy - s(1), hx + s(8), hy - s(10));
            g.fillStyle(0xf2c12e, 1);
            g.fillRect(hx - s(8), hy - s(1), s(16), s(4));
            g.fillTriangle(hx - s(8), hy, hx - s(5.5), hy, hx - s(7.5), hy - s(8));
            g.fillTriangle(hx - s(2), hy, hx + s(2), hy, hx, hy - s(10));
            g.fillTriangle(hx + s(5.5), hy, hx + s(8), hy, hx + s(7.5), hy - s(8));
            g.fillStyle(0xd9534f, 1);
            g.fillCircle(hx, hy + s(1), s(1.6));
            break;
    }
}
