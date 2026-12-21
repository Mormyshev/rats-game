import * as Phaser from 'phaser';
import { H, W } from './theme';

/**
 * Crisp drawing at any window size.
 *
 * The game is laid out on a fixed 1280x720 world. Instead of drawing that at 1280x720 and
 * letting the browser stretch the canvas (which smears text and art), the canvas is sized to
 * the real screen pixels it covers, and every scene's camera is zoomed so the same 1280x720
 * world fills it. Text is rasterised at that resolution too.
 */
let zoom = 1;

/** Screen pixels per world pixel. */
export function viewZoom(): number {
    return zoom;
}

export function isCompactLandscape(): boolean {
    return window.innerWidth > window.innerHeight
        && (window.innerHeight <= 540 || window.matchMedia('(pointer: coarse)').matches);
}

/** Text is drawn at least this sharp, so it is never upscaled on screen. */
function textResolution(): number {
    return Math.max(2, Math.ceil(zoom));
}

function measure(game: Phaser.Game): number {
    const parent = (game.scale.parent as HTMLElement | null) ?? document.body;
    const fit = Math.min(parent.clientWidth / W, parent.clientHeight / H);
    const z = fit * (window.devicePixelRatio || 1);
    if (!Number.isFinite(z) || z <= 0) return 1;
    // Below 1 too: a canvas even slightly larger than its box gets resampled and goes soft.
    return Math.max(0.5, Math.min(3, Math.round(z * 1000) / 1000));
}

function sharpenTexts(scene: Phaser.Scene) {
    for (const child of scene.children.list) {
        if (child instanceof Phaser.GameObjects.Text) child.setResolution(textResolution());
    }
}

/** Show the 1280x720 world across the whole (zoomed) canvas. */
function fitCamera(scene: Phaser.Scene) {
    const camera = scene.cameras.main;
    camera.setSize(Math.round(W * zoom), Math.round(H * zoom));
    camera.setOrigin(0, 0).setZoom(zoom).setScroll(0, 0);
    sharpenTexts(scene);
}

/** Where a pointer is in the 1280x720 world (pointer.x/y are canvas pixels). */
export function worldPoint(scene: Phaser.Scene, pointer: Phaser.Input.Pointer): { x: number; y: number } {
    const p = scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return { x: p.x, y: p.y };
}

let installed = false;

export function installCrispView(game: Phaser.Game) {
    if (!installed) {
        installed = true;
        // Every text, however a scene sets it up, is rasterised at least at the view resolution.
        const proto = Phaser.GameObjects.Text.prototype;
        const setResolution = proto.setResolution;
        proto.setResolution = function (this: Phaser.GameObjects.Text, value: number) {
            return setResolution.call(this, Math.max(value || 1, textResolution()));
        };
        const factory = Phaser.GameObjects.GameObjectFactory.prototype as unknown as { text: (...args: unknown[]) => Phaser.GameObjects.Text };
        const makeText = factory.text;
        factory.text = function (this: unknown, ...args: unknown[]) {
            const text = makeText.apply(this, args);
            text.setResolution(textResolution());
            return text;
        };
    }

    const apply = () => {
        const next = measure(game);
        const width = Math.round(W * next);
        const height = Math.round(H * next);
        if (next === zoom && game.scale.width === width && game.scale.height === height) return;
        zoom = next;
        game.scale.setGameSize(width, height);
        for (const scene of game.scene.getScenes(true)) fitCamera(scene);
    };

    game.events.once(Phaser.Core.Events.READY, () => {
        // Every scene, each time it starts, gets the zoomed camera after its create() has run.
        for (const scene of game.scene.getScenes(false)) {
            scene.events.on(Phaser.Scenes.Events.CREATE, () => fitCamera(scene));
        }
        apply();
        let pending = 0;
        const onResize = () => {
            window.clearTimeout(pending);
            pending = window.setTimeout(apply, 120);
        };
        window.addEventListener('resize', onResize);
        // A game torn down (a reload while developing) must not be resized afterwards.
        game.events.once(Phaser.Core.Events.DESTROY, () => {
            window.removeEventListener('resize', onResize);
            window.clearTimeout(pending);
        });
    });
}
