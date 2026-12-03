import * as Phaser from 'phaser';
import { ATLAS } from './assets';
import { PIECE_FRAME } from './board-view';
import type { Item } from './logic';
import { COLS, ORIGIN_X, ORIGIN_Y, ROWS, TILE } from './theme';
import { noise, smooth } from './trap-paint';
import type { DrawCtx } from './trap-view';
import { TRAP_TIMING } from './traps';

/** Drawing for the machines set: belt, scales, magnet, noise, bait, crow, rusty spring, mirror, cage clock. */

/** Share of the lift bridge picture's height from its top down to the hand rope at the middle. */
const BRIDGE_SAG = 0.5;

const cellX = (c: number) => ORIGIN_X + c * TILE;
const cellY = (r: number) => ORIGIN_Y + r * TILE;
const GOLD = 0xe3b23c;
/** The belt's painted strip, game pixels tall, and the strips made for each scene's belt cells. */
const BELT_H = 12;
const beltStrips = new WeakMap<Phaser.Scene, Map<string, Phaser.GameObjects.TileSprite>>();

/** A loose picture of a piece (carried off by the crow, dropped by the magnet), made once and reused. */
function propImage(d: DrawCtx, key: string, kind: Item['kind']): Phaser.GameObjects.Image {
    let image = d.view.props.get(key);
    if (!image) {
        const frame = kind === 'spring' ? 'spring-0' : PIECE_FRAME[kind];
        image = d.scene.textures.get(ATLAS).has(frame) ? d.scene.add.image(0, 0, ATLAS, frame) : d.scene.add.image(0, 0, frame);
        image.setOrigin(0.5, 1).setDepth(4.15);
        image.setScale(Math.min((TILE - 8) / image.frame.realWidth, (TILE - 8) / image.frame.realHeight));
        d.view.props.set(key, image);
    }
    return image;
}

export function drawMachines(d: DrawCtx) {
    const { traps, world, o, top: t } = d;

    // Belt: dark rubber over rollers, ribs running its way.
    if (traps.belt.length > 0 && traps.config.belt) {
        const dir = traps.config.belt.dir;
        // The painted rubber, one repeat a cell, scrolled the way the belt runs.
        const painted = d.scene.textures.get(ATLAS).has('belt-strip');
        if (painted) {
            let strips = beltStrips.get(d.scene);
            if (!strips) {
                strips = new Map();
                beltStrips.set(d.scene, strips);
            }
            for (const [c, r] of traps.belt) {
                const key = `${c},${r}`;
                let strip = strips.get(key);
                if (!strip || !strip.active) {
                    strip = d.scene.add.tileSprite(cellX(c), cellY(r) - 3, TILE, BELT_H, ATLAS, 'belt-strip').setOrigin(0, 0).setDepth(o.depth);
                    strip.setTileScale(BELT_H / strip.frame.realHeight);
                    strips.set(key, strip);
                }
                strip.tilePositionX = -((d.real / 12) * dir) * (strip.frame.realHeight / BELT_H);
            }
        }
        for (const [c, r] of painted ? [] : traps.belt) {
            const x0 = cellX(c);
            const y = cellY(r);
            o.fillStyle(0x1a1512, 1);
            o.fillRect(x0, y - 2, TILE, 12);
            const shift = ((((d.real / 12) * dir) % 12) + 12) % 12;
            o.fillStyle(0x4a403a, 1);
            for (let x = x0 - 12 + shift; x < x0 + TILE; x += 12) if (x > x0 - 2 && x < x0 + TILE - 4) o.fillRect(x, y, 5, 7);
            o.fillStyle(0x6d6258, 1);
            o.fillCircle(x0 + 12, y + 4, 3);
            o.fillCircle(x0 + 36, y + 4, 3);
        }
        const [c0, r0] = traps.belt[dir === -1 ? 0 : traps.belt.length - 1];
        const ax = cellX(c0) + (dir === -1 ? 6 : TILE - 6);
        o.fillStyle(GOLD, 0.7);
        o.fillTriangle(ax, cellY(r0) + 15, ax - dir * 8, cellY(r0) + 11, ax - dir * 8, cellY(r0) + 19);
    }

    const scales = traps.scales;
    if (scales) {
        const [pc, pr] = scales.pan;
        const px = cellX(pc) + TILE / 2;
        const py = cellY(pr) + 6 + 10 * smooth(scales.k);
        const pulleyY = ORIGIN_Y + 1.2 * TILE;
        const bx0 = cellX(Math.min(...scales.bridge.map(([c]) => c)));
        const bx1 = cellX(Math.max(...scales.bridge.map(([c]) => c)) + 1);
        const by = cellY(scales.bridge[0][1]) + (1 - smooth(scales.k)) * 1.6 * TILE;
        const mid = (bx0 + bx1) / 2;
        const pan = d.art.put('under', 'scales-pan', px, py + 6, 46);
        const bridge = d.art.put('under', 'lift-bridge', mid, by - 2, bx1 - bx0 + 8, 0.5, 0.78);
        const ring = py + 6 - pan.displayHeight + 3;
        // The bridge sags: in its middle the hand rope runs half the picture lower than its posts' tops.
        const ropeTop = by - 2 - bridge.displayHeight * (0.78 - BRIDGE_SAG);
        o.lineStyle(1.5, 0x9a8b7b, 0.9);
        o.lineBetween(px, ring, px, pulleyY);
        o.lineBetween(px, pulleyY, mid, pulleyY);
        o.lineBetween(mid, pulleyY, mid, ropeTop);
        for (const x of [px, mid]) d.art.put('under', 'pulley', x, pulleyY, 24, 0.5, 0.62);
    }

    const magnet = traps.magnet;
    if (magnet) {
        const mx = cellX(magnet.c) + TILE / 2;
        const my = cellY(magnet.r) + TILE / 2;
        const image = d.art.put('under', 'magnet', mx, my + 9, 34, 0.5, 0.88);
        o.lineStyle(2, 0x7d7064, 1);
        o.lineBetween(mx, ORIGIN_Y, mx, my + 9 - image.displayHeight * 0.88 + 2);
        if (world.running) {
            for (let i = 0; i < 3; i++) {
                const k = (d.real / 600 + i / 3) % 1;
                o.lineStyle(1.5, 0xe8e0d4, 0.5 * (1 - k));
                o.strokeEllipse(mx, my + 10 + k * 20, 20 + k * 40, 6 + k * 10);
            }
        }
        magnet.dropped.forEach((drop, i) => {
            const image = propImage(d, `drop-${i}`, drop.kind);
            const s = (d.now - drop.at) / 1000;
            const y = cellY(drop.r + 1) + 0.5 * 1400 * s * s;
            image.setVisible(y < cellY(ROWS) + 60).setFlipX(drop.dir === -1).setPosition(cellX(drop.c) + TILE / 2, y);
        });
    }

    const noiseState = traps.noise;
    if (noiseState) {
        const shake = noiseState.level >= noiseState.limit - 1 && !noiseState.fallen ? Math.sin(d.real / 25) * 1.2 : 0;
        for (const [c, r] of noiseState.rocks) {
            const x = cellX(c);
            if (!noiseState.fallen) {
                // The cracked beam with its two hanging stones, shaking when one more bang will bring it down.
                d.art.put('under', 'ceiling-rocks', x + TILE / 2 + shake, cellY(r - 1) - 6, TILE + 4, 0.5, 0);
            } else {
                const y = cellY(r);
                o.fillStyle(0x4a3a30, 1);
                o.fillRoundedRect(x + 2, y + 10, TILE - 4, TILE - 10, 8);
                o.fillStyle(0x7a6656, 1);
                o.fillRoundedRect(x + 6, y + 13, TILE - 16, 10, 5);
            }
        }
        // The meter's lamps light up one per bang.
        const [rc, rr] = noiseState.rocks[0] ?? [0, 1];
        const mx = cellX(rc) + 4;
        const my = cellY(rr - 2) + 10;
        const meter = d.art.put('over', 'noise-meter', mx, my, 52, 0.5, 0.5);
        const step = meter.displayWidth * 0.27;
        for (let i = 0; i < Math.min(noiseState.level, 3); i++) {
            const lx = mx + (i - 1) * step;
            t.fillStyle(0xd9534f, 0.35);
            t.fillCircle(lx, my, 8);
            t.fillStyle(0xff6b5a, 1);
            t.fillCircle(lx, my, 5);
            t.fillStyle(0xffd0c4, 0.9);
            t.fillCircle(lx - 1.5, my - 1.5, 1.6);
        }
    }

    const bait = traps.bait;
    if (bait && (!bait.eaten || d.now - bait.at < 300)) {
        const a = bait.eaten ? 1 - (d.now - bait.at) / 300 : 1;
        d.art.put('under', 'bait-cheese', cellX(bait.c) + TILE / 2, cellY(bait.r + 1) + 1, 32).setAlpha(a);
    }

    const crow = traps.crow;
    if (crow) {
        const home = { x: cellX(crow.c) + TILE / 2, y: cellY(crow.r + 1) };
        let pos = home;
        let flying = false;
        let left = false;
        if (crow.state === 'fly' && crow.target) {
            const k = Math.min(1, (d.now - crow.at) / TRAP_TIMING.crowSwoop);
            const to = { x: cellX(crow.target.c) + TILE / 2, y: cellY(crow.target.r) + TILE * 0.6 };
            pos = { x: home.x + (to.x - home.x) * k, y: home.y + (to.y - home.y) * k - Math.sin(k * Math.PI) * 40 };
            flying = true;
            left = to.x < home.x;
        } else if (crow.state === 'away' && crow.target) {
            const k = (d.now - crow.at) / 900;
            const from = { x: cellX(crow.target.c) + TILE / 2, y: cellY(crow.target.r) + TILE * 0.6 };
            pos = { x: from.x + k * 700, y: from.y - k * 500 };
            flying = true;
            const image = propImage(d, 'crow-loot', crow.target.item.kind);
            image.setVisible(pos.y > -50).setPosition(pos.x, pos.y + 30);
        }
        if (pos.y > -50) {
            const image = d.art.put('over', flying ? 'crow-fly' : 'crow-perch', pos.x, pos.y + (flying ? 6 : 2), 40).setFlipX(left);
            if (flying) image.setScale(image.scaleX, image.scaleY * (1 + Math.sin(d.real / 40) * 0.08));
            else if (d.real % 2000 < 160) {
                t.fillStyle(0xffffff, 0.9);
                t.fillCircle(pos.x - 9, pos.y - 25, 1.8);
            }
        }
    }

    const rusty = traps.rusty;
    if (rusty) {
        const x = cellX(rusty.c);
        const y = cellY(rusty.r);
        if (world.items[rusty.r][rusty.c]) {
            for (let i = 0; i < 7; i++) {
                t.fillStyle(0x9a4f22, 0.85);
                t.fillCircle(x + 12 + noise(i) * 24, y + 18 + noise(i + 20) * 26, 1.6 + noise(i + 40) * 1.6);
            }
            for (let i = 0; i < rusty.uses - rusty.used; i++) {
                t.fillStyle(0x9a4f22, 1);
                t.fillRect(x + 14 + i * 12, y - 4, 8, 4);
            }
        } else {
            d.art.put('under', 'rusty-spring-broken', x + TILE / 2, y + TILE + 1, 40);
        }
    }

    const mirror = traps.mirror;
    if (mirror) {
        // The frame itself is a nine-slice made once in TrapView; here only the shimmer.
        const x0 = cellX(mirror.c0);
        const y0 = cellY(mirror.r0);
        const w = (mirror.c1 - mirror.c0 + 1) * TILE;
        const h = (mirror.r1 - mirror.r0 + 1) * TILE;
        o.fillStyle(0x9a7cff, 0.08 + 0.03 * Math.sin(d.real / 500));
        o.fillRect(x0, y0, w, h);
        for (let i = 0; i < 4; i++) {
            const k = (d.real / 2400 + i / 4) % 1;
            o.lineStyle(1, 0xe8e0ff, 0.35 * Math.sin(k * Math.PI));
            o.lineBetween(x0 + k * w, y0 + 4, x0 + k * w + 10, y0 + h - 4);
        }
    }

    const clock = traps.clock;
    if (clock) {
        let gc = -1;
        let gr = -1;
        for (let r = 0; r < ROWS && gc < 0; r++) {
            for (let c = 0; c < COLS; c++) {
                if (traps.marks[r][c] === 'G' || traps.marks[r][c] === 'g') {
                    gc = c;
                    gr = r;
                    break;
                }
            }
        }
        if (gc >= 0) {
            const cx = cellX(gc + 1);
            const cy = cellY(gr) - 20;
            const left = Math.max(0, 1 - traps.since() / clock.closesAt);
            d.art.put('over', 'cage-clock', cx, cy, 32, 0.5, 0.6);
            if (left > 0) {
                t.fillStyle(left < 0.2 ? 0xd9534f : GOLD, 0.9);
                t.slice(cx, cy, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left, false);
                t.fillPath();
            }
            // Time is up: a grate drops over the burrow's mouth, padlock and all (its own picture
            // once drawn, else iron bars drawn over the mouth).
            const burrow = d.view.goalCage;
            if (burrow && burrow.scene.textures.get(ATLAS).has('burrow-locked')) {
                if (!burrow.getData('open')) burrow.setData('open', burrow.frame.name);
                const want = clock.shut ? 'burrow-locked' : (burrow.getData('open') as string);
                if (burrow.frame.name !== want) burrow.setFrame(want);
            } else if (clock.shut) {
                const foot = cellY(gr + 1);
                t.lineStyle(3, 0x3a3f47, 1);
                for (let i = -2; i <= 2; i++) {
                    const x = cx + i * 6;
                    const h = 22 * Math.sqrt(Math.max(0, 1 - (i * 6 / 15) ** 2));
                    t.lineBetween(x, foot, x, foot - h);
                }
                t.lineStyle(2.5, 0x3a3f47, 1);
                t.lineBetween(cx - 14, foot - 11, cx + 14, foot - 11);
                t.fillStyle(0xb08d3c, 1);
                t.fillRoundedRect(cx - 4, foot - 13, 8, 7, 1.5);
                t.lineStyle(1.5, 0x6b5320, 1);
                t.strokeCircle(cx, foot - 14, 2.5);
            }
        }
    }
}
