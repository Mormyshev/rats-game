import * as Phaser from 'phaser';
import { loadArt } from '../assets';
import { loadLevelOverrides } from '../levels';
import { buildWeights as buildMapWind } from '../map-wind';
import { buildWeights, loadMenuBits } from '../menu-motion';
import { makePlaceholderArt } from '../placeholder-art';
import { loadStars } from '../progress';
import { loadSounds } from '../sfx';
import { MAP, MAP_BASE, WIND } from './ZoneSelect';

export class Boot extends Phaser.Scene {
    constructor() {
        super('Boot');
    }

    preload() {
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
        };
        const fonts = document.fonts?.load
            ? // The sample text matters: without Cyrillic in it only the Latin half of the font is fetched.
            document.fonts.load('64px "Neucha"', 'Хвостатый маршрут: выведи всех крыс').catch(() => undefined)
            : Promise.resolve();
        const fontLimit = new Promise<void>((resolve) => {
            this.time.delayedCall(900, () => resolve());
        });
        Promise.all([Promise.race([fonts, fontLimit]), loadLevelOverrides()]).then(go);
    }
}
