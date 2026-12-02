import * as Phaser from 'phaser';
import { addFrame, hasArt } from './assets';
import { play, type Sfx } from './sfx';

/** Dark brown for captions on the gold button. */
const INK_HEX = '#2a1a08';
import { DISPLAY, FONT, GOLD, GOLD_HEX, WHITE, WHITE_HEX } from './theme';

export function onKey(scene: Phaser.Scene, key: string, fn: () => void) {
    const keyboard = scene.input.keyboard;
    if (!keyboard) return;
    const bound = keyboard.addKey(key);
    const handler = () => {
        if (!scene.scene.isActive()) return;
        fn();
    };
    bound.on('down', handler);
    scene.events.once('shutdown', () => bound.off('down', handler));
}

export interface ButtonHandle {
    zone: Phaser.GameObjects.Zone;
    setLabel: (label: string) => void;
    /** Removes the button and everything it drew. */
    destroy: () => void;
}

export function createButton(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    onClick: () => void,
    options?: { fontSize?: number; depth?: number; fill?: boolean; font?: string; sound?: Sfx | null },
): ButtonHandle {
    const sound = options?.sound === undefined ? 'ui-click' : options.sound;
    const fontSize = options?.fontSize ?? 22;
    const depth = options?.depth ?? 10;
    const fill = options?.fill ?? false;
    const font = options?.font ?? FONT;
    const painted = hasArt(scene) && w >= 40 && h >= 24;
    const g = scene.add.graphics().setDepth(depth);
    const base = painted ? addFrame(scene, fill ? 'btn-primary' : 'btn', x, y, w, h).setDepth(depth) : null;
    const lit = painted && !fill ? addFrame(scene, 'btn-hover', x, y, w, h).setDepth(depth).setVisible(false) : null;
    const text = scene.add.text(x, y - 1, label, {
        fontFamily: font,
        fontSize: `${fontSize}px`,
        color: fill ? INK_HEX : WHITE_HEX,
        fontStyle: font === DISPLAY ? 'normal' : 'bold',
    }).setOrigin(0.5).setDepth(depth + 1);
    text.setResolution(2);
    if (painted && !fill) text.setShadow(0, 2, '#000000', 3, false, true);

    const draw = (hover: boolean) => {
        g.clear();
        if (base) {
            if (lit) {
                lit.setVisible(hover);
                base.setVisible(!hover);
            } else {
                base.setAlpha(hover ? 0.85 : 1);
            }
            text.setColor(fill ? INK_HEX : hover ? GOLD_HEX : WHITE_HEX);
            return;
        }
        if (fill) {
            g.fillStyle(hover ? 0xf0c75a : GOLD, 1);
            g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 4);
            text.setColor('#161616');
        } else {
            g.lineStyle(2, hover ? GOLD : WHITE, 1);
            g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 4);
            text.setColor(hover ? GOLD_HEX : WHITE_HEX);
        }
    };
    draw(false);

    const zone = scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).setDepth(depth + 2);
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerup', () => {
        if (sound) play(sound);
        onClick();
    });

    return {
        zone,
        setLabel: (value: string) => text.setText(value),
        destroy: () => {
            for (const object of [zone, text, g, base, lit]) object?.destroy();
        },
    };
}
