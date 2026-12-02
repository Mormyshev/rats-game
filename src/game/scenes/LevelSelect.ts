import * as Phaser from 'phaser';
import { drawStar } from '../art';
import { addBackground, addFrame, ATLAS, BG_SELECT } from '../assets';
import type { StarMap } from '../progress';
import { EventBus } from '../EventBus';
import { LevelDef, levelsIn, ZONES } from '../levels';
import { draftFromLevel, saveCurrent } from '../workshop';
import { gateStars, levelLock, levelOpen } from '../unlock';
import { isAdmin } from '../admin';
import { play, playMusic } from '../sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, MUTED_HEX, W, WHITE_HEX } from '../theme';
import { createButton, onKey } from '../widgets';

const GRID_COLS = 5;
const GRID_ROWS = 4;
const CELL_W = 210;
const CELL_H = 108;
const GAP_X = 18;
const GAP_Y = 16;
/** Inside a level card: the number, the name, and the stars clear of the painted frame's bottom edge. */
const CARD_NUMBER_Y = 30;
const CARD_NAME_Y = 62;
const CARD_STARS_Y = 84;
const STAR_R = 7;
const STAR_GAP = 21;

export class LevelSelect extends Phaser.Scene {
    private borders!: Phaser.GameObjects.Graphics;
    private leaving = false;
    private hoverId = 0;
    private cleared = new Set<number>();
    private stars: StarMap = {};
    private footer!: Phaser.GameObjects.Text;

    constructor() {
        super('LevelSelect');
    }

    create() {
        playMusic('menu');
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(240, 0, 0, 0);
        this.leaving = false;
        this.hoverId = 0;
        this.stars = { ...((this.registry.get('stars') as StarMap | undefined) ?? {}) };
        this.cleared = new Set<number>(Object.keys(this.stars).map(Number));
        const zoneId = (this.registry.get('zoneId') as number | undefined) ?? 1;
        const zone = ZONES.find((item) => item.id === zoneId) ?? ZONES[0];
        const levels = levelsIn(zone.id);
        addBackground(this, BG_SELECT);
        this.borders = this.add.graphics().setDepth(3);

        // «ГЛАВА 1» in gold and the zone's name in white, centred together.
        const title = this.add.text(0, 48, zone.label, {
            fontFamily: DISPLAY,
            fontSize: '36px',
            color: GOLD_HEX,
        }).setOrigin(0, 0.5).setDepth(6);
        title.setResolution(2);
        title.setLetterSpacing(4);

        const zoneName = this.add.text(0, 50, zone.name.toUpperCase(), {
            fontFamily: DISPLAY,
            fontSize: '22px',
            color: WHITE_HEX,
        }).setOrigin(0, 0.5).setDepth(6);
        zoneName.setResolution(2);
        zoneName.setLetterSpacing(3);
        const titleGap = 20;
        const titleLeft = W / 2 - (title.width + titleGap + zoneName.width) / 2;
        title.setX(titleLeft);
        zoneName.setX(titleLeft + title.width + titleGap);

        createButton(this, 118, 48, 160, 40, '← зоны', () => this.leave('ZoneSelect'), { fontSize: 18, depth: 6, sound: null });

        const passedCount = levels.filter((level) => this.cleared.has(level.id)).length;
        const starCount = levels.reduce((sum, level) => sum + (this.stars[level.id] ?? 0), 0);
        const passed = this.add.text(W - 150, 48, `${passedCount} / ${levels.length}   ★ ${starCount} / ${levels.length * 3}`, {
            fontFamily: FONT,
            fontSize: '18px',
            color: MUTED_HEX,
            fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(6);
        passed.setResolution(2);

        const totalW = GRID_COLS * CELL_W + (GRID_COLS - 1) * GAP_X;
        const totalH = GRID_ROWS * CELL_H + (GRID_ROWS - 1) * GAP_Y;
        const left0 = (W - totalW) / 2;
        const top0 = 96 + (H - 130 - totalH) / 2;

        levels.forEach((level, index) => {
            const col = index % GRID_COLS;
            const row = Math.floor(index / GRID_COLS);
            const left = left0 + col * (CELL_W + GAP_X);
            const top = top0 + row * (CELL_H + GAP_Y);
            const cx = left + CELL_W / 2;
            const open = this.levelOpen(levels, index);

            addFrame(this, 'card', cx, top + CELL_H / 2, CELL_W, CELL_H).setDepth(2).setAlpha(open ? 1 : 0.6);
            const number = this.add.text(cx, top + CARD_NUMBER_Y, String(level.no).padStart(2, '0'), {
                fontFamily: DISPLAY,
                fontSize: '32px',
                color: this.cleared.has(level.id) ? GOLD_HEX : open ? WHITE_HEX : MUTED_HEX,
            }).setOrigin(0.5).setDepth(4).setAlpha(open ? 1 : 0.6);
            number.setResolution(2);

            const name = this.add.text(cx, top + CARD_NAME_Y, level.name, {
                fontFamily: FONT,
                fontSize: '15px',
                color: open ? WHITE_HEX : MUTED_HEX,
                align: 'center',
                wordWrap: { width: CELL_W - 28 },
            }).setOrigin(0.5).setDepth(4).setAlpha(open ? 1 : 0.6);
            name.setResolution(2);
            // Locked: a padlock where the stars will be, and the stars a gate wants beside it.
            const lock = levelLock(level.zone, index, this.stars);
            const gate = lock && lock.gate > 0 && !lock.waitFor ? lock.gate : gateStars(level.zone, index);
            if (!open && this.textures.get(ATLAS).has('zone-lock')) {
                const padlock = this.add.image(gate > 0 ? cx - 26 : cx, top + CARD_STARS_Y, ATLAS, 'zone-lock').setDepth(4);
                padlock.setScale(24 / padlock.frame.realHeight);
            }
            if (!open && gate > 0) {
                this.add.text(cx + 12, top + CARD_STARS_Y, `★ ${gate}`, { fontFamily: FONT, fontSize: '17px', color: GOLD_HEX, fontStyle: 'bold' })
                    .setOrigin(0.5).setDepth(4);
            }

            const hit = this.add.zone(cx, top + CELL_H / 2, CELL_W, CELL_H)
                .setInteractive({ useHandCursor: true })
                .setDepth(5);
            hit.on('pointerover', () => {
                if (!open) return;
                this.hoverId = level.id;
                this.paintBorders(left0, top0, levels);
            });
            hit.on('pointerout', () => {
                if (this.hoverId === level.id) this.hoverId = 0;
                this.paintBorders(left0, top0, levels);
            });
            hit.on('pointerup', () => {
                if (open) {
                    this.play(level.id);
                    return;
                }
                play('ui-back');
                const why = levelLock(level.zone, index, this.stars);
                if (!why) return;
                this.footer.setText(why.gate > 0
                    ? `Нужно ★ ${why.gate} в этой главе, сейчас ★ ${why.have}`
                    : `Сначала пройдите «${why.waitFor?.name ?? ''}»`).setAlpha(1).setColor(GOLD_HEX);
            });

            // Editing levels is for the authors only (admin.ts).
            if (!isAdmin()) return;
            const edit = this.add.text(left + CELL_W - 14, top + 14, 'править', {
                fontFamily: FONT,
                fontSize: '12px',
                color: GOLD_HEX,
            }).setOrigin(1, 0).setDepth(7);
            edit.setResolution(2);
            const editHit = this.add.zone(left + CELL_W - 40, top + 22, 70, 24)
                .setInteractive({ useHandCursor: true })
                .setDepth(8);
            editHit.on('pointerover', () => edit.setColor(WHITE_HEX));
            editHit.on('pointerout', () => edit.setColor(GOLD_HEX));
            editHit.on('pointerup', () => this.edit(level));
        });

        this.paintBorders(left0, top0, levels);

        this.footer = this.add.text(W / 2, H - 24, zone.blurb, {
            fontFamily: FONT,
            fontSize: '15px',
            color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.75).setDepth(4);

        onKey(this, 'ESC', () => this.leave('ZoneSelect'));

        EventBus.emit('current-scene-ready', this);
    }

    private levelOpen(levels: LevelDef[], index: number): boolean {
        return levelOpen(levels[0].zone, index, this.stars);
    }

    private paintBorders(left0: number, top0: number, levels: LevelDef[]) {
        const g = this.borders;
        g.clear();
        levels.forEach((level, index) => {
            const col = index % GRID_COLS;
            const row = Math.floor(index / GRID_COLS);
            const left = left0 + col * (CELL_W + GAP_X);
            const top = top0 + row * (CELL_H + GAP_Y);
            // The painted card is the frame; a gold outline marks the one under the cursor.
            if (this.hoverId === level.id) {
                g.lineStyle(3, GOLD, 1);
                g.strokeRoundedRect(left + 2, top + 2, CELL_W - 4, CELL_H - 4, 8);
            }
            const earned = this.stars[level.id] ?? 0;
            if (earned > 0) {
                for (let i = 0; i < 3; i++) drawStar(g, left + CELL_W / 2 + (i - 1) * STAR_GAP, top + CARD_STARS_Y, STAR_R, i < earned);
            }
        });
    }

    private edit(level: LevelDef) {
        if (this.leaving) return;
        this.leaving = true;
        const draft = draftFromLevel(level);
        saveCurrent(draft);
        this.registry.set('workshopDraft', draft);
        play('ui-click');
        this.scene.start('Editor');
    }

    private play(id: number) {
        if (this.leaving) return;
        this.leaving = true;
        play('ui-select');
        this.registry.set('editorTest', false);
        this.registry.set('levelId', id);
        this.cameras.main.fadeOut(160, 0, 0, 0);
        this.time.delayedCall(160, () => this.scene.start('Game'));
    }

    private leave(scene: string) {
        if (this.leaving) return;
        this.leaving = true;
        play('ui-back');
        this.scene.start(scene);
    }
}
