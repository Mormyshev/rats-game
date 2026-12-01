import * as Phaser from 'phaser';
import { loadLevelOverrides } from '../levels';

export class Boot extends Phaser.Scene {
    constructor() {
        super('Boot');
    }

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
            : Promise.resolve();
        const fontLimit = new Promise<void>((resolve) => {
            this.time.delayedCall(900, () => resolve());
        });
        Promise.all([Promise.race([fonts, fontLimit]), loadLevelOverrides()]).then(go);
    }
}
