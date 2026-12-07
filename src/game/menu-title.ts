import * as Phaser from 'phaser';
import { clamp01, ensureSoft, outBack, outCubic } from './motion';
import { DISPLAY, GOLD_HEX, W } from './theme';

/**
 * The main menu's title and the air over the yard. The title's letters drop in one by one and
 * settle with a little spring, then a gold glint runs across them now and then, and the whole title
 * floats gently. Fireflies wander over the yard and a thin mist drifts low along the ground.
 * Everything runs off `update(delta)`.
 */

const SPACING = 4;
const DROP = 60;
const FALL_MS = 560;
const STAGGER_MS = 55;
const START_MS = 300;
/** The glint runs across the title every this many ms, taking SWEEP_MS. */
const SWEEP_EVERY = 4500;
const SWEEP_MS = 1100;
const FLOAT = 2.2;
const FIREFLIES = 22;
const MIST = 7;

export function createMenuTitle(
    scene: Phaser.Scene,
    text: string,
    y: number,
    size: number,
    depth: number,
    subtitle: Phaser.GameObjects.Text | null,
): { update: (delta: number) => void } {
    const style = { fontFamily: DISPLAY, fontSize: `${size}px`, color: GOLD_HEX };
    // Each letter at its own width, as the whole title would set them.
    const chars = [...text];
    const widths = chars.map((ch) => {
        const probe = scene.add.text(0, 0, ch === ' ' ? ' ' : ch, style);
        const width = probe.width;
        probe.destroy();
        return width;
    });
    const total = widths.reduce((a, b) => a + b, 0) + SPACING * (chars.length - 1);
    const letters: Array<{ main: Phaser.GameObjects.Text; light: Phaser.GameObjects.Text; x: number }> = [];
    let left = W / 2 - total / 2;
    chars.forEach((ch, i) => {
        const x = left + widths[i] / 2;
        left += widths[i] + SPACING;
        if (ch === ' ') return;
        const main = scene.add.text(x, y, ch, style).setOrigin(0.5).setDepth(depth).setAlpha(0);
        main.setShadow(0, 4, '#1a0e05', 8, false, true);
        // A pale copy added on top carries the glint.
        const light = scene.add.text(x, y, ch, { ...style, color: '#fff1c2' }).setOrigin(0.5).setDepth(depth + 0.1)
            .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        letters.push({ main, light, x });
    });
    subtitle?.setAlpha(0);
    const subtitleAlpha = 0.85;
    const landed = START_MS + letters.length * STAGGER_MS + FALL_MS;
    const span = total || 1;
    const first = W / 2 - total / 2;

    const soft = ensureSoft(scene);
    const flies = Array.from({ length: FIREFLIES }, (_, i) => {
        const x = 60 + ((i * 197) % 1160);
        const fy = 330 + ((i * 89) % 200);
        return {
            halo: scene.add.image(x, fy, soft).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffcf6a).setScale(0.38).setDepth(2.5).setAlpha(0),
            core: scene.add.image(x, fy, soft).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff6cf).setScale(0.1).setDepth(2.5).setAlpha(0),
            x,
            y: fy,
            seed: i * 2.39,
        };
    });
    const mist = Array.from({ length: MIST }, (_, i) => ({
        image: scene.add.image(0, 0, soft).setTint(0x9fb0d6).setScale(9, 1.8).setAlpha(0).setDepth(2.4),
        x: i * 220,
        speed: 6 + (i % 3) * 3,
        y: 560 + (i % 3) * 30,
    }));

    let t = 0;
    return {
        update: (delta: number) => {
            t += delta;
            const s = t / 1000;
            const float = Math.sin(s * 0.9) * FLOAT;
            const sweep = t > landed ? ((t - landed) % SWEEP_EVERY) / SWEEP_MS : -1;
            letters.forEach((letter, i) => {
                const k = (t - START_MS - i * STAGGER_MS) / FALL_MS;
                const ly = y - DROP * (1 - outBack(k)) + float;
                const turn = 0.25 * (1 - outCubic(k)) * (i % 2 ? 1 : -1);
                const scale = 0.7 + 0.3 * outCubic(k);
                letter.main.setY(ly).setAlpha(clamp01(k * 2.2)).setRotation(turn).setScale(scale);
                const at = (letter.x - first) / span;
                const wave = sweep >= 0 && sweep <= 1.4 ? Math.max(0, 1 - Math.abs(sweep - at) * 5) : 0;
                letter.light.setY(ly).setRotation(turn).setScale(scale).setAlpha(0.55 * wave ** 1.5);
            });
            subtitle?.setAlpha(subtitleAlpha * clamp01((t - landed + 200) / 600));
            // The air comes in with the title.
            const air = clamp01(t / 1200);
            for (const f of flies) {
                const fx = f.x + 40 * Math.sin(s * 0.31 + f.seed) + 14 * Math.sin(s * 0.9 + f.seed * 2);
                const fy = f.y + 26 * Math.sin(s * 0.23 + f.seed * 1.7) + 8 * Math.sin(s * 1.3 + f.seed);
                const glow = Math.max(0, Math.sin(s * 1.1 + f.seed * 3)) ** 1.8;
                f.halo.setPosition(fx, fy).setAlpha(air * (0.1 + 0.5 * glow));
                f.core.setPosition(fx, fy).setAlpha(air * (0.25 + 0.75 * glow));
            }
            for (const m of mist) {
                const mx = ((m.x + s * m.speed) % (W + 600)) - 300;
                m.image.setPosition(mx, m.y + Math.sin(s * 0.2 + m.x) * 6).setAlpha(0.04 * air);
            }
        },
    };
}
