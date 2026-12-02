import * as Phaser from 'phaser';
import { ATLAS } from './assets';

/**
 * Stand-in pictures for the new player pieces (hay, plank, catapult, lantern) until painted
 * ones are in the atlas. Each is a 96x96 texture named like its
 * atlas frame would be, so the sprite pools pick them up the same way.
 */
type Painter = (g: CanvasRenderingContext2D) => void;

const OUTLINE = '#2a170a';
const GOLD = '#e3b23c';

const PAINTERS: Record<string, Painter> = {
    'tool-hay': (g) => {
        g.fillStyle = OUTLINE;
        roundRect(g, 10, 30, 76, 58, 18);
        g.fill();
        g.fillStyle = '#d6ad4f';
        roundRect(g, 14, 34, 68, 50, 15);
        g.fill();
        g.strokeStyle = '#9c7a34';
        g.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
            g.beginPath();
            g.moveTo(18 + i * 4.6, 38);
            g.lineTo(16 + i * 4.6 + Math.sin(i) * 3, 80);
            g.stroke();
        }
        g.fillStyle = GOLD;
        g.fillRect(30, 34, 7, 50);
        g.fillRect(59, 34, 7, 50);
        g.fillStyle = OUTLINE;
        g.beginPath();
        g.moveTo(48, 26);
        g.lineTo(40, 14);
        g.lineTo(56, 14);
        g.fill();
        g.fillStyle = GOLD;
        g.beginPath();
        g.moveTo(48, 23);
        g.lineTo(43, 16);
        g.lineTo(53, 16);
        g.fill();
    },
    'tool-plank': (g) => {
        g.fillStyle = OUTLINE;
        roundRect(g, 4, 62, 88, 24, 5);
        g.fill();
        g.fillStyle = '#a4703a';
        roundRect(g, 7, 65, 82, 17, 4);
        g.fill();
        g.fillStyle = '#d9a466';
        g.fillRect(9, 66, 78, 3);
        g.fillStyle = GOLD;
        g.fillRect(12, 64, 8, 20);
        g.fillRect(76, 64, 8, 20);
        g.fillStyle = OUTLINE;
        g.beginPath();
        g.moveTo(48, 66);
        g.lineTo(54, 73);
        g.lineTo(48, 80);
        g.lineTo(42, 73);
        g.fill();
        g.fillStyle = GOLD;
        g.beginPath();
        g.moveTo(48, 69);
        g.lineTo(51, 73);
        g.lineTo(48, 77);
        g.lineTo(45, 73);
        g.fill();
    },
    'tool-catapult': (g) => {
        g.fillStyle = OUTLINE;
        g.fillRect(14, 76, 68, 14);
        g.fillStyle = '#8a5a2e';
        g.fillRect(17, 79, 62, 8);
        g.fillStyle = OUTLINE;
        g.beginPath();
        g.moveTo(36, 78);
        g.lineTo(60, 78);
        g.lineTo(48, 50);
        g.fill();
        g.strokeStyle = OUTLINE;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(70, 66);
        g.lineTo(18, 50);
        g.stroke();
        g.strokeStyle = '#a4703a';
        g.lineWidth = 5;
        g.stroke();
        g.fillStyle = OUTLINE;
        g.beginPath();
        g.ellipse(16, 47, 12, 7, -0.3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = GOLD;
        g.beginPath();
        g.ellipse(16, 46, 8, 4, -0.3, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = GOLD;
        g.lineWidth = 5;
        g.beginPath();
        g.arc(52, 40, 30, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
        g.fillStyle = GOLD;
        g.beginPath();
        g.moveTo(80, 28);
        g.lineTo(70, 22);
        g.lineTo(72, 36);
        g.fill();
    },
    'tool-lantern': (g) => {
        g.fillStyle = OUTLINE;
        g.fillRect(28, 82, 40, 8);
        g.fillRect(32, 30, 32, 6);
        g.lineWidth = 4;
        g.strokeStyle = OUTLINE;
        g.beginPath();
        g.arc(48, 24, 9, Math.PI, 0);
        g.stroke();
        g.fillStyle = 'rgba(255, 196, 96, 0.85)';
        g.fillRect(33, 36, 30, 46);
        g.strokeStyle = GOLD;
        g.lineWidth = 3;
        g.strokeRect(33, 36, 30, 46);
        g.beginPath();
        g.moveTo(48, 36);
        g.lineTo(48, 82);
        g.stroke();
        g.fillStyle = '#fff3c4';
        g.beginPath();
        g.ellipse(48, 62, 6, 12, 0, 0, Math.PI * 2);
        g.fill();
    },
};

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
}

/** Make the stand-ins for any piece picture the atlas does not have yet. Safe to call more than once. */
export function makePlaceholderArt(scene: Phaser.Scene) {
    const atlas = scene.textures.exists(ATLAS) ? scene.textures.get(ATLAS) : null;
    for (const [key, paint] of Object.entries(PAINTERS)) {
        if (atlas?.has(key) || scene.textures.exists(key)) continue;
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        paint(ctx);
        scene.textures.addCanvas(key, canvas);
    }
}
