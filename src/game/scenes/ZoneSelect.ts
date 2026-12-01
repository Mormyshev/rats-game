import * as Phaser from 'phaser';
import { drawCrescent, drawStars, SKY } from '../art';
import { EventBus } from '../EventBus';
import { levelsIn, ZONES } from '../levels';
import { tone } from '../sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, MUTED_HEX, W, WHITE, WHITE_HEX } from '../theme';
import { createButton, onKey } from '../widgets';

export class ZoneSelect extends Phaser.Scene {
    private bg!: Phaser.GameObjects.Graphics;
    private borders!: Phaser.GameObjects.Graphics;
    private elapsed = 0;
    private leaving = false;
    private hoverId = 0;
    private cleared = new Set<number>();

    constructor() {
        super('ZoneSelect');
    }

    create() {
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(240, 0, 0, 0);
        this.leaving = false;
        this.hoverId = 0;
        this.cleared = new Set<number>((this.registry.get('cleared') as number[] | undefined) ?? []);
        this.bg = this.add.graphics().setDepth(0);
        this.borders = this.add.graphics().setDepth(3);

        const title = this.add.text(W / 2, 118, 'ЗОНЫ', {
            fontFamily: DISPLAY,
            fontSize: '42px',
            color: GOLD_HEX,
        }).setOrigin(0.5).setDepth(6);
        title.setResolution(2);
        title.setLetterSpacing(6);

        createButton(this, 118, 48, 160, 40, '← меню', () => this.leave(), { fontSize: 18, depth: 6 });

        const cardW = 460;
        const cardH = 280;
        const gap = 48;
        const left0 = (W - (cardW * 2 + gap)) / 2;
        const top = 210;

        ZONES.forEach((zone, index) => {
            const left = left0 + index * (cardW + gap);
            const cx = left + cardW / 2;
            const levels = levelsIn(zone.id);
            const done = levels.filter((level) => this.cleared.has(level.id)).length;

            const head = this.add.text(cx, top + 78, `ЗОНА ${zone.id}`, {
                fontFamily: DISPLAY,
                fontSize: '28px',
                color: GOLD_HEX,
            }).setOrigin(0.5).setDepth(4);
            head.setResolution(2);
            head.setLetterSpacing(3);

            const name = this.add.text(cx, top + 128, zone.name.toUpperCase(), {
                fontFamily: DISPLAY,
                fontSize: '36px',
                color: WHITE_HEX,
            }).setOrigin(0.5).setDepth(4);
            name.setResolution(2);
            name.setLetterSpacing(2);

            const progress = this.add.text(cx, top + 188, `${done} / ${levels.length}`, {
                fontFamily: FONT,
                fontSize: '18px',
                color: MUTED_HEX,
                fontStyle: 'bold',
            }).setOrigin(0.5).setDepth(4);
            progress.setResolution(2);

            const hit = this.add.zone(cx, top + cardH / 2, cardW, cardH)
                .setInteractive({ useHandCursor: true })
                .setDepth(5);
            hit.on('pointerover', () => {
                this.hoverId = zone.id;
                this.paint(left0, top, cardW, cardH, gap);
            });
            hit.on('pointerout', () => {
                if (this.hoverId === zone.id) this.hoverId = 0;
                this.paint(left0, top, cardW, cardH, gap);
            });
            hit.on('pointerup', () => this.open(zone.id));
        });

        this.paint(left0, top, cardW, cardH, gap);

        this.add.text(W / 2, H - 48, 'подвал злее двора · на каждом уровне одна живая сборка', {
            fontFamily: FONT,
            fontSize: '15px',
            color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.75).setDepth(4);

        onKey(this, 'ESC', () => this.leave());
        EventBus.emit('current-scene-ready', this);
    }

    private paint(left0: number, top: number, cardW: number, cardH: number, gap: number) {
        const g = this.borders;
        g.clear();
        ZONES.forEach((zone, index) => {
            const left = left0 + index * (cardW + gap);
            const hot = this.hoverId === zone.id;
            g.lineStyle(2, hot ? GOLD : WHITE, 1);
            g.strokeRoundedRect(left, top, cardW, cardH, 6);
        });
    }

    private open(zoneId: number) {
        if (this.leaving) return;
        this.leaving = true;
        tone(560, 0.06);
        this.registry.set('zoneId', zoneId);
        this.cameras.main.fadeOut(160, 0, 0, 0);
        this.time.delayedCall(160, () => this.scene.start('LevelSelect'));
    }

    private leave() {
        if (this.leaving) return;
        this.leaving = true;
        tone(420, 0.06);
        this.scene.start('MainMenu');
    }

    update(_time: number, delta: number) {
        this.elapsed += delta;
        this.bg.clear();
        drawStars(this.bg, SKY, this.elapsed / 1000);
        drawCrescent(this.bg, 1180, 78, 22);
    }
}
