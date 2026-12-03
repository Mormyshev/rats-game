import * as Phaser from 'phaser';
import { viewZoom } from './view-scale';

/**
 * Smooth motion shared by the menus: easing, a spring-like follow, frames that flow into each other,
 * a soft light dot, and the camera dive between the map and a chapter. Everything is driven by the
 * scene's own update and delta, so it plays the same at any frame rate and under manual game.step.
 */

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const outCubic = (t: number) => 1 - (1 - clamp01(t)) ** 3;
export const inCubic = (t: number) => clamp01(t) ** 3;
export const inOutSine = (t: number) => -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
export const outBack = (t: number) => {
    const k = clamp01(t);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2;
};

/** Moves `value` toward `target` like a soft spring that settles in about `ms`, at any frame rate. */
export const approach = (value: number, target: number, delta: number, ms: number) =>
    value + (target - value) * (1 - Math.exp(-delta / (ms / 4)));

/** Runs `fn(delta)` every frame until the scene shuts down or `fn` returns true. */
export function everyFrame(scene: Phaser.Scene, fn: (delta: number) => boolean | void) {
    const tick = (_time: number, delta: number) => {
        if (fn(delta) === true) stop();
    };
    const stop = () => {
        scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
        scene.events.off(Phaser.Scenes.Events.SHUTDOWN, stop);
    };
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
}

export const SOFT = 'soft-dot';

/** A soft round dot, white in the middle and fading to nothing: fireflies, glows, smoke, mist. */
export function ensureSoft(scene: Phaser.Scene): string {
    if (scene.textures.exists(SOFT)) return SOFT;
    const size = 64;
    const canvas = scene.textures.createCanvas(SOFT, size, size);
    if (!canvas) return SOFT;
    const ctx = canvas.getContext();
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    canvas.refresh();
    return SOFT;
}

/**
 * Two sprites of one sheet: the current frame, and the next one fading in over it. A frame
 * number with a fraction (2.4) shows 60% of frame 2 and 40% of frame 3, so an 8-frame loop flows
 * at the screen's own rate instead of stepping.
 */
export class Blend {
    readonly a: Phaser.GameObjects.Sprite;
    readonly b: Phaser.GameObjects.Sprite;
    alpha = 1;
    constructor(scene: Phaser.Scene, x: number, y: number, key: string, private frames: number, private add = false) {
        this.a = scene.add.sprite(x, y, key, 0);
        this.b = scene.add.sprite(x, y, key, 1 % frames);
        if (add) {
            this.a.setBlendMode(Phaser.BlendModes.ADD);
            this.b.setBlendMode(Phaser.BlendModes.ADD);
        }
    }

    each(fn: (sprite: Phaser.GameObjects.Sprite) => void): this {
        fn(this.a);
        fn(this.b);
        return this;
    }

    show(f: number) {
        const n = this.frames;
        const whole = Math.floor(f);
        const i = ((whole % n) + n) % n;
        const k = f - whole;
        this.a.setFrame(i);
        this.b.setFrame((i + 1) % n);
        // Light adds up, so its two frames share the light; a painted thing keeps its body solid.
        this.a.setAlpha(this.alpha * (this.add ? 1 - k : 1));
        this.b.setAlpha(this.alpha * k);
    }
}

/** Zooms the camera by `k` about the world point (x, y), which stays where it is on the screen. */
function zoomAbout(scene: Phaser.Scene, k: number, x: number, y: number) {
    const camera = scene.cameras.main;
    camera.setZoom(viewZoom() * k);
    // The camera's origin is its top left: a world point p shows at (p - scroll) * zoom.
    camera.setScroll(x - x / k, y - y / k);
}

/**
 * The camera flies into the point (x, y) and the screen goes dark, then `then()` runs.
 * Used when a chapter's badge or a level's card is picked.
 */
export function diveInto(scene: Phaser.Scene, x: number, y: number, then: () => void, ms = 560, depth = 2.4) {
    let t = 0;
    // The screen starts to go dark halfway through the flight.
    let fading = false;
    everyFrame(scene, (delta) => {
        t += delta;
        const k = t / ms;
        zoomAbout(scene, 1 + depth * inCubic(k), x, y);
        if (!fading && k > 0.45) {
            fading = true;
            scene.cameras.main.fadeOut(ms * 0.55, 0, 0, 0);
        }
        if (k < 1) return false;
        then();
        return true;
    });
}

/**
 * The new screen settles into place: from `from` times larger about (x, y) back to normal while
 * it comes out of the dark. From the map into a chapter it settles from a little larger; back to
 * the map it comes out of the badge it was entered through.
 */
export function settleFrom(scene: Phaser.Scene, from: number, x: number, y: number, ms = 460) {
    let t = 0;
    zoomAbout(scene, from, x, y);
    scene.cameras.main.fadeIn(ms * 0.8, 0, 0, 0);
    everyFrame(scene, (delta) => {
        t += delta;
        const k = t / ms;
        zoomAbout(scene, 1 + (from - 1) * (1 - outCubic(k)), x, y);
        return k >= 1;
    });
}
