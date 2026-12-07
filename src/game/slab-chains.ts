import * as Phaser from 'phaser';
import { ATLAS } from './assets';
import { ChainPainter, chainScale, linkStep, plateDrop, Rope, tornReach } from './chains';
import { canDrop, SLAB_HANG, type Slab, type World } from './logic';
import { ORIGIN_X, ORIGIN_Y, TILE } from './theme';

/**
 * The chains a falling wall hangs on, from a plate in the ceiling down to the mounts on its frame.
 * Just before the wall drops, the link in the middle of each chain cracks; as it drops the link
 * bursts with a spark. The upper end stays on its ring and swings a long while; the lower end goes
 * down with the wall, flops over and lies on it. The run starting again mends them.
 */

/** Width of a flat link, in game px. */
const LINK_WIDTH = 7;
/** The link to break shows its cracks this long before the wall drops, and its spark this long after. */
const CRACK_MS = 220;
const SPARK_MS = 70;
/** Where the lower end is held on the wall's mount, below the wall's top. */
const MOUNT_HOLD = 2;

interface Snapped {
    upper: Rope;
    lower: Rope;
    at: number;
}

interface Chain {
    x: number;
    ceiling: number;
    /** Links from the ring to the mount while whole, and the one that breaks. */
    n: number;
    breaks: number;
    snapped: Snapped | null;
}

interface Spark {
    x: number; y: number; vx: number; vy: number;
    age: number; life: number;
}

export class SlabChains {
    private painter: ChainPainter;
    private glow: Phaser.GameObjects.Graphics;
    private flash: Phaser.GameObjects.Image;
    private chains = new Map<string, Chain>();
    private world: World | null = null;
    private sparks: Spark[] = [];
    private flashAt = -Infinity;
    private flashX = 0;
    private flashY = 0;
    private ms = 16;
    private last = -1;
    private k = chainScale(LINK_WIDTH);

    constructor(scene: Phaser.Scene, depth: number) {
        this.painter = new ChainPainter(scene, depth);
        this.glow = scene.add.graphics().setDepth(depth + 0.4).setBlendMode(Phaser.BlendModes.ADD);
        this.flash = scene.add.image(0, 0, ATLAS, 'fx-glint-3').setDepth(depth + 0.41).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    }

    begin(world: World, elapsed: number) {
        if (world !== this.world) {
            // A new run (or a restart): every chain whole again.
            this.world = world;
            this.chains.clear();
            this.sparks = [];
        }
        this.ms = this.last < 0 ? 16 : Math.max(0, Math.min(50, elapsed - this.last));
        this.last = elapsed;
        this.painter.begin();
    }

    /** The ceiling over x above row `r`: the bottom of the nearest wall cell, else the board's top. */
    private ceilingOver(world: World, x: number, r: number): number {
        const c = Math.floor((x - ORIGIN_X) / TILE);
        for (let y = r - 1; y >= 0; y--) if (world.level.rows[y]?.[c] === '#') return ORIGIN_Y + (y + 1) * TILE;
        return ORIGIN_Y;
    }

    /** Both chains of the wall `index`, whose frame is drawn at left,top (game px) this frame. */
    slab(world: World, index: number, slab: Slab, xs: number[], top: number, left: number, width: number) {
        const step = linkStep(this.k);
        xs.forEach((x, side) => {
            const id = `${index}:${side}`;
            let chain = this.chains.get(id);
            if (!chain) {
                const home = ORIGIN_Y + slab.home * TILE + MOUNT_HOLD;
                let ceiling = this.ceilingOver(world, x, slab.home);
                // Most walls hang right under the bricks: then the plate is fixed on the face of the
                // brick above, and the chain runs up in front of it.
                if (home - ceiling < plateDrop(this.k) + 2 * step) ceiling -= TILE;
                // Enough links never to gap, even while the wall hovers before the run.
                const n = Math.ceil((home - ceiling - plateDrop(this.k) + 4) / step);
                chain = { x, ceiling, n, breaks: Math.floor(n / 2), snapped: null };
                this.chains.set(id, chain);
            }
            if (chain.n < 2) return;
            this.drawChain(world, slab, chain, top, left, width, side);
        });
    }

    private drawChain(world: World, slab: Slab, chain: Chain, top: number, left: number, width: number, side: number) {
        const k = this.k;
        const ring = chain.ceiling + plateDrop(k);
        const hold = top + MOUNT_HOLD;
        const since = world.running ? world.time - world.runAt : -Infinity;
        const dropping = since >= SLAB_HANG && (slab.top !== slab.home || slab.acc > 0);
        this.painter.plate(chain.x, chain.ceiling, k);
        if (!chain.snapped && dropping) chain.snapped = this.snap(chain, ring, hold, world.time, side);
        if (!chain.snapped) {
            const xs: number[] = [];
            const ys: number[] = [];
            for (let i = 0; i <= chain.n; i++) {
                xs.push(chain.x);
                ys.push(ring + ((hold - ring) * i) / chain.n);
            }
            const cracking = slab.top === slab.home && since >= SLAB_HANG - CRACK_MS && since < SLAB_HANG && canDrop(world, slab);
            if (!cracking) {
                this.painter.chain(xs, ys, 0, chain.n, k);
                return;
            }
            const b = chain.breaks;
            this.painter.chain(xs, ys, 0, b, k);
            this.painter.chain(xs, ys, b + 1, chain.n, k);
            this.painter.snap(1, xs[b], ys[b], xs[b + 1], ys[b + 1], k);
            return;
        }
        const { upper, lower, at } = chain.snapped;
        // The lower end rides on the wall's mount and lies on its top when it falls over.
        lower.pins.set(lower.x.length - 1, { x: chain.x, y: hold });
        lower.floor = (x) => (x > left - 3 && x < left + width + 3 ? top - 1 : null);
        upper.step(this.ms);
        lower.step(this.ms);
        const b = chain.breaks;
        const u = upper.x.length - 2;
        this.painter.chain(upper.x, upper.y, 0, u, k);
        this.painter.chain(lower.x, lower.y, 1, lower.x.length - 1, k, b + 1);
        if (world.time - at < SPARK_MS) {
            this.painter.snap(2, upper.x[u], upper.y[u], lower.x[1], lower.y[1], k);
            return;
        }
        const turn = (x0: number, y0: number, x1: number, y1: number) => Math.atan2(-(x1 - x0), y1 - y0);
        this.painter.torn(upper.x[u], upper.y[u], turn(upper.x[u], upper.y[u], upper.x[u + 1], upper.y[u + 1]), k);
        this.painter.torn(lower.x[1], lower.y[1], turn(lower.x[1], lower.y[1], lower.x[0], lower.y[0]), k);
    }

    /** Breaks a whole chain at its middle link: two ropes, each ending in half a torn link. */
    private snap(chain: Chain, ring: number, hold: number, time: number, side: number): Snapped {
        const k = this.k;
        const b = chain.breaks;
        const at = (i: number) => ring + ((hold - ring) * i) / chain.n;
        const step = (hold - ring) / chain.n;
        const reach = tornReach(k);
        const upperPoints = [];
        for (let i = 0; i <= b; i++) upperPoints.push({ x: chain.x, y: at(i) });
        upperPoints.push({ x: chain.x, y: at(b) + reach });
        const upper = new Rope([...Array<number>(b).fill(step), reach], upperPoints);
        upper.pins.set(0, { x: chain.x, y: ring });
        upper.keep = 0.7;
        const lowerPoints = [{ x: chain.x, y: at(b + 1) - reach }];
        for (let i = b + 1; i <= chain.n; i++) lowerPoints.push({ x: chain.x, y: at(i) });
        const lower = new Rope([reach, ...Array<number>(chain.n - b - 1).fill(step)], lowerPoints);
        lower.keep = 0.45;
        // The two ends fly apart: the upper one kicks up and sideways, the lower one the other way.
        const away = side === 0 ? -1 : 1;
        upper.push(away * (60 + Math.random() * 40), -120);
        lower.push(-away * (50 + Math.random() * 30), -40, true);
        const x = chain.x;
        const y = (at(b) + at(b + 1)) / 2;
        for (let i = 0; i < 7; i++) {
            const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
            const speed = 90 + Math.random() * 130;
            this.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: 220 + Math.random() * 260 });
        }
        this.flashAt = time;
        this.flashX = x;
        this.flashY = y;
        return { upper, lower, at: time };
    }

    end() {
        this.painter.end();
        const g = this.glow;
        g.clear();
        const dt = this.ms / 1000;
        for (const s of this.sparks) {
            s.age += this.ms;
            s.vy += 520 * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            const fade = Math.max(0, 1 - s.age / s.life);
            g.lineStyle(1.4, 0xffb347, fade);
            g.lineBetween(s.x, s.y, s.x - s.vx * 0.018, s.y - s.vy * 0.018);
            g.fillStyle(0xfff2b8, fade);
            g.fillCircle(s.x, s.y, 0.8);
        }
        this.sparks = this.sparks.filter((s) => s.age < s.life);
        const since = (this.world?.time ?? 0) - this.flashAt;
        const on = since >= 0 && since < 160 && this.flash.scene.textures.get(ATLAS).has('fx-glint-3');
        this.flash.setVisible(on);
        if (on) this.flash.setPosition(this.flashX, this.flashY).setScale(22 / 32).setAlpha(1 - since / 160);
    }
}
