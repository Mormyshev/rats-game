import * as Phaser from 'phaser';
import { ATLAS, SpritePool } from './assets';

/**
 * Chains and hanging things in painted parts (chain-decor-animation), moved by code at the
 * screen's rate: a chain is a row of points tied by links of fixed length (Verlet), so each link
 * lags a little behind the one above and the chain bends and swings like a real one. The parts
 * themselves are still pictures.
 *
 * Measured on the 1254 canvases of the sources (chain-decor-notes.md): a link's top joint and the
 * step to the next link, the hook's eye, the ceiling plate's top and its ring, the torn link's
 * joint, the horseshoe's nail. The snap sheet's cells are 192 with the link's joints 138 apart.
 */
const CANVAS = 1254;
const LINK = { w: 627, jointX: 313, jointY: 375, pitch: 504, flatWidth: 300 };
const HOOK = { x: 627, y: 232 };
const PLATE = { top: 104, ring: 691 };
const BROKEN = { x: 627, y: 232, tip: 480 };
const NAIL = { x: 627, y: 118 };
const SNAP = { cell: 192, x: 96, y: 27, pitch: 138 };
/** Atlas sizes of the parts (build-art.ps1). */
const ATLAS_SIDE = { link: 128, part: 128, horseshoe: 160, snap: 96 };

/** Game pixels per source pixel, for a chain whose flat links are `width` wide. */
export const chainScale = (width: number) => width / LINK.flatWidth;
/** The step from one link's joint to the next, in game pixels. */
export const linkStep = (k: number) => LINK.pitch * k;
/** How far below the ceiling the plate's ring holds the first link. */
export const plateDrop = (k: number) => (PLATE.ring - PLATE.top) * k;
/** From a torn link's whole end to the middle of its torn half. */
export const tornReach = (k: number) => (BROKEN.tip - BROKEN.y) * k;

export function hasChainArt(scene: Phaser.Scene): boolean {
    const atlas = scene.textures.get(ATLAS);
    return atlas.has('chain-link-0') && atlas.has('chain-link-1') && atlas.has('chain-anchor-0');
}

const SUB = 1 / 120;
const GRAVITY = 900;

/** A chain of points tied by fixed lengths. Point 0 is held at its pin; others can be held too. */
export class Rope {
    readonly x: number[] = [];
    readonly y: number[] = [];
    private px: number[] = [];
    private py: number[] = [];
    /** How hard each point is to move (0 for one held in place): the hook is heavier than a link. */
    private give: number[] = [];
    private acc = 0;
    private time = 0;
    /** Points held in place, by index. */
    readonly pins = new Map<number, { x: number; y: number }>();
    /** The ground a point can't go below at x (or null where there is none), with its friction. */
    floor: ((x: number) => number | null) | null = null;
    /** A sideways push on each point (px/s²) at a time, for a breath of air. */
    wind: ((i: number, t: number) => number) | null = null;
    /** How much of each point's speed is kept per second. */
    keep = 0.55;

    constructor(readonly lengths: number[], points: Array<{ x: number; y: number }>, heavyLast = false) {
        for (const p of points) {
            this.x.push(p.x);
            this.y.push(p.y);
            this.px.push(p.x);
            this.py.push(p.y);
            this.give.push(1);
        }
        if (heavyLast) this.give[this.give.length - 1] = 0.35;
    }

    /** Adds speed (px/s) to every point, growing toward the last point (or the first, `back`). */
    push(vx: number, vy: number, back = false) {
        const n = this.x.length - 1;
        for (let i = 0; i < this.x.length; i++) {
            if (this.pins.has(i)) continue;
            const share = n > 0 ? (back ? n - i : i) / n : 1;
            this.px[i] -= vx * share * SUB;
            this.py[i] -= vy * share * SUB;
        }
    }

    step(ms: number) {
        this.acc += Math.min(ms, 50) / 1000;
        const keep = Math.pow(this.keep, SUB);
        while (this.acc >= SUB) {
            this.acc -= SUB;
            this.time += SUB;
            for (let i = 0; i < this.x.length; i++) {
                const pin = this.pins.get(i);
                if (pin) {
                    this.px[i] = this.x[i] = pin.x;
                    this.py[i] = this.y[i] = pin.y;
                    continue;
                }
                const vx = (this.x[i] - this.px[i]) * keep;
                const vy = (this.y[i] - this.py[i]) * keep;
                this.px[i] = this.x[i];
                this.py[i] = this.y[i];
                this.x[i] += vx + (this.wind ? this.wind(i, this.time) : 0) * SUB * SUB;
                this.y[i] += vy + GRAVITY * SUB * SUB;
            }
            for (let pass = 0; pass < 12; pass++) {
                for (let i = 0; i < this.lengths.length; i++) {
                    const a = this.pins.has(i) ? 0 : this.give[i];
                    const b = this.pins.has(i + 1) ? 0 : this.give[i + 1];
                    if (a + b === 0) continue;
                    const dx = this.x[i + 1] - this.x[i];
                    const dy = this.y[i + 1] - this.y[i];
                    const d = Math.hypot(dx, dy) || 0.0001;
                    const off = (d - this.lengths[i]) / d / (a + b);
                    this.x[i] += dx * off * a;
                    this.y[i] += dy * off * a;
                    this.x[i + 1] -= dx * off * b;
                    this.y[i + 1] -= dy * off * b;
                }
                if (this.floor) {
                    for (let i = 0; i < this.x.length; i++) {
                        const ground = this.floor(this.x[i]);
                        if (ground === null || this.y[i] <= ground) continue;
                        this.y[i] = ground;
                        // Lying on the ground it drags: most of its sideways speed is lost.
                        this.px[i] = this.x[i] - (this.x[i] - this.px[i]) * 0.4;
                        this.py[i] = ground;
                    }
                }
            }
        }
    }
}

/** Turn of a part whose "down" points from (x0,y0) to (x1,y1). */
const turn = (x0: number, y0: number, x1: number, y1: number) => Math.atan2(-(x1 - x0), y1 - y0);

/** Draws chains from the painted parts into image pools. */
export class ChainPainter {
    private links: SpritePool;
    private parts: SpritePool;
    tint = 0xffffff;

    constructor(scene: Phaser.Scene, depth: number) {
        this.links = new SpritePool(scene, depth);
        this.parts = new SpritePool(scene, depth + 0.001);
    }

    begin() {
        this.links.begin();
        this.parts.begin();
    }

    end() {
        this.links.end();
        this.parts.end();
    }

    private dress(image: Phaser.GameObjects.Image, alpha: number) {
        return image.setTint(this.tint).setAlpha(alpha);
    }

    /**
     * Links on the segments `from`..`to`-1 of points xs,ys; `parity` picks which of them are flat
     * (the others are edge-on). Flat links go first, so the edge-on ones pass through their holes.
     */
    chain(xs: number[], ys: number[], from: number, to: number, k: number, parity = 0, alpha = 1) {
        for (const flat of [true, false]) {
            for (let i = from; i < to; i++) {
                if (((i + parity) % 2 === 0) !== flat) continue;
                const image = this.links.take(flat ? 'chain-link-0' : 'chain-link-1');
                this.dress(image, alpha)
                    .setOrigin(LINK.jointX / LINK.w, LINK.jointY / CANVAS)
                    .setScale((k * CANVAS) / ATLAS_SIDE.link)
                    .setRotation(turn(xs[i], ys[i], xs[i + 1], ys[i + 1]))
                    .setPosition(xs[i], ys[i]);
            }
        }
    }

    /** The plate in the ceiling whose ring holds a chain; its top is flush with `top`. */
    plate(x: number, top: number, k: number, alpha = 1) {
        const image = this.parts.take('chain-anchor-0');
        this.dress(image, alpha).setOrigin(0.5, PLATE.top / CANVAS).setScale((k * CANVAS) / ATLAS_SIDE.part).setPosition(x, top);
    }

    /** The hook, its eye at x,y, hanging along `rot`. */
    hook(x: number, y: number, rot: number, k: number, alpha = 1) {
        const image = this.parts.take('chain-hook-0');
        this.dress(image, alpha).setOrigin(HOOK.x / CANVAS, HOOK.y / CANVAS).setScale((k * CANVAS) / ATLAS_SIDE.part).setRotation(rot).setPosition(x, y);
    }

    /** A torn link, its whole end at x,y and its torn end along `rot`. */
    torn(x: number, y: number, rot: number, k: number, alpha = 1) {
        const image = this.parts.take('chain-broken-0');
        this.dress(image, alpha).setOrigin(BROKEN.x / CANVAS, BROKEN.y / CANVAS).setScale((k * CANVAS) / ATLAS_SIDE.part).setRotation(rot).setPosition(x, y);
    }

    /** A frame of the snap sheet in place of the link from x0,y0 down to x1,y1. */
    snap(frame: number, x0: number, y0: number, x1: number, y1: number, k: number) {
        const image = this.parts.take(`chain-snap-${frame}`);
        const source = (k * LINK.pitch) / SNAP.pitch;
        this.dress(image, 1).setOrigin(SNAP.x / SNAP.cell, SNAP.y / SNAP.cell).setScale((source * SNAP.cell) / ATLAS_SIDE.snap)
            .setRotation(turn(x0, y0, x1, y1)).setPosition(x0, y0);
    }

    /** The horseshoe on its nail at x,y, turned by `rot`. */
    horseshoe(x: number, y: number, rot: number, k: number) {
        const image = this.parts.take('decor-horseshoe-0');
        this.dress(image, 1).setOrigin(NAIL.x / CANVAS, NAIL.y / CANVAS).setScale((k * CANVAS) / ATLAS_SIDE.horseshoe).setRotation(rot).setPosition(x, y);
    }
}

/** A rigid thing swinging on a pivot: the angle, its speed, and how fast it rings down. */
export class Pendulum {
    angle = 0;
    speed = 0;
    private acc = 0;
    private time = 0;

    /** `length`: from the pivot to the middle of its weight, in px. */
    constructor(private length: number, private damping = 1.1, private seed = 0) {}

    push(speed: number) {
        this.speed += speed;
    }

    step(ms: number, breeze = 0) {
        this.acc += Math.min(ms, 50) / 1000;
        while (this.acc >= SUB) {
            this.acc -= SUB;
            this.time += SUB;
            // A breath of air keeps it barely alive while nothing happens.
            const air = breeze * (Math.sin(this.time * 0.9 + this.seed) + 0.5 * Math.sin(this.time * 2.3 + this.seed * 2));
            const pull = -(GRAVITY / this.length) * Math.sin(this.angle) - this.damping * this.speed + air;
            this.speed += pull * SUB;
            this.angle += this.speed * SUB;
        }
    }
}
