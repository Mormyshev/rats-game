import * as Phaser from 'phaser';
import { drawBrickMass, drawCrescent, drawFarmer, drawFence, drawHouse, drawRat, drawStars, SKY } from '../art';
import { EventBus } from '../EventBus';
import { chime } from '../sfx';
import { DISPLAY, GOLD_HEX, MUTED_HEX, W, WHITE_HEX } from '../theme';
import { createButton, onKey } from '../widgets';

const GROUND = 292;
const PIT = { x: 400, y: GROUND, w: 500, h: 206 };

export class MainMenu extends Phaser.Scene {
    private gfx!: Phaser.GameObjects.Graphics;
    private elapsed = 0;
    private leaving = false;

    constructor() {
        super('MainMenu');
    }

    create() {
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(280, 0, 0, 0);
        this.gfx = this.add.graphics();

        const title = this.add.text(W / 2, 552, 'ФЕРМЕР БРОСИЛ', {
            fontFamily: DISPLAY,
            fontSize: '58px',
            color: GOLD_HEX,
        }).setOrigin(0.5);
        title.setResolution(2);
        title.setLetterSpacing(4);

        const sub = this.add.text(W / 2, 608, 'крысиный дом', {
            fontFamily: DISPLAY,
            fontSize: '22px',
            color: WHITE_HEX,
        }).setOrigin(0.5);
        sub.setResolution(2);
        sub.setLetterSpacing(6);

        this.add.text(W / 2, 708, 'выведи всех крыс из норы в клетку', {
            fontFamily: '"Segoe UI", Arial, sans-serif',
            fontSize: '16px',
            color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.8);

        const play = () => {
            if (this.leaving) return;
            this.leaving = true;
            chime([523, 659, 784]);
            this.cameras.main.fadeOut(180, 0, 0, 0);
            this.time.delayedCall(180, () => this.scene.start('ZoneSelect'));
        };

        createButton(this, W / 2 - 160, 662, 260, 52, 'ИГРАТЬ', play, { fontSize: 26, fill: true, font: DISPLAY, depth: 5 });
        // Кнопка «КОНСТРУКТОР» скрыта
        // const workshop = () => {
        //     if (this.leaving) return;
        //     this.leaving = true;
        //     this.cameras.main.fadeOut(180, 0, 0, 0);
        //     this.time.delayedCall(180, () => this.scene.start('Editor'));
        // };
        // createButton(this, W / 2 + 160, 662, 260, 52, 'КОНСТРУКТОР', workshop, { fontSize: 22, font: DISPLAY, depth: 5 });
        onKey(this, 'ENTER', play);
        onKey(this, 'SPACE', play);

        EventBus.emit('current-scene-ready', this);
    }

    update(_time: number, delta: number) {
        this.elapsed += delta;
        const t = this.elapsed / 1000;
        const g = this.gfx;
        g.clear();

        drawStars(g, SKY, t);
        drawCrescent(g, 1164, 84, 26);

        g.lineStyle(2, 0xffffff, 1);
        g.lineBetween(0, GROUND, PIT.x, GROUND);
        g.lineBetween(PIT.x + PIT.w, GROUND, W, GROUND);

        drawHouse(g, 78, GROUND);
        drawFence(g, PIT.x + PIT.w + 28, GROUND, 6);

        const peek = Math.max(0, Math.sin(t * 0.85));
        drawRat(g, PIT.x + PIT.w - 36, GROUND + 8 - peek * 30, -1, t * 3, 0.85, 0.95);

        drawBrickMass(g, PIT.x, PIT.y, PIT.w, PIT.h);
        drawFarmer(g, PIT.x + 16, GROUND, t);

        const span = 150;
        const loop = (t * 46) % (span * 2);
        const forward = loop <= span;
        const local = forward ? loop : span * 2 - loop;
        drawRat(g, 1088 + local, GROUND - 10, forward ? 1 : -1, t * 10, 0.82);
    }
}
