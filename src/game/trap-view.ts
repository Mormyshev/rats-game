import * as Phaser from 'phaser';
import { ART_SCALE, ATLAS } from './assets';
import { animRef, GOAL_BURROW } from './board-view';
import type { Rat, World } from './logic';
import { ORIGIN_X, ORIGIN_Y, ROWS, TILE } from './theme';
import { boardTexture, cellsTexture, CELL, noise, smooth, type Solid } from './trap-paint';
import { drawCellar, drawDarkness, drawWater, drawTricks } from './trap-draw-cellar';
import { drawMachines } from './trap-draw-machines';
import { TrapArt } from './trap-art';
import { plainTile, TRAP_TIMING, type TrapEvent, type Traps } from './traps';

/**
 * Draws hidden traps and level machines over the board (the rules are in traps.ts).
 * A trap the player has already found (`known`) is drawn revealed from the start.
 */

export interface Chunk { image: Phaser.GameObjects.Image; vx: number; vy: number; vr: number; y0: number }
export interface Crumb { x: number; y: number; vx: number; vy: number; life: number; color: number }

export interface DrawCtx {
    scene: Phaser.Scene;
    world: World;
    traps: Traps;
    /** Under pieces and rats. */
    o: Phaser.GameObjects.Graphics;
    /** Over everything on the board. */
    top: Phaser.GameObjects.Graphics;
    /** World time (trap moments are stamped with it). */
    now: number;
    /** Scene time, for idle motion before the run. */
    real: number;
    delta: number;
    known: Set<string>;
    view: TrapView;
    /** Painted trap pictures, taken fresh every frame. */
    art: TrapArt;
}

const CRACK: Array<Array<[number, number]>> = [
    [[19, 0], [21, 6], [17, 12], [22, 19], [20, 27], [25, 35], [24, 42]],
    [[22, 19], [29, 22], [33, 29], [38, 31]],
    [[17, 12], [11, 16], [8, 22]],
];

/** The turnstile's sheets: 12 frames at 30 a second. */
const TURNSTILE_FRAMES = 12;
const TURNSTILE_FRAME_MS = 33;
const cellX = (c: number) => ORIGIN_X + c * TILE;
const cellY = (r: number) => ORIGIN_Y + r * TILE;

export class TrapView {
    readonly o: Phaser.GameObjects.Graphics;
    readonly top: Phaser.GameObjects.Graphics;
    chunks: Chunk[] = [];
    crumbs: Crumb[] = [];
    dust: Array<{ x: number; y: number; at: number }> = [];
    private real = 0;
    private closed: Phaser.GameObjects.Image | null = null;
    private closedAt = -1;
    private crumbleTiles = new Map<string, Phaser.GameObjects.Image>();
    private ghostImages = new Map<string, Phaser.GameObjects.Image>();
    private bridgeImages = new Map<string, Phaser.GameObjects.Image>();
    private flaps: Phaser.GameObjects.Image[] = [];
    private cover: { images: Phaser.GameObjects.Image[]; c0: number; c1: number; r1: number; revealAt: number } | null = null;
    private looseImages = new Map<string, { image: Phaser.GameObjects.Image; downKey: string }>();
    private dominoImages = new Map<string, Phaser.GameObjects.Image>();
    darkness: { texture: Phaser.Textures.CanvasTexture; image: Phaser.GameObjects.Image } | null = null;
    /** Lanterns shown as hints (not placed yet): they light the dark a little. Set by the scene each frame. */
    ghostLights: Array<[number, number]> = [];
    /** The daisy hat: before «Пуск», hidden traps not found yet twinkle faintly. */
    sense = false;
    /** The miner's helmet: a wider light round each rat in the dark, and the cage lit too. */
    lamp = false;
    readonly art: TrapArt;
    /** The level's goal burrow (board-view draws it); the clock bars it. */
    goalCage: Phaser.GameObjects.Image | null = null;
    /** The goal burrow's pictures, hidden while bricks cover the real one. */
    cageLayers: Phaser.GameObjects.Image[] = [];
    /** Loose pictures of pieces (carried by the crow, dropped by the magnet). */
    readonly props = new Map<string, Phaser.GameObjects.Image>();

    constructor(private scene: Phaser.Scene, private world: World, private traps: Traps, readonly known: Set<string>) {
        const marks = traps.marks;
        const at = (c: number, r: number) => marks[r]?.[c] ?? '#';
        const brick: Solid = (c, r) => plainTile(at(c, r)) === '#' && !'CIBNTLDO%&'.includes(at(c, r));
        this.o = scene.add.graphics().setDepth(1.1);
        this.top = scene.add.graphics().setDepth(4.2);
        this.art = new TrapArt(scene);

        // Spikes under a ceiling hang from it, points down.
        for (const child of scene.children.list) {
            if (child instanceof Phaser.GameObjects.Image && child.name === GOAL_BURROW) {
                this.goalCage = child;
                this.cageLayers.push(child);
            }
            if (!(child instanceof Phaser.GameObjects.Image) || child.frame.name !== 'spikes') continue;
            const r = Math.round((child.y - ORIGIN_Y) / TILE) - 1;
            const c = Math.floor((child.x - ORIGIN_X) / TILE);
            if (r > 0 && at(c, r - 1) === '#' && at(c, r + 1) !== '#') child.setFlipY(true).setY(cellY(r) + child.displayHeight);
        }

        // The shaft under a false floor or a trapdoor stays painted over until it opens.
        const shaft = new Set<string>();
        for (const t of [...traps.crumbles, ...(traps.trapdoor?.cells.map(([c, r]) => ({ c, r })) ?? [])]) {
            for (let y = t.r + 1; y < ROWS && (at(t.c, y) === '.' || at(t.c, y) === 'X'); y++) shaft.add(`${t.c},${y}`);
        }
        const closedSolid: Solid = (x, y) => brick(x, y) || at(x, y) === 'C' || at(x, y) === 'T' || shaft.has(`${x},${y}`);
        if (shaft.size > 0) {
            this.closed = scene.add.image(ORIGIN_X, ORIGIN_Y, boardTexture(scene, 'trap-closed', closedSolid, (x, y) => closedSolid(x, y) && at(x, y) !== 'C' && at(x, y) !== 'T'))
                .setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1.6);
        }
        for (const crumble of traps.crumbles) {
            const key = `trap-crumble-${crumble.c}-${crumble.r}`;
            this.crumbleTiles.set(`${crumble.c},${crumble.r}`, scene.add.image(cellX(crumble.c), cellY(crumble.r), cellsTexture(scene, key, closedSolid, crumble.c, crumble.r))
                .setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1.62));
        }
        for (const ghost of traps.ghosts) {
            const key = `trap-ghost-${ghost.c}-${ghost.r}`;
            this.ghostImages.set(`${ghost.c},${ghost.r}`, scene.add.image(cellX(ghost.c), cellY(ghost.r), cellsTexture(scene, key, (x, y) => x === ghost.c && y === ghost.r, ghost.c, ghost.r))
                .setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1.04).setTint(0xdce8ff).setAlpha(0));
        }
        if (traps.bridge) {
            const solid: Solid = (x, y) => brick(x, y) || at(x, y) === 'N';
            for (const [c, r] of traps.bridge.cells) {
                this.bridgeImages.set(`${c},${r}`, scene.add.image(cellX(c), cellY(r), cellsTexture(scene, `trap-bridge-${c}-${r}`, solid, c, r))
                    .setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1.04).setTint(0xdce8ff).setAlpha(0));
            }
        }
        const trapdoor = traps.trapdoor;
        if (trapdoor) {
            this.flaps = trapdoor.cells.map(([c, r], i) => {
                const left = i < trapdoor.cells.length / 2;
                return scene.add.image(cellX(left ? c : c + 1), cellY(r), cellsTexture(scene, `trap-flap-${c}-${r}`, closedSolid, c, r))
                    .setOrigin(left ? 0 : 1, 0).setScale(1 / ART_SCALE).setDepth(1.63);
            });
            const cage = trapdoor.cage;
            if (cage.length > 0) {
                const c0 = Math.min(...cage.map(([c]) => c));
                const c1 = Math.max(...cage.map(([c]) => c));
                const r1 = Math.max(...cage.map(([, r]) => r));
                // The fake: a burrow too, but an old caved-in one, paler and dusty — a fair tell for a
                // sharp eye (its own picture once drawn, else the burrow faded).
                const painted = scene.textures.get(ATLAS).has('burrow-fake');
                const image = scene.add.image(ORIGIN_X + ((c0 + c1 + 1) / 2) * TILE, cellY(r1 + 1) + 1, ATLAS, painted ? 'burrow-fake' : 'hole').setOrigin(0.5, 1).setDepth(1.64);
                image.setScale(Math.min((TILE + 8) / image.frame.realWidth, (TILE - 6) / image.frame.realHeight));
                if (!painted) image.setTint(0xc9bba6);
            }
            // Until the fake burrow gives itself away, the real one is bricked over.
            const real: Array<[number, number]> = [];
            for (let r = 0; r < ROWS; r++) for (let c = 0; c < marks[r].length; c++) if (at(c, r) === 'G' || at(c, r) === 'g') real.push([c, r]);
            if (!known.has(this.trapdoorId()) && real.length > 0) {
                const c0 = Math.min(...real.map(([c]) => c));
                const c1 = Math.max(...real.map(([c]) => c));
                const r1 = Math.max(...real.map(([, r]) => r));
                const inCover = (x: number, y: number) => x >= c0 && x <= c1 && y >= r1 - 1 && y <= r1;
                const solid: Solid = (x, y) => brick(x, y) || inCover(x, y);
                const images: Phaser.GameObjects.Image[] = [];
                for (let y = r1 - 1; y <= r1; y++) {
                    for (let x = c0; x <= c1; x++) {
                        images.push(scene.add.image(cellX(x) + TILE / 2, cellY(y) + TILE / 2, cellsTexture(scene, `trap-cover-${x}-${y}`, solid, x, y))
                            .setScale(1 / ART_SCALE).setDepth(1.65));
                    }
                }
                this.cover = { images, c0, c1, r1, revealAt: -1 };
                // The burrow would show through the bricks: it stays hidden until the cover falls.
                for (const layer of this.cageLayers) layer.setVisible(false);
            }
        }
        for (const loose of traps.looses) {
            const image = scene.add.image(cellX(loose.c), cellY(loose.r), cellsTexture(scene, `trap-loose-${loose.c}-${loose.r}`, (x, y) => brick(x, y) || (x === loose.c && y === loose.r), loose.c, loose.r))
                .setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1.04);
            const downKey = cellsTexture(scene, `trap-loose-down-${loose.c}-${loose.r}`, (x, y) => brick(x, y) || (x === loose.c && y === loose.land), loose.c, loose.land);
            this.looseImages.set(`${loose.c},${loose.r}`, { image, downKey });
        }
        for (const domino of traps.dominoes) {
            const h = domino.bottom - domino.top + 1;
            const key = cellsTexture(scene, `trap-domino-${domino.c}-${domino.top}`, (x, y) => x === domino.c && y >= domino.top && y <= domino.bottom, domino.c, domino.top, 1, h);
            // Pivot at the bottom right corner: it topples right, over the pit.
            this.dominoImages.set(`${domino.c},${domino.top}`, scene.add.image(cellX(domino.c + 1), cellY(domino.bottom + 1), key)
                .setOrigin(1, 1).setScale(1 / ART_SCALE).setDepth(1.05));
        }
        const mirror = traps.mirror;
        if (mirror) {
            const w = (mirror.c1 - mirror.c0 + 1) * TILE;
            const h = (mirror.r1 - mirror.r0 + 1) * TILE;
            scene.add.nineslice(cellX(mirror.c0) + w / 2, cellY(mirror.r0) + h / 2, ATLAS, 'mirror-zone', w * ART_SCALE, h * ART_SCALE, 30, 30, 30, 30)
                .setScale(1 / ART_SCALE).setDepth(1.09).setAlpha(0.85);
        }
        if (traps.config.dark) {
            const key = 'trap-dark';
            if (scene.textures.exists(key)) scene.textures.remove(key);
            const texture = scene.textures.createCanvas(key, 320, 180);
            if (texture) this.darkness = { texture, image: scene.add.image(0, 0, key).setOrigin(0, 0).setScale(4).setDepth(4.1) };
        }
    }

    trapdoorId(): string {
        const t = this.traps.trapdoor;
        return t ? `trapdoor@${t.cells[0][0]},${t.cells[0][1]}` : '';
    }

    /** Rats this view hides (in a pipe). */
    hides(rat: Rat): boolean {
        return this.traps.inPipe(rat);
    }

    /** A pose that replaces the run cycle: a stiff slide on oil, legs going nowhere in a web. */
    pose(rat: Rat): string | undefined {
        if (this.traps.sliding.has(rat.id) && rat.kind === 'walk') return 'rat-run-0';
        if (!rat.moving && rat.hold > 0 && this.traps.webs.some((web) => web.caught.has(rat.id))) return `rat-run-${Math.floor(this.real / 45) % 8}`;
        return undefined;
    }

    /** Effects for the moments the rules report. */
    onEvents(events: TrapEvent[]) {
        for (const e of events) {
            const x = cellX(e.c) + TILE / 2;
            const y = cellY(e.r + 1);
            if (e.kind === 'crack') this.crumbleDust(e.c, e.r, 4);
            if (e.kind === 'collapse') this.collapse(e.c, e.r);
            if (e.kind === 'trapdoor') {
                this.closedAt = this.real;
                if (this.cover) this.cover.revealAt = this.real + 600;
            }
            if (e.kind === 'loose-land') {
                for (const loose of this.traps.looses) {
                    if (loose.c !== e.c || loose.land !== e.r) continue;
                    const entry = this.looseImages.get(`${loose.c},${loose.r}`);
                    entry?.image.setTexture(entry.downKey).setY(cellY(loose.land)).setRotation(0);
                }
                this.crumbleDust(e.c, e.r, 10);
                this.dust.push({ x, y, at: this.real });
            }
            if (e.kind === 'snare') this.hayBurst(e.c, e.r);
            if (e.kind === 'domino-land' || e.kind === 'soft-landing' || e.kind === 'sneak' || e.kind === 'pipe-out' || e.kind === 'pipe-in') this.dust.push({ x, y, at: this.real });
            if (e.kind === 'rocks') {
                for (const [c, r] of this.traps.noise?.rocks ?? []) this.crumbleDust(c, r, 10);
            }
            if (e.kind === 'rusty-break') this.crumbleDust(e.c, e.r, 8);
        }
    }

    crumbleDust(c: number, r: number, count: number) {
        for (let i = 0; i < count; i++) {
            this.crumbs.push({
                x: cellX(c) + 12 + Math.random() * 24, y: cellY(r) + 6 + Math.random() * 30,
                vx: (Math.random() - 0.5) * 30, vy: 20 + Math.random() * 40, life: 500 + Math.random() * 300, color: 0x6b4a33,
            });
        }
    }

    private hayBurst(c: number, r: number) {
        const x = cellX(c) + TILE / 2;
        const y = cellY(r + 1) - 8;
        for (let i = 0; i < 22; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
            const v = 90 + Math.random() * 120;
            this.crumbs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 500 + Math.random() * 350, color: i % 2 ? 0xd2ad55 : 0x9c7a34 });
        }
    }

    /** The false floor breaks into four pieces that tumble down the shaft. */
    private collapse(c: number, r: number) {
        this.closedAt = this.real;
        const tile = this.crumbleTiles.get(`${c},${r}`);
        if (!tile) return;
        tile.setVisible(false);
        for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
            const image = this.scene.add.image(cellX(c) + (qx + 0.5) * (TILE / 2), cellY(r) + (qy + 0.5) * (TILE / 2), tile.texture.key)
                .setScale(1 / ART_SCALE).setCrop(qx * (CELL / 2), qy * (CELL / 2), CELL / 2, CELL / 2)
                .setOrigin(0.25 + 0.5 * qx, 0.25 + 0.5 * qy).setDepth(1.66);
            this.chunks.push({
                image, vx: (qx === 0 ? -1 : 1) * (2 + Math.random() * 4), vy: -10 - Math.random() * 20 + qy * 30,
                vr: (qx === 0 ? -1 : 1) * (0.8 + Math.random() * 0.9), y0: image.y,
            });
        }
        this.crumbleDust(c, r, 14);
    }

    update(delta: number) {
        this.real += delta;
        this.o.clear();
        this.top.clear();
        const d: DrawCtx = {
            scene: this.scene, world: this.world, traps: this.traps, o: this.o, top: this.top,
            now: this.world.time, real: this.real, delta, known: this.known, view: this, art: this.art,
        };
        this.art.begin();
        if (this.closed && this.closedAt >= 0) this.closed.setAlpha(1 - smooth((this.real - this.closedAt) / 160));
        this.particles(delta);
        this.drawCrumbles(d);
        this.drawGhosts(d);
        this.drawBridge(d);
        this.drawTrapdoor(d);
        this.drawLoose(d);
        this.drawSnares(d);
        this.drawTurns(d);
        this.drawGate(d);
        drawCellar(d);
        drawTricks(d);
        drawMachines(d);
        this.drawDominoes(d);
        this.drawDust(d);
        this.drawSense(d);
        this.art.end();
    }

    /** Drawn after the rats: water over them, then the darkness over everything. */
    updateOver() {
        const d: DrawCtx = {
            scene: this.scene, world: this.world, traps: this.traps, o: this.o, top: this.top,
            now: this.world.time, real: this.real, delta: 0, known: this.known, view: this, art: this.art,
        };
        drawWater(d);
        drawDarkness(d);
    }

    private particles(delta: number) {
        const step = delta / 1000;
        for (const chunk of this.chunks) {
            chunk.vy += 1500 * step;
            chunk.image.x += chunk.vx * step;
            chunk.image.y += chunk.vy * step;
            chunk.image.rotation += chunk.vr * step;
            chunk.image.setAlpha(Math.max(0, 1 - Math.max(0, chunk.image.y - chunk.y0 - 70) / 90));
        }
        this.chunks = this.chunks.filter((chunk) => {
            if (chunk.image.alpha > 0) return true;
            chunk.image.destroy();
            return false;
        });
        for (const crumb of this.crumbs) {
            crumb.life -= delta;
            crumb.vy += 600 * step;
            crumb.x += crumb.vx * step;
            crumb.y += crumb.vy * step;
            if (crumb.life <= 0) continue;
            this.top.fillStyle(crumb.color, Math.min(1, crumb.life / 300));
            this.top.fillRect(crumb.x - 1.2, crumb.y - 1.2, 2.4, 2.4);
        }
        this.crumbs = this.crumbs.filter((crumb) => crumb.life > 0);
    }

    private drawDust(d: DrawCtx) {
        for (const puff of this.dust) {
            const k = (this.real - puff.at) / 420;
            if (k < 0 || k >= 1) continue;
            const alpha = 0.7 * (1 - k) * (1 - k);
            for (const side of [-1, 1]) {
                d.top.fillStyle(0xa48c6a, alpha * 0.45);
                d.top.fillCircle(puff.x + side * (5 + k * 16), puff.y - 2 - k * 6, 4 + k * 6);
                d.top.fillStyle(0xeadcc0, alpha * 0.8);
                d.top.fillCircle(puff.x + side * (5 + k * 16), puff.y - 3 - k * 6, 2 + k * 3.5);
            }
        }
        this.dust = this.dust.filter((puff) => this.real - puff.at < 420);
    }

    private drawCrumbles(d: DrawCtx) {
        for (const crumble of this.traps.crumbles) {
            if (crumble.stage === 2) continue;
            const known = d.known.has(`crumble@${crumble.c},${crumble.r}`);
            const tile = this.crumbleTiles.get(`${crumble.c},${crumble.r}`);
            // Before anyone is near, only the top of the crack shows; it runs through once cracked.
            let reach = 0.42;
            let width = 1.2;
            let alpha = 0.8;
            if (crumble.stage === 1 || known) {
                const k = known ? 1 : smooth((d.now - crumble.at) / 260);
                reach = 0.42 + 0.58 * k;
                width = 1.2 + 0.6 * k;
                alpha = 0.8 + 0.15 * k;
            }
            let shake = 0;
            if (crumble.stage === 1) {
                const near = d.world.rats.some((rat) => !rat.saved && !rat.died && !crumble.visitors.has(rat.id)
                    && rat.r === crumble.r - 1 && Math.abs(rat.c + (rat.moving ? (rat.toC - rat.fromC) * rat.t : 0) - crumble.c) < 1.6);
                if (near) shake = Math.sin(this.real / 18) * 0.9;
            }
            tile?.setX(cellX(crumble.c) + shake);
            const x = cellX(crumble.c) + shake;
            const y = cellY(crumble.r);
            const g = d.top;
            g.fillStyle(0x1b0f08, 0.85);
            g.fillTriangle(x + 15.5, y, x + 22.5, y, x + 19.5, y + 3.5);
            CRACK.forEach((line, index) => {
                const share = index === 0 ? reach : Math.max(0, (reach - 0.45) / 0.55);
                if (share <= 0) return;
                const segments = (line.length - 1) * share;
                const points: Array<[number, number]> = [line[0]];
                for (let i = 1; i < line.length; i++) {
                    const f = Math.min(1, segments - (i - 1));
                    if (f <= 0) break;
                    const [ax, ay] = line[i - 1];
                    const [bx, by] = line[i];
                    points.push([ax + (bx - ax) * f, ay + (by - ay) * f]);
                }
                const w = index === 0 ? width : width * 0.75;
                g.lineStyle(w, 0xe6c79c, alpha * 0.32);
                g.beginPath();
                points.forEach(([px, py], i) => (i === 0 ? g.moveTo(x + px + 0.8, y + py + 0.9) : g.lineTo(x + px + 0.8, y + py + 0.9)));
                g.strokePath();
                g.lineStyle(w, 0x1b0f08, alpha);
                g.beginPath();
                points.forEach(([px, py], i) => (i === 0 ? g.moveTo(x + px, y + py) : g.lineTo(x + px, y + py)));
                g.strokePath();
            });
        }
    }

    /** A half-seen ghost brick: tinted, see-through, with a pale rim. Returns the reveal progress. */
    ghostTile(d: DrawCtx, image: Phaser.GameObjects.Image | undefined, x: number, y: number, since: number): number {
        const k = (d.now - since) / 650;
        let alpha = 0.5 + 0.05 * Math.sin(this.real / 480);
        if (k < 1) alpha = k < 0.18 ? (k / 0.18) * 0.95 : 0.95 - 0.45 * smooth((k - 0.18) / 0.82);
        image?.setAlpha(alpha);
        d.art.put('under', 'ghost-glow', x + TILE / 2, y + TILE / 2, TILE + 4, 0.5, 0.5).setAlpha(Math.min(1, alpha + 0.15));
        return k;
    }

    mote(g: Phaser.GameObjects.Graphics, x: number, y: number, fade: number) {
        g.fillStyle(0xf8e9c6, 0.55 * fade);
        g.fillCircle(x, y, 1.4);
        g.fillStyle(0xf8e9c6, 0.14 * fade);
        g.fillCircle(x, y, 3.2);
    }

    private drawGhosts(d: DrawCtx) {
        for (const ghost of this.traps.ghosts) {
            const x = cellX(ghost.c);
            const y = cellY(ghost.r);
            const known = d.known.has(`ghost@${ghost.c},${ghost.r}`);
            if (!ghost.revealed && !known) {
                // Dust drifting along the row meets the hidden wall and slides down its side.
                for (let i = 0; i < 7; i++) {
                    const p = (this.real / 4200 + i / 7) % 1;
                    const hy = y + 7 + ((i * 29) % 26);
                    let mx: number;
                    let my: number;
                    let fade: number;
                    if (p < 0.55) {
                        const k = p / 0.55;
                        mx = x - 1.6 * TILE + k * (1.6 * TILE - 1.5);
                        my = hy + Math.sin(this.real / 600 + i * 1.7) * 1.5 * (1 - k);
                        fade = Math.min(1, k / 0.25);
                    } else {
                        const k = (p - 0.55) / 0.45;
                        mx = x - 1.5;
                        my = hy + (y + TILE - 2 - hy) * k * k;
                        fade = 1 - smooth((k - 0.6) / 0.4);
                    }
                    this.mote(d.o, mx, my, fade);
                }
                continue;
            }
            const k = this.ghostTile(d, this.ghostImages.get(`${ghost.c},${ghost.r}`), x, y, ghost.revealed ? ghost.at : -1e9);
            if (k < 1) {
                const ring = smooth(k);
                d.o.lineStyle(2, 0xeef4ff, 0.8 * (1 - ring));
                d.o.strokeEllipse(x, y + TILE * 0.62, 10 + ring * 46, 14 + ring * 60);
            }
        }
    }

    private drawBridge(d: DrawCtx) {
        const bridge = this.traps.bridge;
        if (!bridge) return;
        const known = d.known.has(`bridge@${bridge.cells[0][0]},${bridge.cells[0][1]}`);
        const xs = bridge.cells.map(([c]) => c);
        const left = cellX(Math.min(...xs));
        const width = (Math.max(...xs) - Math.min(...xs) + 1) * TILE;
        const deck = cellY(bridge.cells[0][1]);
        // Dust settling out of the air comes to rest on the hidden deck.
        for (let i = 0; i < 9; i++) {
            const p = (this.real / 5200 + noise(i)) % 1;
            const mx = left + 6 + noise(i + 40) * (width - 12) + Math.sin(this.real / 900 + i) * (p < 0.45 ? 3 : 0);
            let my: number;
            let fade: number;
            if (p < 0.45) {
                my = deck - 70 + (p / 0.45) * 68.5;
                fade = Math.min(1, p / 0.45 / 0.2);
            } else {
                my = deck - 1.5;
                fade = 1 - smooth((p - 0.8) / 0.2);
            }
            this.mote(d.o, mx, my, fade * (bridge.lit.size === bridge.cells.length || known ? 0.4 : 1));
        }
        for (const [c, r] of bridge.cells) {
            const key = `${c},${r}`;
            const since = bridge.lit.get(key) ?? (known ? -1e9 : undefined);
            if (since === undefined) continue;
            this.ghostTile(d, this.bridgeImages.get(key), cellX(c), cellY(r), since);
        }
    }

    private drawTrapdoor(d: DrawCtx) {
        const trapdoor = this.traps.trapdoor;
        if (trapdoor) {
            const k = trapdoor.open ? smooth((d.now - trapdoor.at) / 200) : 0;
            this.flaps.forEach((flap, i) => {
                const left = i < this.flaps.length / 2;
                const t = d.now - trapdoor.at;
                const swing = k < 1 ? k + Math.sin(k * Math.PI) * 0.12 : 1 + Math.sin(t / 90) * Math.exp(-(t - 200) / 300) * 0.06;
                flap.setRotation((left ? 1 : -1) * (Math.PI / 2) * Math.min(1.1, swing));
            });
            if (!trapdoor.open && d.known.has(this.trapdoorId())) {
                // Known: the hinges show.
                for (const [c, r] of trapdoor.cells) {
                    d.top.lineStyle(1.5, 0xd9534f, 0.6);
                    d.top.strokeRect(cellX(c) + 2, cellY(r) + 1, TILE - 4, 6);
                }
            }
        }
        const cover = this.cover;
        if (!cover) return;
        if (cover.revealAt >= 0 && this.real >= cover.revealAt && cover.images.length > 0) {
            for (const image of cover.images) this.chunks.push({ image, vx: (Math.random() - 0.5) * 40, vy: -60 - Math.random() * 60, vr: (Math.random() - 0.5) * 4, y0: image.y });
            cover.images = [];
            for (const layer of this.cageLayers) layer.setVisible(true);
            this.crumbleDust(cover.c0, cover.r1, 10);
            this.crumbleDust(cover.c1, cover.r1, 10);
            return;
        }
        if (cover.images.length === 0) return;
        // A hairline crack with a glint of cheese in it.
        const x = cellX(cover.c0 + 1) - 3;
        const y = cellY(cover.r1) + 6;
        const crack: Array<[number, number]> = [[0, 0], [3, 8], [-1, 15], [4, 24], [1, 34]];
        d.top.lineStyle(1.4, 0x1b0f08, 0.9);
        d.top.beginPath();
        crack.forEach(([dx, dy], i) => (i === 0 ? d.top.moveTo(x + dx, y + dy) : d.top.lineTo(x + dx, y + dy)));
        d.top.strokePath();
        const g = (this.real % 2600) / 2600;
        if (g < 0.18) {
            const f = Math.sin((g / 0.18) * Math.PI);
            d.top.fillStyle(0xffd34a, 0.9 * f);
            d.top.fillCircle(x + 2, y + 20, 1.8);
            d.top.fillStyle(0xffd34a, 0.25 * f);
            d.top.fillCircle(x + 2, y + 20, 5);
        }
    }

    private drawLoose(d: DrawCtx) {
        for (const loose of this.traps.looses) {
            const entry = this.looseImages.get(`${loose.c},${loose.r}`);
            if (!entry) continue;
            const x = cellX(loose.c);
            const y = cellY(loose.r);
            if (loose.state === 'hang' || loose.state === 'wait') {
                const w = (d.now - loose.wobble) / 420;
                const shake = w >= 0 && w < 1 ? Math.sin(this.real / 16) * 1.4 * (1 - w) : 0;
                entry.image.setX(x + shake).setY(y + 1.5).setRotation(0.025);
                for (let i = 0; i < 14; i++) {
                    const side = i % 2 === 0 ? -1 : 1;
                    const p = (this.real / 1100 + noise(i)) % 1;
                    const sx = (side < 0 ? x - 1.5 : x + TILE + 0.5) + (noise(i + 9) - 0.5) * 2 + side * p * 3;
                    d.top.fillStyle(0xead29c, 0.9 * (1 - p));
                    d.top.fillRect(sx, y + 2 + p * p * (TILE + 60), 2, 2);
                }
                if (d.known.has(`loose@${loose.c},${loose.r}`)) {
                    d.o.lineStyle(1.5, 0xffb070, 0.45 + 0.25 * Math.sin(this.real / 220));
                    d.o.strokeRoundedRect(x + 1, y + 2, TILE - 2, TILE - 2, 4);
                }
            } else if (loose.state === 'fall') {
                const fall = 0.5 * 2600 * ((d.now - loose.at) / 1000) ** 2;
                entry.image.setY(y + Math.min(fall, (loose.land - loose.r) * TILE)).setRotation(0.025);
            }
        }
    }

    private drawSnares(d: DrawCtx) {
        for (const snare of this.traps.snares) {
            const cx = cellX(snare.c) + TILE / 2;
            const floor = cellY(snare.r + 1);
            const hidden = !snare.sprung && !d.known.has(`snare@${snare.c},${snare.r}`);
            if (hidden) {
                // Hay heaped over it; the metal under it glints now and then.
                d.art.put('under', 'hay-tuft', cx, floor + 1, 50);
                const g = (this.real % 3400) / 3400;
                if (g > 0.86) {
                    const f = Math.sin(((g - 0.86) / 0.14) * Math.PI);
                    const gx = cx + 16;
                    const gy = floor - 4;
                    d.top.fillStyle(0xffffff, 0.85 * f);
                    d.top.fillCircle(gx, gy, 1.6);
                    d.top.lineStyle(1, 0xfff6dc, 0.75 * f);
                    d.top.lineBetween(gx - 7 * f, gy, gx + 7 * f, gy);
                    d.top.lineBetween(gx, gy - 4 * f, gx, gy + 4 * f);
                }
                continue;
            }
            const snap = snare.sprung ? smooth((d.now - snare.at) / 90) : 0;
            d.art.put('under', snap > 0.5 ? 'mousetrap-sprung' : 'mousetrap-armed', cx, floor + 1, 46);
            const f = (d.now - snare.at) / 220;
            if (snare.sprung && f < 1) {
                const hy = floor - 8;
                d.top.lineStyle(2, 0xfff2c8, 0.9 * (1 - f));
                for (let i = 0; i < 5; i++) {
                    const a = -Math.PI * (0.15 + 0.7 * (i / 4));
                    d.top.lineBetween(cx + Math.cos(a) * (10 + f * 6), hy + Math.sin(a) * (10 + f * 6), cx + Math.cos(a) * (16 + f * 10), hy + Math.sin(a) * (16 + f * 10));
                }
            }
        }
    }

    /** The turnstile's sign swings round on its post when it flips the way it sends rats. */
    private drawTurns(d: DrawCtx) {
        for (const turn of this.traps.turns) {
            // The painted sheets: «pass» swings the sign from right to left, «turn» back again.
            const sheet = turn.dir === -1 ? 'turnstile-pass' : 'turnstile-turn';
            const index = Math.floor((d.now - turn.at) / TURNSTILE_FRAME_MS);
            const ref = turn.at > -1e8 && index >= 0 && index < TURNSTILE_FRAMES ? animRef(this.scene, `${sheet}-${index}`) : null;
            if (ref) {
                const still = this.scene.textures.getFrame(ATLAS, 'turnstile');
                const height = (40 / still.realWidth) * still.realHeight;
                const image = d.art.put('under', `${sheet}-${index}`, cellX(turn.c) + TILE / 2, cellY(turn.r + 1) + 1, 40, 0.5, 1);
                image.setOrigin(0.5, (ref.y + ref.h) / image.frame.realHeight).setScale(height / ref.h);
                continue;
            }
            const k = smooth((d.now - turn.at) / 260);
            const turned = Math.cos(Math.PI * (1 - k)) * turn.dir;
            const image = d.art.put('under', 'turnstile', cellX(turn.c) + TILE / 2, cellY(turn.r + 1) + 1, 40, 0.3, 1);
            image.setScale(image.scaleX * turned, image.scaleY);
        }
    }

    /** The bars, slid `shift` pixels up into the wall above. */
    drawBars(d: DrawCtx, x0: number, top: number, bottom: number, shift: number) {
        const height = bottom - top;
        if (shift >= height - 2) return;
        const image = d.art.put('under', 'bars-gate', x0 + TILE / 2, top - shift, TILE - 2, 0.5, 0);
        const sy = height / image.frame.realHeight;
        image.setScale(image.scaleX, sy).setCrop(0, shift / sy, image.frame.realWidth, image.frame.realHeight - shift / sy);
    }

    private drawGate(d: DrawCtx) {
        const plate = this.traps.plate;
        const gate = this.traps.gate;
        const o = d.o;
        if (plate) {
            const px = cellX(plate.c) + TILE / 2;
            const top = cellY(plate.r);
            const last = plate.presses[plate.presses.length - 1] ?? -1e9;
            const press = plate.on.size > 0 ? smooth((d.now - last) / 90) : gate?.timed ? 0 : plate.pressed ? 1 : 0;
            d.art.put('under', press > 0.5 ? 'plate-down' : 'plate-up', px, top + 1, 42);
            const glow = Math.max(0, 1 - (d.now - last) / 900);
            if (glow > 0 || (plate.pressed && !gate?.timed)) {
                o.fillStyle(0xe3b23c, 0.35 * glow + (gate?.timed ? 0 : 0.12));
                o.fillEllipse(px, top - 3, 46, 8);
            }
            if (gate) {
                const travel = gate.timed ? TRAP_TIMING.timerSignal : TRAP_TIMING.signal;
                const gx = cellX(gate.c) + TILE / 2;
                const gy = cellY(gate.r0);
                for (const p of plate.presses.slice(-3)) {
                    const s = (d.now - p) / travel;
                    if (s < 0 || s >= 1.3) continue;
                    for (let i = 0; i <= 14; i++) {
                        const f = i / 14;
                        if (f > s) break;
                        const fade = Math.max(0, 1 - (s - f) * 2.2);
                        const sx = px + (gx - px) * f;
                        const sy = top - 4 + (gy - top + 4) * f - Math.sin(f * Math.PI) * 26;
                        const head = f + 1 / 14 > Math.min(s, 1);
                        o.fillStyle(0xe3b23c, 0.22 * fade);
                        o.fillCircle(sx, sy, head ? 8 : 4.5);
                        o.fillStyle(0xffe7a8, 0.95 * fade);
                        o.fillCircle(sx, sy, head ? 3 : 2);
                    }
                }
            }
        }
        if (!gate) return;
        const x0 = cellX(gate.c);
        const top = cellY(gate.r0);
        const bottom = cellY(gate.r1 + 1);
        o.fillStyle(0x140b06, 0.8);
        o.fillRect(x0 + 5, bottom - 2, TILE - 10, 3);
        this.drawBars(d, x0, top, bottom, smooth(gate.k) * (bottom - top));
        if (gate.timed && plate) {
            // The stopwatch over the door: its dial empties as the door's time runs out.
            const cx = x0 + TILE / 2;
            const cy = top - 24;
            d.art.put('under', 'door-clock', cx, cy, 28, 0.5, 0.6);
            const ends = plate.presses.map((p) => p + TRAP_TIMING.timerSignal + TRAP_TIMING.timerOpen).filter((e) => e > d.now);
            const left = ends.length > 0 ? Math.min(1, (Math.max(...ends) - d.now) / TRAP_TIMING.timerOpen) : 0;
            if (left > 0) {
                o.fillStyle(0xe3b23c, 0.9);
                o.slice(cx, cy, 8.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left, false);
                o.fillPath();
            }
        }
    }

    /** Faint pink-white twinkles over the cells of hidden traps not found yet (the daisy hat). */
    private drawSense(d: DrawCtx) {
        if (!this.sense || d.world.running) return;
        const marks = this.traps.marks;
        let i = 0;
        for (let r = 0; r < marks.length; r++) {
            for (let c = 0; c < marks[r].length; c++) {
                if (!'CINTLM!'.includes(marks[r][c])) continue;
                i++;
                if ([...d.known].some((id) => id.endsWith(`@${c},${r}`))) continue;
                const k = ((this.real + noise(i) * 2000) % 1800) / 1800;
                const a = Math.sin(k * Math.PI) ** 2;
                if (a < 0.02) continue;
                const x = cellX(c) + TILE / 2 + (noise(i + 7) - 0.5) * 18;
                const y = cellY(r) + 10 + noise(i + 13) * 16;
                const s = 2.5 + 3.5 * a;
                d.top.fillStyle(0xffd6ec, 0.25 * a);
                d.top.fillCircle(x, y, s * 1.8);
                d.top.fillStyle(0xfff6fb, 0.9 * a);
                d.top.fillTriangle(x - s, y, x, y - 1.2, x, y + 1.2);
                d.top.fillTriangle(x + s, y, x, y - 1.2, x, y + 1.2);
                d.top.fillTriangle(x, y - s, x - 1.2, y, x + 1.2, y);
                d.top.fillTriangle(x, y + s, x - 1.2, y, x + 1.2, y);
            }
        }
    }

    private drawDominoes(d: DrawCtx) {
        for (const domino of this.traps.dominoes) {
            const image = this.dominoImages.get(`${domino.c},${domino.top}`);
            if (!image) continue;
            let angle = 0;
            let drop = 0;
            if (domino.state === 'fall') {
                const k = Math.min(1, (d.now - domino.at) / TRAP_TIMING.domino);
                angle = (Math.PI / 2) * k * k;
                drop = TILE * smooth((k - 0.6) / 0.4);
            } else if (domino.state === 'down') {
                angle = Math.PI / 2;
                drop = TILE;
            }
            image.setRotation(angle).setY(cellY(domino.bottom + 1) + drop);
        }
    }
}
