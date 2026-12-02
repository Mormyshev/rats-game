import * as Phaser from 'phaser';
import { addBackground, addFrame, ATLAS, BG_SELECT } from '../assets';
import { EventBus } from '../EventBus';
import { levelsIn, totalStars, ZONES, type ZoneInfo } from '../levels';
import type { StarMap } from '../progress';
import { play, playMusic } from '../sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, MUTED_HEX, W, WHITE_HEX } from '../theme';
import { createButton, onKey } from '../widgets';
import { zoneBefore, zoneOpen } from '../unlock';

/** Zone cards, four to a row, in play order. Later zones open once enough stars are collected. */
const COLS = 4;
const CARD_W = 280;
const CARD_H = 214;
const GAP_X = 22;
const GAP_Y = 24;
const TOP = 172;

export class ZoneSelect extends Phaser.Scene {
    private borders!: Phaser.GameObjects.Graphics;
    private leaving = false;
    private hoverId = 0;
    private notice!: Phaser.GameObjects.Text;

    constructor() {
        super('ZoneSelect');
    }

    private open(zone: ZoneInfo): boolean {
        return zoneOpen(zone, (this.registry.get('stars') as StarMap | undefined) ?? {});
    }

    private cell(index: number): { left: number; top: number } {
        const row = Math.floor(index / COLS);
        const inRow = Math.min(COLS, ZONES.length - row * COLS);
        const left0 = (W - (inRow * CARD_W + (inRow - 1) * GAP_X)) / 2;
        return { left: left0 + (index % COLS) * (CARD_W + GAP_X), top: TOP + row * (CARD_H + GAP_Y) };
    }

    create() {
        playMusic('menu');
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(240, 0, 0, 0);
        this.leaving = false;
        this.hoverId = 0;
        const stars = (this.registry.get('stars') as StarMap | undefined) ?? {};
        const cleared = new Set<number>(Object.keys(stars).map(Number));
        addBackground(this, BG_SELECT);
        this.borders = this.add.graphics().setDepth(3);

        const title = this.add.text(W / 2, 112, 'ЗОНЫ', { fontFamily: DISPLAY, fontSize: '42px', color: GOLD_HEX }).setOrigin(0.5).setDepth(6);
        title.setResolution(2);
        title.setLetterSpacing(6);
        createButton(this, 118, 48, 160, 40, '← меню', () => this.leave(), { fontSize: 18, depth: 6, sound: null });
        createButton(this, W - 330, 48, 170, 40, 'Книга подвохов', () => this.go('TrapBook'), { fontSize: 16, depth: 6 });
        createButton(this, W - 140, 48, 170, 40, 'Лавка', () => this.go('Shop'), { fontSize: 18, depth: 6 });
        const all = totalStars(stars);
        this.add.text(W / 2, 148, `★ ${all}`, { fontFamily: FONT, fontSize: '18px', color: GOLD_HEX, fontStyle: 'bold' }).setOrigin(0.5).setDepth(6);

        ZONES.forEach((zone, index) => {
            const { left, top } = this.cell(index);
            const cx = left + CARD_W / 2;
            const levels = levelsIn(zone.id);
            const done = levels.filter((level) => cleared.has(level.id)).length;
            const starCount = levels.reduce((sum, level) => sum + (stars[level.id] ?? 0), 0);
            const open = this.open(zone);
            const alpha = open ? 1 : 0.55;

            addFrame(this, 'card', cx, top + CARD_H / 2, CARD_W, CARD_H).setDepth(2).setAlpha(open ? 1 : 0.7);
            this.add.text(cx, top + 40, zone.label, { fontFamily: DISPLAY, fontSize: '20px', color: GOLD_HEX }).setOrigin(0.5).setDepth(4).setAlpha(alpha).setLetterSpacing(3);
            this.add.text(cx, top + 82, zone.name.toUpperCase(), {
                fontFamily: DISPLAY, fontSize: '24px', color: WHITE_HEX, align: 'center', wordWrap: { width: CARD_W - 40 },
            }).setOrigin(0.5).setDepth(4).setAlpha(alpha);
            this.add.text(cx, top + 124, zone.blurb, {
                fontFamily: FONT, fontSize: '14px', color: MUTED_HEX, align: 'center', wordWrap: { width: CARD_W - 40 },
            }).setOrigin(0.5).setDepth(4).setAlpha(0.8 * alpha);
            const before = zoneBefore(zone);
            const foot = open
                ? `${done} / ${levels.length}   ★ ${starCount} / ${levels.length * 3}`
                : `после «${before?.name ?? ''}»${zone.supporter ? '\nили «Поддержать»' : ''}`;
            if (!open && this.textures.get(ATLAS).has('zone-lock')) {
                const lock = this.add.image(left + CARD_W - 36, top + 38, ATLAS, 'zone-lock').setDepth(4);
                lock.setScale(34 / lock.frame.realHeight);
            }
            this.add.text(cx, top + 168, foot, {
                fontFamily: FONT, fontSize: '16px', color: open ? MUTED_HEX : GOLD_HEX, fontStyle: 'bold', align: 'center',
            }).setOrigin(0.5).setDepth(4);

            const hit = this.add.zone(cx, top + CARD_H / 2, CARD_W, CARD_H).setInteractive({ useHandCursor: true }).setDepth(5);
            hit.on('pointerover', () => {
                this.hoverId = zone.id;
                this.paint();
            });
            hit.on('pointerout', () => {
                if (this.hoverId === zone.id) this.hoverId = 0;
                this.paint();
            });
            hit.on('pointerup', () => {
                if (open) {
                    this.enter(zone.id);
                    return;
                }
                play('ui-back');
                const left = before ? levelsIn(before.id).filter((level) => !cleared.has(level.id)).length : 0;
                this.notice.setText(`Откроется, когда будет пройдена «${before?.name ?? ''}»: осталось уровней — ${left}`);
            });
        });
        this.paint();

        this.notice = this.add.text(W / 2, H - 36, '', {
            fontFamily: FONT, fontSize: '15px', color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.85).setDepth(4);

        onKey(this, 'ESC', () => this.leave());
        EventBus.emit('current-scene-ready', this);
    }

    private paint() {
        const g = this.borders;
        g.clear();
        ZONES.forEach((zone, index) => {
            if (this.hoverId !== zone.id) return;
            const { left, top } = this.cell(index);
            g.lineStyle(3, GOLD, this.open(zone) ? 1 : 0.4);
            g.strokeRoundedRect(left + 3, top + 3, CARD_W - 6, CARD_H - 6, 10);
        });
    }

    private enter(zoneId: number) {
        if (this.leaving) return;
        this.leaving = true;
        play('ui-select');
        this.registry.set('zoneId', zoneId);
        this.cameras.main.fadeOut(160, 0, 0, 0);
        this.time.delayedCall(160, () => this.scene.start('LevelSelect'));
    }

    private go(scene: string) {
        if (this.leaving) return;
        this.leaving = true;
        play('ui-select');
        this.scene.start(scene);
    }

    private leave() {
        if (this.leaving) return;
        this.leaving = true;
        play('ui-back');
        this.scene.start('MainMenu');
    }
}
