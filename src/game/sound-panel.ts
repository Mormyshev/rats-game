import * as Phaser from 'phaser';
import { addFrame } from './assets';
import { isMuted, play, setMusicLevel, setMuted, setSoundLevel, volumes } from './sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, W, WHITE_HEX } from './theme';
import { getLanguage, saveLanguage, type Language } from './i18n';
import { createButton, type ButtonHandle } from './widgets';

const DEPTH = 60;
const PANEL_W = 620;
const PANEL_H = 390;
const TRACK_W = 290;
const TRACK_X = W / 2 - 105;
const LANGUAGE_BUTTON_W = 190;
const LANGUAGE_OPTION_H = 36;
const LANGUAGE_OPTION_GAP = 4;
const LANGUAGE_OPTION_Y = 51;
const LANGUAGE_MENU_W = LANGUAGE_BUTTON_W + 40;
const LANGUAGE_MENU_H = 108;
const SETTINGS_ROW_GAP = 60;
const LANGUAGE_Y = H / 2 + SETTINGS_ROW_GAP;
const LANGUAGE_X = TRACK_X + LANGUAGE_BUTTON_W / 2;
const SETTING_ICON_X = W / 2 - 260;
const SETTING_LABEL_X = SETTING_ICON_X + 18;

/**
 * Settings panel: language choice and volume sliders over a dimmed screen. Changes apply at once.
 * Returns a function that closes the panel.
 */
export function openSoundPanel(scene: Phaser.Scene, onClose?: () => void, onLanguageChange?: () => void): () => void {
    const objects: Phaser.GameObjects.GameObject[] = [];
    const keep = <T extends Phaser.GameObjects.GameObject>(object: T) => {
        objects.push(object);
        return object;
    };
    // The dim layer takes every click outside the panel.
    keep(scene.add.rectangle(W / 2, H / 2, W * 3, H * 3, 0x000000, 0.62).setDepth(DEPTH).setInteractive());
    keep(addFrame(scene, 'card', W / 2, H / 2, PANEL_W, PANEL_H).setDepth(DEPTH + 1));
    keep(scene.add.text(W / 2, H / 2 - 122, 'НАСТРОЙКИ', { fontFamily: DISPLAY, fontSize: '32px', color: GOLD_HEX }).setOrigin(0.5).setDepth(DEPTH + 2).setLetterSpacing(4));

    const sliders: Array<{ redraw: () => void; destroy: () => void }> = [];
    const level = volumes();
    const globe = keep(scene.add.graphics().setDepth(DEPTH + 2));
    const globeX = SETTING_ICON_X;
    globe.lineStyle(1.7, 0xffffff, 1);
    globe.strokeCircle(globeX, LANGUAGE_Y, 9);
    globe.strokeEllipse(globeX, LANGUAGE_Y, 6, 18);
    globe.lineBetween(globeX - 8, LANGUAGE_Y, globeX + 8, LANGUAGE_Y);
    globe.strokeEllipse(globeX, LANGUAGE_Y, 17, 7);
    keep(scene.add.text(SETTING_LABEL_X, LANGUAGE_Y, 'Язык', {
        fontFamily: FONT, fontSize: '21px', color: WHITE_HEX, fontStyle: 'bold',
    }).setOrigin(0, 0.5).setDepth(DEPTH + 2));

    let dropdownOpen = false;
    let closed = false;
    let dropdownBackdrop: Phaser.GameObjects.Zone | null = null;
    let dropdownFrame: Phaser.GameObjects.NineSlice | null = null;
    let dropdownOptions: ButtonHandle[] = [];
    let languageButton: ButtonHandle;
    const clearDropdown = () => {
        dropdownBackdrop?.destroy();
        dropdownBackdrop = null;
        dropdownFrame?.destroy();
        dropdownFrame = null;
        for (const option of dropdownOptions) option.destroy();
        dropdownOptions = [];
        dropdownOpen = false;
    };
    const selectLanguage = (next: Language) => {
        if (next === getLanguage()) {
            clearDropdown();
            return;
        }
        saveLanguage(next);
        clearDropdown();
        close();
        onLanguageChange?.();
    };
    const toggleDropdown = () => {
        if (dropdownOpen) {
            clearDropdown();
            return;
        }
        dropdownOpen = true;
        // Add the menu after pointerup dispatch, so the opening click cannot select its first item.
        scene.time.delayedCall(0, () => {
            if (!dropdownOpen || closed) return;
            dropdownBackdrop = scene.add.zone(W / 2, H / 2, PANEL_W, PANEL_H)
                .setInteractive()
                .setDepth(DEPTH + 7);
            dropdownBackdrop.on('pointerup', clearDropdown);
            dropdownFrame = addFrame(scene, 'card', LANGUAGE_X, LANGUAGE_Y + 71, LANGUAGE_MENU_W, LANGUAGE_MENU_H)
                .setDepth(DEPTH + 5);
            dropdownOptions = ([
                { language: 'ru' as const, label: 'Русский' },
                { language: 'en' as const, label: 'English' },
            ]).map(({ language, label }, index) => {
                const option = createButton(
                    scene,
                    LANGUAGE_X,
                    LANGUAGE_Y + LANGUAGE_OPTION_Y + index * (LANGUAGE_OPTION_H + LANGUAGE_OPTION_GAP),
                    LANGUAGE_BUTTON_W,
                    LANGUAGE_OPTION_H,
                    label,
                    () => selectLanguage(language),
                    { fontSize: 18, depth: DEPTH + 6 },
                );
                option.zone.setDepth(DEPTH + 9);
                return option;
            });
        });
    };
    languageButton = createButton(
        scene,
        LANGUAGE_X,
        LANGUAGE_Y,
        LANGUAGE_BUTTON_W,
        40,
        `${getLanguage() === 'ru' ? 'Русский' : 'English'} ▾`,
        toggleDropdown,
        { fontSize: 18, depth: DEPTH + 3 },
    );
    languageButton.zone.setDepth(DEPTH + 6);

    sliders.push(slider(scene, keep, H / 2 - SETTINGS_ROW_GAP, 'Музыка', '♪', level.music, (v) => setMusicLevel(v)));
    sliders.push(slider(scene, keep, H / 2, 'Звуки', '✦', level.sound, (v) => setSoundLevel(v), () => play('ui-select')));

    const close = () => {
        if (closed) return;
        closed = true;
        clearDropdown();
        for (const s of sliders) s.destroy();
        for (const object of objects) object.destroy();
        languageButton.destroy();
        done.destroy();
        scene.input.keyboard?.off('keydown-ESC', close);
        onClose?.();
    };
    const done = createButton(scene, W / 2, H / 2 + 145, 200, 46, 'Готово', close, { fontSize: 20, fill: true, font: DISPLAY, depth: DEPTH + 3 });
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
    keep(scene.add.text(SETTING_ICON_X, y, icon, { fontFamily: FONT, fontSize: '21px', color: WHITE_HEX, fontStyle: 'bold' }).setOrigin(0.5, 0.5).setDepth(DEPTH + 2));
    keep(scene.add.text(SETTING_LABEL_X, y, label, { fontFamily: FONT, fontSize: '21px', color: WHITE_HEX, fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(DEPTH + 2));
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
