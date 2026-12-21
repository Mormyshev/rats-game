import * as Phaser from 'phaser';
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
import { localize } from '../i18n';
import { hideLoading } from '../../loading';

const GAME_TITLE = 'ХВОСТАТЫЙ МАРШРУТ';

export class MainMenu extends Phaser.Scene {
    private motion!: MenuMotion;
    private leaving = false;
    private playButton!: { update: (delta: number) => void };
    private title!: { update: (delta: number) => void };
    private panelOpen = false;

    constructor() {
        super('MainMenu');
    }

    create() {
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
        this.title = createMenuTitle(this, localize(GAME_TITLE), 580, 80, 3, subtitle);

        const play = () => {
            if (this.leaving || this.panelOpen) return;
            this.leaving = true;
            playSound('menu-play');
            this.cameras.main.fadeOut(180, 0, 0, 0);
            this.time.delayedCall(180, () => this.scene.start('ZoneSelect'));
        };

        this.playButton = createPlayButton(this, W / 2, 660, 270, 54, 'ИГРАТЬ', play);
        // The studio's mark in the bottom right corner, as developers sign a start screen.
        if (this.textures.exists(STUDIO_LOGO)) {
            const logo = this.add.image(W - 14, H - 10, STUDIO_LOGO).setOrigin(1, 1).setDepth(3).setAlpha(0.92);
            logo.setScale(96 / logo.height);
        }
        // Top right: the top left of the picture is the lantern and its bracket.
        createButton(this, W - 100, 40, 164, 40, '⚙ Настройки', () => {
            if (this.panelOpen) return;
            this.panelOpen = true;
            openSoundPanel(this, () => (this.panelOpen = false), () => this.scene.restart());
        }, { fontSize: 16, depth: 5 });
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

        // The menu can be used now: the platform may take its loading screen away.
        gameReady();
        hideLoading();
        EventBus.emit('current-scene-ready', this);
    }

    update(_time: number, delta: number) {
        this.motion.update(delta);
        this.title.update(delta);
        this.playButton.update(delta);
    }
}
