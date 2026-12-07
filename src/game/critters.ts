import * as Phaser from 'phaser';
import { ATLAS, SpritePool } from './assets';
import { isSolid, ratProgress, type World } from './logic';
import { ORIGIN_X, ORIGIN_Y, TILE } from './theme';

/**
 * Little creatures living on the pieces (prikoly-animation), painted in frames and moved by
 * code: a spider lets itself down beside a box on its thread and pulls itself up fast when a rat
 * comes; a ladybug sits on a ladder's top rung and flies off when a rat climbs; a mouse's tail
 * peeks out of the hay and wags; a moth circles a lantern's flame; a fly buzzes over the cheese.
 */

/** A kick the pieces got: what happened and when (world time). */
export type KickOf = (c: number, r: number) => { kind: string; at: number } | undefined;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** A stable 0..1 number for a cell. */
const hash = (c: number, r: number, salt = 0) => {
    const h = Math.sin(c * 127.1 + r * 311.7 + salt * 74.7) * 43758.5453;
    return h - Math.floor(h);
};

/** Drawn cell sizes (game px) and where each sheet is held (shares of its cell). */
const SPIDER = { side: 17, holdY: 22 / 128, framesMs: 125, climbMs: 70 };
const LADYBUG = { side: 17, feetY: 90 / 128 };
const TAIL = { side: 40, rise: 260 };
const MOTH = { side: 18 };
const FLY = { side: 16 };

interface Spider { side: number; drop: number; phase: 'hidden' | 'down' | 'hang' | 'up'; until: number; hang: number }
interface Ladybug { phase: 'sit' | 'away' | 'gone' | 'back'; at: number; dir: number; until: number }
interface Tail { phase: 'hidden' | 'up' | 'wag' | 'down'; at: number; until: number; dx: number }
interface Fly { fled: number }

export class Critters {
    private front: SpritePool;
    private back: SpritePool;
    private threads: Phaser.GameObjects.Graphics;
    private painted: boolean;
    private spiders = new Map<string, Spider>();
    private ladybugs = new Map<string, Ladybug>();
    private tails = new Map<string, Tail>();
    private flies = new Map<string, Fly>();

    constructor(scene: Phaser.Scene) {
        this.front = new SpritePool(scene, 3.55);
        // Behind the pieces: the tail inside the hay, the moth on the far side of the lantern.
        this.back = new SpritePool(scene, 2.95);
        this.threads = scene.add.graphics().setDepth(3.54);
        const atlas = scene.textures.get(ATLAS);
        this.painted = ['critter-spider-7', 'critter-ladybug-7', 'critter-tail-7', 'critter-moth-5', 'critter-fly-3'].every((frame) => atlas.has(frame));
    }

    /** How close the nearest rat is to cell c,r (in cells), and whether one is on it. */
    private nearest(world: World, c: number, r: number, rows = 0.6): number {
        let best = Infinity;
        for (const rat of world.rats) {
            if (rat.saved || rat.died) continue;
            const at = ratProgress(rat);
            if (Math.abs(at.r - r) > rows) continue;
            best = Math.min(best, Math.abs(at.c - c));
        }
        return best;
    }

    draw(world: World, elapsed: number, delta: number, kickOf: KickOf = () => undefined) {
        this.front.begin();
        this.back.begin();
        this.threads.clear();
        if (this.painted) {
            const seen = new Set<string>();
            for (let r = 0; r < world.items.length; r++) {
                for (let c = 0; c < world.items[r].length; c++) {
                    const kind = world.items[r][c]?.kind;
                    if (!kind) continue;
                    const key = `${c},${r}`;
                    seen.add(key);
                    if (kind === 'block') this.spider(world, key, c, r, elapsed, delta);
                    if (kind === 'ladder' && world.items[r - 1]?.[c]?.kind !== 'ladder') this.ladybug(world, key, c, r, elapsed, delta, kickOf);
                    if (kind === 'hay') this.tail(world, key, c, r, elapsed, kickOf);
                    if (kind === 'lantern') this.moth(c, r, elapsed);
                    if (kind === 'cheese') this.fly(world, key, c, r, elapsed, delta, kickOf);
                }
            }
            // A piece taken away takes its creature with it.
            for (const map of [this.spiders, this.ladybugs, this.tails, this.flies] as Array<Map<string, unknown>>) {
                for (const key of map.keys()) if (!seen.has(key)) map.delete(key);
            }
        }
        this.front.end();
        this.back.end();
    }

    private spider(world: World, key: string, c: number, r: number, elapsed: number, delta: number) {
        let s = this.spiders.get(key);
        if (!s) {
            // It hangs on a side with open air beside the box.
            const open = [1, -1].filter((side) => !isSolid(world, c + side, r) && !world.items[r]?.[c + side]);
            if (open.length === 0) return;
            const side = open.length === 2 ? (hash(c, r) < 0.5 ? 1 : -1) : open[0];
            s = { side, drop: 0, phase: 'hidden', until: elapsed + rnd(600, 2500), hang: rnd(12, 20) };
            this.spiders.set(key, s);
        }
        const near = this.nearest(world, c + s.side, r, 0.8) < 1.4;
        const dt = delta / 1000;
        if (near && (s.phase === 'down' || s.phase === 'hang')) s.phase = 'up';
        if (s.phase === 'hidden' && elapsed >= s.until && !near) s.phase = 'down';
        if (s.phase === 'down') {
            s.drop += 11 * dt;
            if (s.drop >= s.hang) {
                s.phase = 'hang';
                s.until = elapsed + rnd(2500, 5500);
            }
        }
        if (s.phase === 'hang' && elapsed >= s.until) s.phase = 'up';
        if (s.phase === 'up') {
            s.drop -= (near ? 70 : 24) * dt;
            if (s.drop <= 0) {
                s.drop = 0;
                s.phase = 'hidden';
                s.until = elapsed + rnd(3000, 7000);
                s.hang = rnd(12, 20);
            }
        }
        if (s.drop <= 0.5) return;
        const x = ORIGIN_X + c * TILE + TILE / 2 + s.side * (TILE / 2 - 2);
        const top = ORIGIN_Y + r * TILE + 5;
        // Hanging it bobs a little on its thread.
        const bob = s.phase === 'hang' ? 1.2 * Math.sin(elapsed / 520 + c) : 0;
        const y = top + s.drop + bob;
        this.threads.lineStyle(0.7, 0xf4efe6, 0.5);
        this.threads.lineBetween(x, top, x, y);
        const climbing = s.phase === 'up';
        const frame = climbing ? 4 + (Math.floor(elapsed / SPIDER.climbMs) % 4) : Math.floor(elapsed / SPIDER.framesMs) % 4;
        const image = this.front.take(`critter-spider-${frame}`);
        image.setOrigin(0.5, SPIDER.holdY).setScale(SPIDER.side / image.frame.realWidth).setPosition(x, y)
            .setAlpha(Math.min(1, s.drop / 4));
    }

    private ladybug(world: World, key: string, c: number, r: number, elapsed: number, delta: number, kickOf: KickOf) {
        let b = this.ladybugs.get(key);
        if (!b) {
            b = { phase: 'sit', at: elapsed, dir: hash(c, r, 1) < 0.5 ? 1 : -1, until: 0 };
            this.ladybugs.set(key, b);
        }
        const kick = kickOf(c, r);
        const climbed = kick?.kind === 'rung' && world.time - kick.at < 200;
        // Any rung of the ladder below counts too: the climb shakes the whole ladder.
        let below = false;
        for (let y = r + 1; world.items[y]?.[c]?.kind === 'ladder'; y++) {
            const k = kickOf(c, y);
            if (k?.kind === 'rung' && world.time - k.at < 200) below = true;
        }
        if (b.phase === 'sit' && (climbed || below)) {
            b.phase = 'away';
            b.at = elapsed;
            b.dir = Math.random() < 0.5 ? 1 : -1;
        }
        const rest = { x: ORIGIN_X + c * TILE + TILE / 2 + (hash(c, r, 2) - 0.5) * 14, y: ORIGIN_Y + r * TILE + 6 };
        const flight = 1500;
        let x = rest.x;
        let y = rest.y;
        let flying = false;
        let alpha = 1;
        let facing = b.dir;
        if (b.phase === 'away' || b.phase === 'back') {
            const u = Math.min(1, (elapsed - b.at) / flight);
            // Off and up on a wobbling arc; coming back is the same arc run the other way.
            const k = b.phase === 'away' ? u : 1 - u;
            x = rest.x + b.dir * 90 * k + 6 * Math.sin(k * 11);
            y = rest.y - 70 * k * (2 - k) + 4 * Math.sin(k * 17);
            flying = true;
            alpha = Math.min(1, (1 - k) * 4);
            facing = b.phase === 'away' ? b.dir : -b.dir;
            if (u >= 1) {
                if (b.phase === 'away') {
                    b.phase = 'gone';
                    b.until = elapsed + rnd(4000, 8000);
                } else b.phase = 'sit';
                b.at = elapsed;
            }
        }
        if (b.phase === 'gone') {
            if (elapsed >= b.until && this.nearest(world, c, r, 1.2) > 1.5) {
                b.phase = 'back';
                b.at = elapsed;
            }
            return;
        }
        void delta;
        const frame = flying ? 4 + (Math.floor(elapsed / 45) % 4) : Math.floor(elapsed / 170) % 4;
        const image = this.front.take(`critter-ladybug-${frame}`);
        image.setOrigin(0.5, LADYBUG.feetY).setScale(LADYBUG.side / image.frame.realWidth).setPosition(x, y)
            .setFlipX(facing < 0).setAlpha(alpha);
    }

    private tail(world: World, key: string, c: number, r: number, elapsed: number, kickOf: KickOf) {
        let t = this.tails.get(key);
        if (!t) {
            t = { phase: 'hidden', at: elapsed, until: elapsed + rnd(1500, 5000), dx: 0 };
            this.tails.set(key, t);
        }
        const kick = kickOf(c, r);
        const scared = this.nearest(world, c, r, 0.8) < 1.2 || (kick !== undefined && world.time - kick.at < 600);
        if ((t.phase === 'up' || t.phase === 'wag') && scared) {
            t.phase = 'down';
            t.at = elapsed;
        }
        if (t.phase === 'hidden' && elapsed >= t.until && !scared) {
            t.phase = 'up';
            t.at = elapsed;
            t.dx = rnd(-9, 9);
        }
        if (t.phase === 'up' && elapsed - t.at >= TAIL.rise) {
            t.phase = 'wag';
            t.until = elapsed + rnd(1300, 2400);
        }
        if (t.phase === 'wag' && elapsed >= t.until) {
            t.phase = 'down';
            t.at = elapsed;
        }
        if (t.phase === 'down' && elapsed - t.at >= TAIL.rise) {
            t.phase = 'hidden';
            t.until = elapsed + rnd(4000, 9000);
        }
        if (t.phase === 'hidden') return;
        const u = Math.min(1, (elapsed - t.at) / TAIL.rise);
        const out = t.phase === 'up' ? 1 - (1 - u) * (1 - u) : t.phase === 'down' ? 1 - u * u : 1;
        const root = { x: ORIGIN_X + c * TILE + TILE / 2 + t.dx, y: ORIGIN_Y + (r + 1) * TILE - TILE * 0.4 };
        const image = this.back.take(`critter-tail-${Math.floor(elapsed / 100) % 8}`);
        image.setOrigin(0.5, 1).setScale(TAIL.side / image.frame.realWidth).setPosition(root.x, root.y + (1 - out) * TAIL.side * 0.75);
    }

    private moth(c: number, r: number, elapsed: number) {
        const flame = { x: ORIGIN_X + c * TILE + TILE / 2, y: ORIGIN_Y + (r + 1) * TILE - TILE * 0.36 };
        const seed = hash(c, r, 3) * 6;
        const a = elapsed / 330 + seed;
        const x = flame.x + 13 * Math.cos(a) + 2 * Math.sin(a * 3.1);
        const y = flame.y - 5 + 6 * Math.sin(a) + 2 * Math.sin(a * 2.3 + seed);
        // Going right on the near side of its circle, left on the far side behind the glass.
        const near = Math.sin(a) > 0;
        const pool = near ? this.front : this.back;
        const image = pool.take(`critter-moth-${Math.floor(elapsed / 55) % 6}`);
        image.setScale(MOTH.side / image.frame.realWidth).setPosition(x, y).setFlipX(near).setAlpha(near ? 1 : 0.8);
    }

    private fly(world: World, key: string, c: number, r: number, elapsed: number, delta: number, kickOf: KickOf) {
        let f = this.flies.get(key);
        if (!f) {
            f = { fled: 0 };
            this.flies.set(key, f);
        }
        const kick = kickOf(c, r);
        const bitten = kick?.kind === 'cheese' && world.time - kick.at < 900;
        // A bite sends it off a little way; it drifts back when the rat is done.
        f.fled += ((bitten ? 1 : 0) - f.fled) * (1 - Math.exp(-delta / (bitten ? 90 : 600)));
        const seed = hash(c, r, 4) * 6;
        const s = elapsed / 1000;
        const reach = 1 + f.fled * 2.2;
        const cheese = { x: ORIGIN_X + c * TILE + TILE / 2, y: ORIGIN_Y + (r + 1) * TILE - 24 - f.fled * 14 };
        const x = cheese.x + reach * (10 * Math.sin(s * 1.9 + seed) + 4 * Math.sin(s * 5.3 + seed * 2));
        const y = cheese.y + reach * (4 * Math.sin(s * 2.7 + seed) + 2 * Math.sin(s * 7.1));
        const vx = 19 * Math.cos(s * 1.9 + seed) + 21 * Math.cos(s * 5.3 + seed * 2);
        const image = this.front.take(`critter-fly-${Math.floor(elapsed / 25) % 4}`);
        image.setScale(FLY.side / image.frame.realWidth).setPosition(x, y).setFlipX(vx < 0);
    }
}
