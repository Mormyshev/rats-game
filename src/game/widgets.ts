import * as Phaser from 'phaser';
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
}

export function createButton(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    onClick: () => void,
    options?: { fontSize?: number; depth?: number; fill?: boolean; font?: string },
): ButtonHandle {
    const fontSize = options?.fontSize ?? 22;
    const depth = options?.depth ?? 10;
    const fill = options?.fill ?? false;
    const font = options?.font ?? FONT;
    const g = scene.add.graphics().setDepth(depth);
    const text = scene.add.text(x, y, label, {
        fontFamily: font,
        fontSize: `${fontSize}px`,
        color: fill ? '#161616' : WHITE_HEX,
        fontStyle: font === DISPLAY ? 'normal' : 'bold',
    }).setOrigin(0.5).setDepth(depth + 1);
    text.setResolution(2);

    const draw = (hover: boolean) => {
        g.clear();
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
    zone.on('pointerup', () => onClick());

    return {
        zone,
        setLabel: (value: string) => text.setText(value),
    };
}
