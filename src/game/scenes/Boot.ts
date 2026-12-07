import * as Phaser from 'phaser';
<<<<<<< HEAD
import { loadLevelOverrides } from '../levels';
=======
import { loadArt } from '../assets';
import { loadLevelOverrides } from '../levels';
import { buildWeights as buildMapWind } from '../map-wind';
import { buildWeights, loadMenuBits } from '../menu-motion';
import { makePlaceholderArt } from '../placeholder-art';
import { loadStars } from '../progress';
import { hideLoading, showLoading } from '../../loading';
import { loadSounds } from '../sfx';
import { MAP, MAP_BASE, WIND } from './ZoneSelect';
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

export class Boot extends Phaser.Scene {
    constructor() {
        super('Boot');
    }

<<<<<<< HEAD
    create() {
        this.cameras.main.setBackgroundColor('#000000');
        let started = false;
        const go = () => {
            if (started) return;
            started = true;
            this.scene.start('MainMenu');
        };
        const fonts = document.fonts?.load
            ? document.fonts.load('64px "Russo One"').catch(() => undefined)
=======
    preload() {
        // The page's loading card fills with the art: from where the platform start left it to 90%.
        this.load.on('progress', (share: number) => showLoading(0.12 + share * 0.78));
        loadArt(this);
        loadMenuBits(this);
        // The chapter map's painting: its wind is worked out below, so the map opens without a stall.
        this.load.image(MAP, `${MAP_BASE}bg-map.jpg`);
    }

    create() {
        this.cameras.main.setBackgroundColor('#000000');
        this.registry.set('stars', loadStars());
        makePlaceholderArt(this);
        void loadSounds();
        // Which parts of the menu picture and the chapter map may move: worked out now, while the font loads.
        if (this.sys.renderer.type === Phaser.WEBGL) {
            buildWeights(this);
            buildMapWind(this, MAP, WIND);
        }
        let started = false;
        // React StrictMode destroys the first game in dev; its pending promises must not start a scene.
        let alive = true;
        this.events.once(Phaser.Scenes.Events.DESTROY, () => { alive = false; });
        const go = () => {
            if (started || !alive) return;
            started = true;
            this.scene.start('MainMenu');
            // The menu takes it away once it stands; this is in case the menu is skipped.
            this.time.delayedCall(1500, hideLoading);
        };
        const fonts = document.fonts?.load
            ? // The sample text matters: without Cyrillic in it only the Latin half of the font is fetched.
            document.fonts.load('64px "Neucha"', 'Хвостатый маршрут: выведи всех крыс').catch(() => undefined)
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            : Promise.resolve();
        const fontLimit = new Promise<void>((resolve) => {
            this.time.delayedCall(900, () => resolve());
        });
        Promise.all([Promise.race([fonts, fontLimit]), loadLevelOverrides()]).then(go);
    }
}
