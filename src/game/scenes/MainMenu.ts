import * as Phaser from 'phaser';
<<<<<<< HEAD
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
=======
import { addBackground, BG_MENU, STUDIO_LOGO } from '../assets';
import { EventBus } from '../EventBus';
import { MenuMotion } from '../menu-motion';
import { createMenuTitle } from '../menu-title';
import { createPlayButton } from '../play-button';
import { play as playSound, playMusic } from '../sfx';
import { openSoundPanel } from '../sound-panel';
import { DISPLAY, H, MUTED_HEX, W } from '../theme';
import { createButton, onKey } from '../widgets';
import { gameReady } from '../yandex';
import { hideLoading } from '../../loading';

const GAME_TITLE = 'ХВОСТАТЫЙ МАРШРУТ';

export class MainMenu extends Phaser.Scene {
    private motion!: MenuMotion;
    private leaving = false;
    private playButton!: { update: (delta: number) => void };
    private title!: { update: (delta: number) => void };
    private panelOpen = false;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

    constructor() {
        super('MainMenu');
    }

    create() {
<<<<<<< HEAD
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
=======
        playMusic('menu');
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(280, 0, 0, 0);
        this.leaving = false;
        this.panelOpen = false;
        addBackground(this, BG_MENU);
        // Wind, the rat, the windmill, the stars and the lantern's light (see menu-motion.ts).
        this.motion = new MenuMotion(this, 0);

        const subtitle = this.add.text(W / 2, 708, 'проведи всех крыс от норы до норы', {
            fontFamily: DISPLAY,
            fontSize: '18px',
            color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.85).setDepth(3);
        // The title's letters drop in one by one; fireflies and a low mist drift over the yard.
        this.title = createMenuTitle(this, GAME_TITLE, 580, 80, 3, subtitle);

        const play = () => {
            if (this.leaving || this.panelOpen) return;
            this.leaving = true;
            playSound('menu-play');
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            this.cameras.main.fadeOut(180, 0, 0, 0);
            this.time.delayedCall(180, () => this.scene.start('ZoneSelect'));
        };

<<<<<<< HEAD
        createButton(this, W / 2 - 160, 662, 260, 52, 'ИГРАТЬ', play, { fontSize: 26, fill: true, font: DISPLAY, depth: 5 });
=======
        this.playButton = createPlayButton(this, W / 2, 660, 270, 54, 'ИГРАТЬ', play);
        // The studio's mark in the bottom right corner, as developers sign a start screen.
        if (this.textures.exists(STUDIO_LOGO)) {
            const logo = this.add.image(W - 14, H - 10, STUDIO_LOGO).setOrigin(1, 1).setDepth(3).setAlpha(0.92);
            logo.setScale(96 / logo.height);
        }
        // Top right: the top left of the picture is the lantern and its bracket.
        createButton(this, W - 100, 40, 164, 40, '♪ Громкость', () => {
            if (this.panelOpen) return;
            this.panelOpen = true;
            openSoundPanel(this, () => (this.panelOpen = false));
        }, { fontSize: 16, depth: 5 });
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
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

<<<<<<< HEAD
=======
        // The menu can be used now: the platform may take its loading screen away.
        gameReady();
        hideLoading();
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        EventBus.emit('current-scene-ready', this);
    }

    update(_time: number, delta: number) {
<<<<<<< HEAD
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
=======
        this.motion.update(delta);
        this.title.update(delta);
        this.playButton.update(delta);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    }
}
