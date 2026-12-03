import * as Phaser from 'phaser';
import { ATLAS, SpritePool } from './assets';
import { Critters } from './critters';
import { itemDir, type Tool, type World } from './logic';
import { ORIGIN_X, ORIGIN_Y, TILE } from './theme';

/**
 * Little bits of life on the pieces, all drawn by code at the screen's rate: a box shakes off dust and rocks after a rat bumps it, a ladder gives
 * under each paw, a ramp sheds sawdust and hums after a run, a fan breathes when idle and blows
 * motes and a leaf when it runs, a gate creaks on its hinges and swings after a clap, hay puffs
 * straw, a plank shivers under a step and bounces after a landing, a catapult rocks, recoils and
 * loses a feather, a lantern's flame leans toward a passing rat, the hourglass glints and pops as
 * it turns, the cheese hops at a bite and sheds crumbs.
 *
 * The bits are painted (prikoly-animation): a puff of dust that spreads frame by frame, and
 * still pictures of sawdust, straw, crumbs, a feather, leaves and a glint, one of several variants
 * per bit. Code moves, turns and fades them; motes in a fan's air stay plain specks.
 */

/** How a piece's picture is shifted, turned and squashed this frame (about its bottom centre). */
export interface Pose { dx: number; dy: number; rot: number; sx: number; sy: number }
const REST: Pose = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };

type Kick = 'box' | 'rung' | 'ramp' | 'gate' | 'plank-step' | 'plank-land' | 'catapult' | 'hourglass' | 'cheese';
type BitKind = 'dust' | 'sift' | 'straw' | 'saw' | 'crumb' | 'mote' | 'leaf' | 'feather' | 'sparkle';
interface Bit {
    kind: BitKind;
    x: number; y: number; vx: number; vy: number;
    rot: number; spin: number; size: number;
    age: number; life: number; seed: number;
}

/** Gravity of each kind of bit (px/s²) and how fast the air slows it (per second). */
const FALL: Record<BitKind, { g: number; drag: number }> = {
    dust: { g: -6, drag: 2.5 },
    /** Dust that sifts down through boards. */
    sift: { g: 90, drag: 2 },
    straw: { g: 120, drag: 2.2 },
    saw: { g: 420, drag: 1.2 },
    crumb: { g: 520, drag: 0.8 },
    mote: { g: 0, drag: 0.4 },
    leaf: { g: 30, drag: 0.6 },
    feather: { g: 26, drag: 1.6 },
    sparkle: { g: 0, drag: 0 },
};

const decay = (u: number, ms: number) => Math.exp(-u / ms);
const wave = (u: number, period: number) => Math.sin((2 * Math.PI * u) / period);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Each painted bit: its atlas frames, how many variants (or frames) and its drawn size per unit of size. */
const ART: Partial<Record<BitKind, { frame: string; count: number; side: number; played?: boolean }>> = {
    dust: { frame: 'fx-dust', count: 8, side: 8, played: true },
    sift: { frame: 'fx-dust', count: 8, side: 7, played: true },
    saw: { frame: 'fx-sawdust', count: 8, side: 4.2 },
    straw: { frame: 'fx-straw', count: 8, side: 1.7 },
    crumb: { frame: 'fx-crumb', count: 8, side: 4.4 },
    feather: { frame: 'fx-feather', count: 1, side: 2.3 },
    leaf: { frame: 'fx-leaf', count: 4, side: 2.6 },
    sparkle: { frame: 'fx-glint', count: 6, side: 6, played: true },
};

/** The bottom centre of cell c,r, where a piece stands. */
function foot(c: number, r: number) {
    return { x: ORIGIN_X + c * TILE + TILE / 2, y: ORIGIN_Y + (r + 1) * TILE };
}

export class PieceJuice {
    private kicks = new Map<string, { kind: Kick; at: number }>();
    private bits: Bit[] = [];
    private g: Phaser.GameObjects.Graphics;
    private glow: Phaser.GameObjects.Graphics;
    /** When each running fan last let a mote go, by cell. */
    private fanAt = new Map<string, number>();
    /** When each hourglass next glints, by cell. */
    private glintAt = new Map<string, number>();
    /** How far each lantern's flame leans now, toward the nearest rat (−1..1), by cell. */
    private lean = new Map<string, number>();
    /** Bursts waiting for their moment (a kick can be for a step still on its way), in world time. */
    private pending: Array<{ at: number; go: () => void }> = [];
    /** The painted bits, and the glints that shine (added light). */
    private sprites: SpritePool;
    private shine: SpritePool;
    private painted: boolean;
    /** The little creatures living on the pieces. */
    readonly critters: Critters;

    constructor(scene: Phaser.Scene) {
        this.g = scene.add.graphics().setDepth(3.5);
        this.glow = scene.add.graphics().setDepth(3.6).setBlendMode(Phaser.BlendModes.ADD);
        this.sprites = new SpritePool(scene, 3.5);
        this.shine = new SpritePool(scene, 3.6);
        this.painted = scene.textures.get(ATLAS).has('fx-dust-0') && scene.textures.get(ATLAS).has('fx-glint-5');
        this.critters = new Critters(scene);
    }

    /** Something happened to the piece at c,r at world time `at`. */
    kick(c: number, r: number, kind: Kick, at: number) {
        this.kicks.set(`${c},${r}`, { kind, at });
        const f = foot(c, r);
        const later = (go: () => void) => this.pending.push({ at, go });
        // Dust shaken off the whole lid, rising a little and spreading.
        if (kind === 'box') later(() => this.burst('dust', f.x, f.y - TILE + 8, 7, { spread: 22, up: 18, wide: 16, size: 0.6 }));
        // Sawdust kicked off the slope where the paws push, light against the dark wood.
        if (kind === 'ramp') later(() => this.burst('saw', f.x, f.y - 18, 9, { spread: 45, up: 90, wide: 12, size: 1.6 }));
        // A plank lies at the bottom of its cell: dust sifts down from under it.
        if (kind === 'plank-step') later(() => this.burst('sift', f.x, f.y + 1, 3, { spread: 8, up: -22, wide: 14, size: 0.45 }));
        if (kind === 'plank-land') later(() => this.burst('sift', f.x, f.y + 1, 5, { spread: 12, up: -26, wide: 16, size: 0.55 }));
        if (kind === 'catapult') later(() => this.burst('feather', f.x + rnd(-4, 4), f.y - TILE * 0.7, 1, { spread: 20, up: 60 }));
        if (kind === 'cheese') later(() => this.burst('crumb', f.x, f.y - 16, 9, { spread: 55, up: 140, wide: 8, size: 1.5 }));
    }

    /** Straw from hay a rat landed in. */
    straw(c: number, r: number) {
        const f = foot(c, r);
        this.burst('straw', f.x, f.y - 16, 11, { spread: 65, up: 130, wide: 12 });
    }

    private burst(kind: BitKind, x: number, y: number, n: number, { spread = 20, up = 40, wide = 4, size = 1 } = {}) {
        for (let i = 0; i < n; i++) {
            this.bits.push({
                kind,
                x: x + rnd(-wide, wide), y: y + rnd(-2, 2),
                vx: rnd(-spread, spread), vy: -up * rnd(0.6, 1.1),
                rot: rnd(0, Math.PI * 2), spin: rnd(-6, 6),
                size: size * (kind === 'dust' || kind === 'sift' ? rnd(3, 5) : kind === 'straw' ? rnd(5, 8) : kind === 'feather' ? 9 : kind === 'leaf' ? 5 : rnd(1.2, 2.2)),
                age: 0,
                life: kind === 'feather' ? 2400 : kind === 'straw' ? 1300 : kind === 'dust' ? 700 : kind === 'leaf' ? 1600 : kind === 'mote' ? 1100 : 600,
                seed: Math.random() * 10,
            });
        }
    }

    /** The pose of a piece at c,r now: its own little life while it waits, and what was done to it. */
    pose(kind: Tool, c: number, r: number, time: number, elapsed: number): Pose {
        const kick = this.kicks.get(`${c},${r}`);
        const u = kick ? time - kick.at : Infinity;
        const p = { ...REST };
        switch (kind) {
            case 'block':
                // After the bump sheet, the box rocks on its bottom edge and settles.
                if (kick?.kind === 'box' && u > 230 && u < 1600) p.rot = 0.05 * decay(u - 230, 260) * wave(u - 230, 190);
                break;
            case 'ladder':
                // Each rung climbed: the ladder gives a little under the paw and springs back.
                if (kick?.kind === 'rung' && u < 700) p.sy = 1 - 0.02 * decay(u, 150) * Math.cos((2 * Math.PI * u) / 170);
                break;
            case 'ramp':
                // After the board's own spring, a quick hum like a plucked string.
                if (kick?.kind === 'ramp' && u > 250 && u < 1500) p.rot = 0.012 * decay(u - 250, 320) * wave(u - 250, 70);
                break;
            case 'gate': {
                // Waiting it creaks on its hinges; after a clap it swings to and fro and settles.
                let swing = 0.12 * Math.sin(elapsed / 850 + c * 1.7) + 0.05 * Math.sin(elapsed / 330 + r);
                if (kick?.kind === 'gate' && u > 230 && u < 2200) swing += 0.55 * decay(u - 230, 420) * wave(u - 230, 330);
                p.sx = Math.cos(swing);
                break;
            }
            case 'plank':
                if (kick?.kind === 'plank-step' && u < 500) p.dy = 1.2 * decay(u, 120) * wave(u, 45);
                // After the sag sheet of a landing, the plank bounces like a springboard.
                if (kick?.kind === 'plank-land' && u > 380 && u < 2000) p.dy = 3 * decay(u - 380, 350) * wave(u - 380, 230);
                break;
            case 'catapult':
                // Rocking a little while it waits; after a throw the arm recoils to and fro.
                p.rot = 0.012 * Math.sin(elapsed / 700 + c);
                if (kick?.kind === 'catapult' && u > 450 && u < 2200) p.rot += 0.035 * decay(u - 450, 380) * wave(u - 450, 210);
                break;
            case 'hourglass':
                // A little pop of the glass as a rat turns it.
                if (kick?.kind === 'hourglass' && u < 600) {
                    const s = u < 300 ? 0.08 * Math.sin((Math.PI * u) / 300) : 0;
                    p.sx = 1 + s;
                    p.sy = 1 + s;
                }
                break;
            case 'cheese':
                // At each bite the cheese hops and lands with a squash.
                if (kick?.kind === 'cheese' && u < 420) {
                    p.dy = u < 220 ? -5 * Math.sin((Math.PI * u) / 220) : 0;
                    const land = u >= 220 ? Math.sin((Math.PI * (u - 220)) / 200) : 0;
                    p.sy = 1 - 0.12 * land;
                    p.sx = 1 + 0.08 * land;
                }
                break;
        }
        return p;
    }

    /** Ongoing life drawn this frame: motes from running fans, glints on hourglasses, lanterns leaning. */
    private ambient(world: World, elapsed: number, delta: number) {
        for (let r = 0; r < world.items.length; r++) {
            for (let c = 0; c < world.items[r].length; c++) {
                const item = world.items[r][c];
                if (!item) continue;
                const key = `${c},${r}`;
                const f = foot(c, r);
                if (item.kind === 'fan' && world.running) {
                    const last = this.fanAt.get(key) ?? -Infinity;
                    if (elapsed - last > 110) {
                        this.fanAt.set(key, elapsed);
                        const dir = itemDir(item);
                        const leaf = Math.random() < 0.07;
                        this.bits.push({
                            kind: leaf ? 'leaf' : 'mote',
                            x: f.x + dir * 14, y: f.y - rnd(8, 34),
                            vx: dir * rnd(110, 170), vy: rnd(-8, 8),
                            rot: rnd(0, 6), spin: rnd(-5, 5), size: leaf ? 5 : rnd(1, 1.8),
                            age: 0, life: leaf ? 1600 : 1100, seed: Math.random() * 10,
                        });
                    }
                }
                if (item.kind === 'hourglass') {
                    const next = this.glintAt.get(key) ?? elapsed + rnd(200, 900);
                    if (elapsed >= next) {
                        this.bits.push({
                            kind: 'sparkle', x: f.x + rnd(-5, 5), y: f.y - (Math.random() < 0.5 ? rnd(8, 14) : rnd(26, 32)),
                            vx: 0, vy: 0, rot: 0, spin: 0, size: rnd(2, 3.2), age: 0, life: 420, seed: 0,
                        });
                        this.glintAt.set(key, elapsed + rnd(500, 1300));
                    } else if (!this.glintAt.has(key)) this.glintAt.set(key, next);
                }
                if (item.kind === 'lantern') {
                    // The flame reaches toward a rat passing within a cell and a half, and flickers.
                    let target = 0;
                    let near = 0;
                    for (const rat of world.rats) {
                        if (rat.saved || rat.died) continue;
                        const dx = rat.c + (rat.moving ? (rat.toC - rat.fromC) * rat.t : 0) - c;
                        const dy = rat.r - r;
                        const d = Math.hypot(dx, dy);
                        if (d < 1.6 && 1.6 - d > near) {
                            near = 1.6 - d;
                            target = Math.sign(dx) || 0;
                        }
                    }
                    const was = this.lean.get(key) ?? 0;
                    const now = was + (target * Math.min(1, near) - was) * (1 - Math.exp(-delta / 120));
                    this.lean.set(key, now);
                    const flicker = 0.5 + 0.5 * Math.sin(elapsed / 55 + c) * Math.sin(elapsed / 83 + r);
                    const strength = Math.abs(now);
                    if (strength > 0.02) {
                        const x = f.x + now * 4;
                        // The flame burns inside the glass, about a third of the way up the lantern.
                        const y = f.y - TILE * 0.36;
                        this.glow.fillStyle(0xffb04a, 0.22 * strength * (0.6 + 0.4 * flicker));
                        this.glow.fillCircle(x, y, 9 + 3 * flicker);
                        this.glow.fillStyle(0xfff0b0, 0.35 * strength * (0.5 + 0.5 * flicker));
                        this.glow.fillEllipse(x + now * 1.5, y - 2, 4, 7 + 2 * flicker);
                    }
                }
            }
        }
    }

    /** Scene time of the last frame drawn, so each frame moves the bits by its own length. */
    private last = -1;

    /** Moves and draws the bits; call once a frame after the pieces, with the scene's running time. */
    draw(world: World, elapsed: number) {
        const delta = this.last < 0 ? 16 : Math.max(0, elapsed - this.last);
        this.last = elapsed;
        this.g.clear();
        this.glow.clear();
        this.sprites.begin();
        this.shine.begin();
        const due = this.pending.filter((item) => item.at <= world.time);
        this.pending = this.pending.filter((item) => item.at > world.time);
        for (const item of due) item.go();
        this.ambient(world, elapsed, delta);
        const dt = Math.min(delta, 50) / 1000;
        for (const b of this.bits) {
            b.age += delta;
            const fall = FALL[b.kind];
            b.vy += fall.g * dt;
            b.vx *= Math.exp(-fall.drag * dt);
            b.vy *= Math.exp(-fall.drag * dt * (b.kind === 'feather' || b.kind === 'leaf' ? 2.5 : 1));
            // Light things sway from side to side as they come down.
            const sway = b.kind === 'feather' || b.kind === 'leaf' ? 26 * Math.sin(b.age / 260 + b.seed) * dt * 3 : b.kind === 'mote' ? 10 * Math.sin(b.age / 140 + b.seed) * dt : 0;
            b.x += b.vx * dt + sway;
            b.y += b.vy * dt;
            b.rot += b.spin * dt * (b.kind === 'feather' ? 0.2 : 1);
            const k = b.age / b.life;
            const fade = Math.min(1, (1 - k) * 3) * Math.min(1, b.age / 60);
            this.drawBit(b, k, fade);
        }
        this.bits = this.bits.filter((b) => b.age < b.life);
        this.sprites.end();
        this.shine.end();
        this.critters.draw(world, elapsed, delta, (c, r) => this.kicks.get(`${c},${r}`));
    }

    private drawBit(b: Bit, k: number, fade: number) {
        const art = this.painted ? ART[b.kind] : undefined;
        if (art) {
            // A puff or glint plays its frames over its life; other bits keep one variant throughout.
            const index = art.played ? Math.min(art.count - 1, Math.floor(k * art.count)) : Math.floor(b.seed * 10) % art.count;
            const glint = b.kind === 'sparkle';
            const image = (glint ? this.shine : this.sprites).take(`${art.frame}-${index}`);
            const side = b.size * art.side;
            const tilt = b.kind === 'feather' ? b.rot + 0.5 * Math.sin(b.age / 260 + b.seed) : b.rot;
            image.setScale(side / image.frame.realWidth).setPosition(b.x, b.y).setRotation(art.played ? 0 : tilt)
                .setBlendMode(glint ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
                .setAlpha(glint ? 1 : b.kind === 'dust' || b.kind === 'sift' ? 0.85 * fade : fade);
            return;
        }
        const g = this.g;
        const along = (len: number) => ({ x: Math.cos(b.rot) * len, y: Math.sin(b.rot) * len });
        switch (b.kind) {
            case 'dust':
            case 'sift': {
                const s = b.size * (1 + k * 1.8);
                g.fillStyle(0xa48c6a, 0.3 * fade * (1 - k));
                g.fillCircle(b.x, b.y, s);
                g.fillStyle(0xeadcc0, 0.45 * fade * (1 - k));
                g.fillCircle(b.x, b.y - 1, s * 0.55);
                break;
            }
            case 'straw': {
                const a = along(b.size / 2);
                g.lineStyle(1.6, 0xe8c060, 0.9 * fade);
                g.lineBetween(b.x - a.x, b.y - a.y, b.x + a.x, b.y + a.y);
                g.lineStyle(0.8, 0xfff0b0, 0.7 * fade);
                g.lineBetween(b.x - a.x * 0.6, b.y - a.y * 0.6, b.x + a.x * 0.2, b.y + a.y * 0.2);
                break;
            }
            case 'saw':
                g.fillStyle(0xe8c48a, fade);
                g.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
                break;
            case 'crumb':
                g.fillStyle(0xf5c542, fade);
                g.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size * 1.3, b.size);
                g.fillStyle(0xfff1a8, 0.8 * fade);
                g.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size * 0.6, b.size * 0.5);
                break;
            case 'mote':
                g.fillStyle(0xf0e2c4, 0.55 * fade);
                g.fillCircle(b.x, b.y, b.size);
                break;
            case 'leaf': {
                const a = along(b.size);
                const n = { x: -a.y * 0.45, y: a.x * 0.45 };
                g.fillStyle(0x8a9a3c, 0.95 * fade);
                g.fillTriangle(b.x - a.x, b.y - a.y, b.x + n.x, b.y + n.y, b.x + a.x, b.y + a.y);
                g.fillStyle(0x6f7f2c, 0.95 * fade);
                g.fillTriangle(b.x - a.x, b.y - a.y, b.x - n.x, b.y - n.y, b.x + a.x, b.y + a.y);
                break;
            }
            case 'feather': {
                // A soft curved vane on a quill, tipping as it drifts.
                const tilt = b.rot + 0.5 * Math.sin(b.age / 260 + b.seed);
                const ax = Math.cos(tilt) * b.size;
                const ay = Math.sin(tilt) * b.size;
                const nx = -ay * 0.28;
                const ny = ax * 0.28;
                g.fillStyle(0xf7f1e6, 0.95 * fade);
                g.fillTriangle(b.x - ax, b.y - ay, b.x + nx, b.y + ny, b.x + ax * 0.8, b.y + ay * 0.8);
                g.fillStyle(0xe2d8c8, 0.95 * fade);
                g.fillTriangle(b.x - ax, b.y - ay, b.x - nx * 0.7, b.y - ny * 0.7, b.x + ax * 0.8, b.y + ay * 0.8);
                g.lineStyle(0.8, 0xb8a98e, fade);
                g.lineBetween(b.x - ax * 1.15, b.y - ay * 1.15, b.x + ax, b.y + ay);
                break;
            }
            case 'sparkle': {
                const s = b.size * Math.sin(Math.PI * k);
                this.glow.fillStyle(0xfff2b8, 0.9 * Math.sin(Math.PI * k));
                this.glow.fillTriangle(b.x - s, b.y, b.x, b.y - s * 0.25, b.x + s, b.y);
                this.glow.fillTriangle(b.x - s, b.y, b.x, b.y + s * 0.25, b.x + s, b.y);
                this.glow.fillTriangle(b.x, b.y - s, b.x - s * 0.25, b.y, b.x, b.y + s);
                this.glow.fillTriangle(b.x, b.y - s, b.x + s * 0.25, b.y, b.x, b.y + s);
                break;
            }
        }
    }
}
