import * as Phaser from 'phaser';
<<<<<<< HEAD
=======
import { addFrame, hasArt } from './assets';
import { approach, everyFrame } from './motion';
import { play, type Sfx } from './sfx';

/** Dark brown for captions on the gold button. */
const INK_HEX = '#2a1a08';
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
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
<<<<<<< HEAD
=======
    /** Removes the button and everything it drew. */
    destroy: () => void;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
}

export function createButton(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    onClick: () => void,
<<<<<<< HEAD
    options?: { fontSize?: number; depth?: number; fill?: boolean; font?: string },
): ButtonHandle {
=======
    options?: { fontSize?: number; depth?: number; fill?: boolean; font?: string; sound?: Sfx | null },
): ButtonHandle {
    const sound = options?.sound === undefined ? 'ui-click' : options.sound;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    const fontSize = options?.fontSize ?? 22;
    const depth = options?.depth ?? 10;
    const fill = options?.fill ?? false;
    const font = options?.font ?? FONT;
<<<<<<< HEAD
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
=======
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

    // Painted buttons ease into their lit look under the pointer and give a little when pressed.
    const baseScale = base ? { x: base.scaleX, y: base.scaleY } : null;
    const litScale = lit ? { x: lit.scaleX, y: lit.scaleY } : null;
    const white = Phaser.Display.Color.ValueToColor(WHITE);
    const gold = Phaser.Display.Color.ValueToColor(GOLD);
    let over = false;
    let down = false;
    let hover = 0;
    let press = 0;
    let gone = false;
    const paint = () => {
        const k = 1 + 0.04 * hover - 0.06 * press;
        if (base && baseScale) base.setScale(baseScale.x * k, baseScale.y * k);
        if (lit && litScale) lit.setScale(litScale.x * k, litScale.y * k);
        text.setScale(k);
        if (lit && base) {
            lit.setVisible(hover > 0.01).setAlpha(hover);
            base.setAlpha(1 - hover);
        } else if (base) {
            base.setAlpha(1 - 0.15 * hover);
        }
        if (fill) return;
        // The caption is white; tinting it is free, while recolouring would redraw the text.
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(white, gold, 100, hover * 100);
        text.setTint(Phaser.Display.Color.GetColor(Math.round(c.r), Math.round(c.g), Math.round(c.b)));
    };

    const draw = (hover: boolean) => {
        g.clear();
        if (base) return;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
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
<<<<<<< HEAD

    const zone = scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).setDepth(depth + 2);
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerup', () => onClick());
=======
    if (base) {
        if (fill) text.setColor(INK_HEX);
        paint();
        everyFrame(scene, (delta) => {
            if (gone) return true;
            const was = hover + press;
            hover = approach(hover, over ? 1 : 0, delta, 200);
            press = approach(press, down ? 1 : 0, delta, 80);
            // A button at rest is left alone.
            if (Math.abs(hover + press - was) > 0.0005) paint();
            return false;
        });
    }

    const zone = scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).setDepth(depth + 2);
    zone.on('pointerover', () => {
        over = true;
        draw(true);
    });
    zone.on('pointerout', () => {
        over = false;
        down = false;
        draw(false);
    });
    zone.on('pointerdown', () => (down = true));
    zone.on('pointerup', () => {
        down = false;
        if (sound) play(sound);
        onClick();
    });
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

    return {
        zone,
        setLabel: (value: string) => text.setText(value),
<<<<<<< HEAD
=======
        destroy: () => {
            gone = true;
            for (const object of [zone, text, g, base, lit]) object?.destroy();
        },
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    };
}
