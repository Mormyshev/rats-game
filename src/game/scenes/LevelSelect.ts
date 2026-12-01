import * as Phaser from 'phaser';
import { drawCrescent, drawStars, SKY } from '../art';
import { EventBus } from '../EventBus';
import { LevelDef, levelsIn, ZONES } from '../levels';
import { draftFromLevel, saveCurrent } from '../workshop';
import { tone } from '../sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, MUTED_HEX, W, WHITE, WHITE_HEX } from '../theme';
import { createButton, onKey } from '../widgets';

const GRID_COLS = 5;
const GRID_ROWS = 4;
const CELL_W = 210;
const CELL_H = 108;
const GAP_X = 18;
const GAP_Y = 16;

export class LevelSelect extends Phaser.Scene {
    private bg!: Phaser.GameObjects.Graphics;
    private borders!: Phaser.GameObjects.Graphics;
    private elapsed = 0;
    private leaving = false;
    private hoverId = 0;
    private cleared = new Set<number>();

    constructor() {
        super('LevelSelect');
    }

    create() {
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(240, 0, 0, 0);
        this.leaving = false;
        this.hoverId = 0;
        this.cleared = new Set<number>((this.registry.get('cleared') as number[] | undefined) ?? []);
        const zoneId = (this.registry.get('zoneId') as number | undefined) ?? 1;
        const zone = ZONES.find((item) => item.id === zoneId) ?? ZONES[0];
        const levels = levelsIn(zone.id);
        this.bg = this.add.graphics().setDepth(0);
        this.borders = this.add.graphics().setDepth(3);

        const title = this.add.text(W / 2 - 70, 48, `ЗОНА ${zone.id}`, {
            fontFamily: DISPLAY,
            fontSize: '36px',
            color: GOLD_HEX,
        }).setOrigin(0.5, 0.5).setDepth(6);
        title.setResolution(2);
        title.setLetterSpacing(4);

        const zoneName = this.add.text(W / 2 + 78, 50, zone.name.toUpperCase(), {
            fontFamily: DISPLAY,
            fontSize: '22px',
            color: WHITE_HEX,
        }).setOrigin(0, 0.5).setDepth(6);
        zoneName.setResolution(2);
        zoneName.setLetterSpacing(3);

        createButton(this, 118, 48, 160, 40, '← зоны', () => this.leave('ZoneSelect'), { fontSize: 18, depth: 6 });

        const passedCount = levels.filter((level) => this.cleared.has(level.id)).length;
        const passed = this.add.text(W - 150, 48, `${passedCount} / ${levels.length}`, {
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

            const number = this.add.text(cx, top + 36, String(level.no).padStart(2, '0'), {
                fontFamily: DISPLAY,
                fontSize: '32px',
                color: this.cleared.has(level.id) ? GOLD_HEX : WHITE_HEX,
            }).setOrigin(0.5).setDepth(4);
            number.setResolution(2);

            const name = this.add.text(cx, top + 74, level.name, {
                fontFamily: FONT,
                fontSize: '15px',
                color: WHITE_HEX,
                align: 'center',
                wordWrap: { width: CELL_W - 28 },
            }).setOrigin(0.5).setDepth(4);
            name.setResolution(2);

            const hit = this.add.zone(cx, top + CELL_H / 2, CELL_W, CELL_H)
                .setInteractive({ useHandCursor: true })
                .setDepth(5);
            hit.on('pointerover', () => {
                this.hoverId = level.id;
                this.paintBorders(left0, top0, levels);
            });
            hit.on('pointerout', () => {
                if (this.hoverId === level.id) this.hoverId = 0;
                this.paintBorders(left0, top0, levels);
            });
            hit.on('pointerup', () => this.play(level.id));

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

        this.add.text(W / 2, H - 24, zone.blurb, {
            fontFamily: FONT,
            fontSize: '15px',
            color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.75).setDepth(4);

        onKey(this, 'ESC', () => this.leave('ZoneSelect'));

        EventBus.emit('current-scene-ready', this);
    }

    private paintBorders(left0: number, top0: number, levels: LevelDef[]) {
        const g = this.borders;
        g.clear();
        levels.forEach((level, index) => {
            const col = index % GRID_COLS;
            const row = Math.floor(index / GRID_COLS);
            const left = left0 + col * (CELL_W + GAP_X);
            const top = top0 + row * (CELL_H + GAP_Y);
            const hot = this.hoverId === level.id || this.cleared.has(level.id);
            g.lineStyle(2, hot ? GOLD : WHITE, this.cleared.has(level.id) && this.hoverId !== level.id ? 0.9 : 1);
            g.strokeRoundedRect(left, top, CELL_W, CELL_H, 6);
        });
    }

    private edit(level: LevelDef) {
        if (this.leaving) return;
        this.leaving = true;
        const draft = draftFromLevel(level);
        saveCurrent(draft);
        this.registry.set('workshopDraft', draft);
        tone(480, 0.05);
        this.scene.start('Editor');
    }

    private play(id: number) {
        if (this.leaving) return;
        this.leaving = true;
        tone(560, 0.06);
        this.registry.set('editorTest', false);
        this.registry.set('levelId', id);
        this.cameras.main.fadeOut(160, 0, 0, 0);
        this.time.delayedCall(160, () => this.scene.start('Game'));
    }

    private leave(scene: string) {
        if (this.leaving) return;
        this.leaving = true;
        tone(420, 0.06);
        this.scene.start(scene);
    }

    update(_time: number, delta: number) {
        this.elapsed += delta;
        this.bg.clear();
        drawStars(this.bg, SKY, this.elapsed / 1000);
        drawCrescent(this.bg, 1230, 36, 16);
    }
}
