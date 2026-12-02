import * as Phaser from 'phaser';
import { addFrame } from './assets';
import { isMuted, play, setMusicLevel, setMuted, setSoundLevel, volumes } from './sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, W, WHITE_HEX } from './theme';
import { createButton } from './widgets';

const DEPTH = 60;
const PANEL_W = 620;
const PANEL_H = 340;
const TRACK_W = 290;
const TRACK_X = W / 2 - 105;

/**
 * «Громкость»: two sliders over a dimmed screen. «Музыка» is the music; «Звуки» is every sound
 * effect with the crickets. Changes apply at once and are remembered; «Звуки» plays a note on
 * release so the player hears the new level. Returns a function that closes the panel.
 */
export function openSoundPanel(scene: Phaser.Scene, onClose?: () => void): () => void {
    const objects: Phaser.GameObjects.GameObject[] = [];
    const keep = <T extends Phaser.GameObjects.GameObject>(object: T) => {
        objects.push(object);
        return object;
    };
    // The dim layer takes every click outside the panel.
    keep(scene.add.rectangle(W / 2, H / 2, W * 3, H * 3, 0x000000, 0.62).setDepth(DEPTH).setInteractive());
    keep(addFrame(scene, 'card', W / 2, H / 2, PANEL_W, PANEL_H).setDepth(DEPTH + 1));
    keep(scene.add.text(W / 2, H / 2 - 122, 'ГРОМКОСТЬ', { fontFamily: DISPLAY, fontSize: '32px', color: GOLD_HEX }).setOrigin(0.5).setDepth(DEPTH + 2).setLetterSpacing(4));

    const sliders: Array<{ redraw: () => void; destroy: () => void }> = [];
    const level = volumes();
    sliders.push(slider(scene, keep, H / 2 - 44, 'Музыка', '♪', level.music, (v) => setMusicLevel(v)));
    sliders.push(slider(scene, keep, H / 2 + 34, 'Звуки', '✦', level.sound, (v) => setSoundLevel(v), () => play('ui-select')));

    let closed = false;
    const close = () => {
        if (closed) return;
        closed = true;
        for (const s of sliders) s.destroy();
        for (const object of objects) object.destroy();
        done.destroy();
        scene.input.keyboard?.off('keydown-ESC', close);
        onClose?.();
    };
    const done = createButton(scene, W / 2, H / 2 + 132, 200, 46, 'Готово', close, { fontSize: 20, fill: true, font: DISPLAY, depth: DEPTH + 3 });
    scene.input.keyboard?.once('keydown-ESC', close);
    // Moving a slider while the sound is switched off switches it back on.
    if (isMuted()) setMuted(false);
    return close;
}

function slider(
    scene: Phaser.Scene,
    keep: <T extends Phaser.GameObjects.GameObject>(object: T) => T,
    y: number,
    label: string,
    icon: string,
    start: number,
    change: (value: number) => void,
    release?: () => void,
): { redraw: () => void; destroy: () => void } {
    let value = start;
    let hover = false;
    let dragging = false;
    keep(scene.add.text(W / 2 - 270, y, `${icon}  ${label}`, { fontFamily: FONT, fontSize: '21px', color: WHITE_HEX, fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(DEPTH + 2));
    const percent = keep(scene.add.text(W / 2 + 270, y, '', { fontFamily: FONT, fontSize: '19px', color: GOLD_HEX, fontStyle: 'bold' }).setOrigin(1, 0.5).setDepth(DEPTH + 2));
    const g = keep(scene.add.graphics().setDepth(DEPTH + 2));

    const redraw = () => {
        g.clear();
        const x0 = TRACK_X;
        const fill = TRACK_W * value;
        // The groove, sunk into the wood.
        g.fillStyle(0x0d0704, 1);
        g.fillRoundedRect(x0 - 4, y - 9, TRACK_W + 8, 18, 9);
        g.fillStyle(0x2a1a0c, 1);
        g.fillRoundedRect(x0 - 2, y - 6, TRACK_W + 4, 12, 6);
        // Notches at each quarter.
        for (let i = 1; i < 4; i++) {
            g.fillStyle(i / 4 <= value ? 0xffe08a : 0x6b4c26, 0.9);
            g.fillCircle(x0 + (TRACK_W * i) / 4, y + 17, 2);
        }
        // The filled part: warm gold with a light edge on top.
        if (fill > 2) {
            g.fillStyle(0xb8862a, 1);
            g.fillRoundedRect(x0, y - 5, fill, 10, 5);
            g.fillStyle(GOLD, 1);
            g.fillRoundedRect(x0, y - 5, fill, 6, { tl: 5, tr: 5, bl: 0, br: 0 });
            g.fillStyle(0xfff3b0, 0.55);
            g.fillRect(x0 + 4, y - 4, Math.max(0, fill - 8), 2);
        }
        // The brass knob, a little larger and glowing while held or under the cursor.
        const kx = x0 + fill;
        const r = dragging ? 15 : hover ? 14 : 13;
        if (hover || dragging) {
            g.fillStyle(GOLD, 0.22);
            g.fillCircle(kx, y, r + 9);
        }
        g.fillStyle(0x000000, 0.35);
        g.fillCircle(kx + 1.5, y + 2.5, r);
        g.fillStyle(0x2a170a, 1);
        g.fillCircle(kx, y, r);
        g.fillStyle(0xe3b23c, 1);
        g.fillCircle(kx, y, r - 2.5);
        g.fillStyle(0x9c6f22, 1);
        g.fillCircle(kx, y, r - 7);
        g.fillStyle(0xffe08a, 1);
        g.fillCircle(kx, y, r - 9);
        g.fillStyle(0xfff8dc, 0.9);
        g.fillCircle(kx - r * 0.35, y - r * 0.38, 2.6);
        percent.setText(`${Math.round(value * 100)}%`);
    };

    const zone = keep(scene.add.zone(TRACK_X + TRACK_W / 2, y, TRACK_W + 44, 46).setInteractive({ useHandCursor: true }).setDepth(DEPTH + 4));
    const setFrom = (pointer: Phaser.Input.Pointer) => {
        const next = Phaser.Math.Clamp((pointer.worldX - TRACK_X) / TRACK_W, 0, 1);
        // Snap to whole steps of 5 %.
        value = Math.round(next * 20) / 20;
        change(value);
        redraw();
    };
    zone.on('pointerover', () => {
        hover = true;
        redraw();
    });
    zone.on('pointerout', () => {
        hover = false;
        redraw();
    });
    zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        dragging = true;
        setFrom(pointer);
    });
    const move = (pointer: Phaser.Input.Pointer) => {
        if (dragging) setFrom(pointer);
    };
    const up = () => {
        if (!dragging) return;
        dragging = false;
        redraw();
        release?.();
    };
    scene.input.on('pointermove', move);
    scene.input.on('pointerup', up);
    redraw();
    return {
        redraw,
        destroy: () => {
            scene.input.off('pointermove', move);
            scene.input.off('pointerup', up);
        },
    };
}
