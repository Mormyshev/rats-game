import * as Phaser from 'phaser';
import type { BoardView } from './board-view';
import { FALL_MS, isSolid, ratProgress, type Dir, type Rat, type World } from './logic';
import { H, ORIGIN_X, ORIGIN_Y, ROWS, TILE, W } from './theme';

/**
 * How falls and deaths look: the drop off a ledge, the long fall down a shaft, the reaction
 * to spikes and saws, and the camera's answer to a death. All of it is presentation only.
 * It reads the world but never changes it, so a run plays out exactly as the solver saw it.
 */

/** Height of the rat's body above its feet; the shaft and hit sheets are pinned there. */
const BODY = 13;
/** Shaft and hit sheets are 120x128 with the body at 60,72. */
const BODY_PIVOT = 72 / 128;
const SHEET_FPS = 30;
const SHAFT_ENTRY = 10;
const SHAFT_LOOP = 14;
const SHAFT_REACH = 6;
const HIT_FRAMES = 12;
/** On a death the first frame of the reaction holds this long: the hit lands. */
const HIT_STOP_MS = 110;
/** The contact pose after a drop shows for this long. */
const CONTACT_MS = 150;
/** Camera shake from trauma: offset is trauma² times this, and trauma fades this much a second. */
const SHAKE_PX = 9;
const TRAUMA_DECAY = 1.3;
const DEATH_TRAUMA = 0.75;
const SHAFT_LANDING_TRAUMA = 0.22;
/** How far above the cell floor a rat on spikes sits: up on the points. */
const SPIKE_LIFT = 22;
const FLASH_ALPHA = 0.16;
const FLASH_MS = 170;

type DeathKind = 'spikes' | 'saw' | 'other';

interface Drop {
    from: number;
    land: number;
    start: number;
    /** Lands on spikes: the fall ends in a death. */
    deadly: boolean;
}

export class RatCinema {
    private drops = new Map<number, Drop>();
    private contacts = new Map<number, number>();
    private deaths = new Map<number, { kind: DeathKind; at: number; c: number; r: number; dir: Dir }>();
    private trauma = 0;
    private clock = 0;
    private flash: Phaser.GameObjects.Rectangle;
    private flashAt = -1e9;

    constructor(private scene: Phaser.Scene, private view: BoardView) {
        this.flash = scene.add.rectangle(0, 0, W, H, 0xfff1dc).setOrigin(0, 0).setDepth(30).setAlpha(0);
    }

    /** Call once a frame after the world has ticked. `delta` is real time. */
    update(world: World, delta: number) {
        this.clock += delta;
        for (const rat of world.rats) {
            if (rat.died && !this.deaths.has(rat.id)) this.onDeath(world, rat);
            const falling = rat.moving && rat.kind === 'fall' && !rat.saved && !rat.died;
            if (falling && !this.drops.has(rat.id)) this.drops.set(rat.id, this.planDrop(world, rat));
            if (!falling && this.drops.has(rat.id) && !rat.died) {
                const drop = this.drops.get(rat.id);
                this.drops.delete(rat.id);
                if (drop && !rat.saved) {
                    this.contacts.set(rat.id, world.time);
                    if (drop.land - drop.from >= 2 && !rat.glided) this.trauma = Math.max(this.trauma, SHAFT_LANDING_TRAUMA);
                }
            }
        }
        this.shake(delta);
    }

    /** Where a fall that starts now will end, scanning down the rat's column. */
    private planDrop(world: World, rat: Rat): Drop {
        const c = rat.toC;
        let land = rat.fromR;
        let deadly = false;
        for (let r = rat.fromR + 1; r < ROWS; r++) {
            land = r;
            if (world.level.rows[r][c] === 'X') {
                deadly = true;
                break;
            }
            if (r + 1 >= ROWS || isSolid(world, c, r + 1)) break;
        }
        // Time already spent in this step, so the plan starts at the edge of the drop.
        return { from: rat.fromR, land, start: world.time - rat.t * FALL_MS, deadly };
    }

    private onDeath(world: World, rat: Rat) {
        const c = rat.c;
        const r = rat.r;
        let kind: DeathKind = 'other';
        if (world.level.rows[r]?.[c] === 'X') kind = 'spikes';
        const ahead = c + rat.dir;
        if (world.saws.some((saw) => saw.r === r && (saw.c === c || saw.c === ahead))) kind = 'saw';
        this.deaths.set(rat.id, { kind, at: this.clock, c, r, dir: rat.dir });
        this.drops.delete(rat.id);
        this.trauma = Math.max(this.trauma, DEATH_TRAUMA);
        this.flashAt = this.clock;
    }

    /**
     * Draws the rat if it is in a pose this class owns (a shaft fall or a death reaction)
     * and returns true; otherwise returns false and leaves the rat to BoardView.drawRat.
     */
    drawRat(rat: Rat, world: World): boolean {
        const death = this.deaths.get(rat.id);
        if (death && death.kind !== 'other') {
            const since = this.clock - death.at;
            const index = since < HIT_STOP_MS ? 0 : Math.min(HIT_FRAMES - 1, Math.floor(((since - HIT_STOP_MS) / 1000) * SHEET_FPS));
            const sheet = death.kind === 'spikes' ? 'rat-hit-spikes' : 'rat-hit-saw';
            const x = ORIGIN_X + death.c * TILE + TILE / 2;
            // On spikes the rat is caught up on the points, not down among the stakes.
            const feet = ORIGIN_Y + (death.r + 1) * TILE - (death.kind === 'spikes' ? SPIKE_LIFT : 1);
            this.view.drawRatFrame(`${sheet}-${index}`, x, feet - BODY, death.dir === -1, 1, BODY_PIVOT);
            return true;
        }
        const drop = this.drops.get(rat.id);
        // A glide under an umbrella is drawn by the game from its own sheet.
        if (!drop || drop.land - drop.from < 2 || !rat.moving || rat.glided) return false;
        const total = (drop.land - drop.from) * FALL_MS;
        const t = Math.max(0, world.time - drop.start);
        // The entry and the reach scale down for a short shaft; the loop fills the middle.
        const entry = Math.min((SHAFT_ENTRY / SHEET_FPS) * 1000, total * 0.45);
        const reach = drop.deadly ? 0 : Math.min((SHAFT_REACH / SHEET_FPS) * 1000, total * 0.3);
        let index: number;
        if (t < entry) index = Math.min(SHAFT_ENTRY - 1, Math.floor((t / entry) * SHAFT_ENTRY));
        else if (reach > 0 && total - t < reach) index = SHAFT_ENTRY + SHAFT_LOOP + Math.min(SHAFT_REACH - 1, Math.floor((1 - (total - t) / reach) * SHAFT_REACH));
        else index = SHAFT_ENTRY + (Math.floor(((t - entry) / 1000) * SHEET_FPS) % SHAFT_LOOP);
        const p = ratProgress(rat);
        const x = ORIGIN_X + p.c * TILE + TILE / 2;
        const feet = ORIGIN_Y + (p.r + 1) * TILE - 1;
        this.view.drawRatFrame(`rat-shaft-${index}`, x, feet - BODY, rat.dir === -1, 1, BODY_PIVOT);
        return true;
    }

    /** The ledge-drop pose for a one-cell fall, or the contact pose right after any drop. */
    poseFrame(rat: Rat, world: World): string | undefined {
        if (rat.died || rat.saved) return undefined;
        const contact = this.contacts.get(rat.id);
        if (contact !== undefined && world.time - contact < CONTACT_MS && !rat.moving) return 'rat-fall-3';
        if (contact !== undefined && world.time - contact < CONTACT_MS && rat.moving && rat.kind === 'walk' && rat.t < 0.25) return 'rat-fall-3';
        if (!rat.moving || rat.kind !== 'fall') return undefined;
        const t = Math.max(0, Math.min(1, rat.t));
        if (t < 0.3) return 'rat-fall-0';
        if (t < 0.62) return 'rat-fall-1';
        return 'rat-fall-2';
    }

    /** True while a landing contact pose replaces the squash. */
    inContact(rat: Rat, world: World): boolean {
        const contact = this.contacts.get(rat.id);
        return contact !== undefined && world.time - contact < CONTACT_MS;
    }

    /** Camera shake from trauma (smooth summed sines, never random each frame) and the flash. */
    private shake(delta: number) {
        this.trauma = Math.max(0, this.trauma - (TRAUMA_DECAY * delta) / 1000);
        const camera = this.scene.cameras.main;
        const s = this.clock / 1000;
        const amount = this.trauma * this.trauma * SHAKE_PX;
        if (amount > 0.01) {
            const ox = amount * (Math.sin(s * 47) * 0.6 + Math.sin(s * 89 + 1.3) * 0.4);
            const oy = amount * (Math.sin(s * 53 + 2.1) * 0.6 + Math.sin(s * 97 + 0.4) * 0.4);
            camera.setScroll(ox, oy);
        } else if (camera.scrollX !== 0 || camera.scrollY !== 0) {
            camera.setScroll(0, 0);
        }
        const f = (this.clock - this.flashAt) / FLASH_MS;
        this.flash.setAlpha(f >= 0 && f < 1 ? FLASH_ALPHA * (1 - f) * (1 - f) : 0);
    }
}

