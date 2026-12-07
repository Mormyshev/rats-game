import * as Phaser from 'phaser';
import { addFrame, hasArt } from './assets';
import { DISPLAY, GOLD } from './theme';

const INK_HEX = '#2a1a08';

/** One glint across the button every this many ms, taking SWEEP_MS. */
const SWEEP_EVERY = 3200;
const SWEEP_MS = 750;
const SPARKS = 9;
/** It comes up after the title: wait, then rise and fade in. */
const ENTER_DELAY = 350;
const ENTER_MS = 650;

interface Spark { x: number; y: number; vy: number; life: number; max: number; size: number }

/**
 * The menu's «ИГРАТЬ»: it breathes, a gold glint runs across it now and then, and sparks drift up
 * around it like fireflies. It grows under the cursor and dips when pressed. Everything runs off
 * `update(delta)`, so it plays the same at any frame rate.
 */
export function createPlayButton(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    onClick: () => void,
    depth = 5,
): { update: (delta: number) => void } {
    const body = scene.add.container(x, y).setDepth(depth);
    if (hasArt(scene)) body.add(addFrame(scene, 'btn-primary', 0, 0, w, h));
    else body.add(scene.add.rectangle(0, 0, w, h, GOLD));
    const text = scene.add.text(0, -1, label, { fontFamily: DISPLAY, fontSize: '30px', color: INK_HEX }).setOrigin(0.5).setLetterSpacing(3);
    text.setResolution(2);
    const shine = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    body.add([shine, text]);
    const sparks = scene.add.graphics().setDepth(depth + 0.2).setBlendMode(Phaser.BlendModes.ADD);

    let time = 0;
    let hover = false;
    let down = false;
    let scale = 1;
    const flies: Spark[] = [];
    // A spark is born on the button's face and floats up off it.
    const spawn = (): Spark => {
        const sx = (Math.random() - 0.5) * (w - 40);
        const sy = -h / 2 + 6 + Math.random() * (h - 18);
        const max = 1400 + Math.random() * 1200;
        return { x: sx, y: sy, vy: -(24 + Math.random() * 22), life: max * Math.random(), max, size: 1.2 + Math.random() * 1.5 };
    };
    for (let i = 0; i < SPARKS; i++) flies.push(spawn());

    body.setAlpha(0);
    const zone = scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).setDepth(depth + 1);
    zone.on('pointerover', () => (hover = true));
    zone.on('pointerout', () => {
        hover = false;
        down = false;
    });
    zone.on('pointerdown', () => (down = true));
    zone.on('pointerup', () => {
        if (!down) return;
        down = false;
        onClick();
    });

    const update = (delta: number) => {
        time += delta;
        const enter = Phaser.Math.Clamp((time - ENTER_DELAY) / ENTER_MS, 0, 1);
        const rise = 1 - Phaser.Math.Easing.Back.Out(enter);
        body.setAlpha(enter).setY(y + 26 * rise);

        const breathe = 1 + 0.02 * Math.sin(time / 620);
        const target = down ? 0.95 : hover ? 1.06 : breathe;
        scale += (target - scale) * Math.min(1, delta / 90);
        body.setScale(scale);

        // The glint: a slanted band of light from the top edge of the button to the bottom,
        // sweeping left to right. It lives inside the button, so it breathes and grows with it.
        // Under the cursor it runs more often.
        shine.clear();
        const every = hover ? SWEEP_EVERY / 2 : SWEEP_EVERY;
        const phase = time % every;
        if (phase < SWEEP_MS && enter >= 1) {
            const k = phase / SWEEP_MS;
            const left = -w / 2 + 6;
            const right = w / 2 - 6;
            const top = -h / 2 + 2;
            const bottom = h / 2 - 2;
            // The widest band (18 + slant 14) stays inside the edges, and the light fades in and out
            // over the run, so it never bunches up against a side.
            const margin = 18 + 14 + 2;
            const center = left + margin + (right - left - 2 * margin) * k;
            for (const [half, alpha] of [[18, 0.16], [8, 0.3]] as const) {
                shine.fillStyle(0xfff6d8, alpha * Math.sin(k * Math.PI));
                shine.fillPoints([
                    new Phaser.Math.Vector2(center - half + 14, top),
                    new Phaser.Math.Vector2(center + half + 14, top),
                    new Phaser.Math.Vector2(center + half - 14, bottom),
                    new Phaser.Math.Vector2(center - half - 14, bottom),
                ], true);
            }
        }

        // Fireflies rising off the button.
        sparks.clear();
        for (let i = 0; i < flies.length; i++) {
            const f = flies[i];
            f.life += delta;
            if (f.life >= f.max) {
                flies[i] = { ...spawn(), life: 0 };
                continue;
            }
            const k = f.life / f.max;
            const fx = body.x + f.x * scale + Math.sin(time / 420 + i * 1.7) * 5 * k;
            const fy = body.y + f.y * scale + f.vy * (f.life / 1000);
            const a = enter * Math.sin(k * Math.PI) * (0.55 + 0.45 * Math.sin(time / 90 + i * 2));
            sparks.fillStyle(0xffd77a, 0.25 * a);
            sparks.fillCircle(fx, fy, f.size * 3);
            sparks.fillStyle(0xfff3c4, 0.9 * a);
            sparks.fillCircle(fx, fy, f.size);
        }
    };
    return { update };
}
