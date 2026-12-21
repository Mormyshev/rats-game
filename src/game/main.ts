import * as Phaser from 'phaser';
import { Boot } from './scenes/Boot';
import { Editor } from './scenes/Editor';
import { Game } from './scenes/Game';
import { LevelSelect } from './scenes/LevelSelect';
import { MainMenu } from './scenes/MainMenu';
import { Shop } from './scenes/Shop';
import { TrapBook } from './scenes/TrapBook';
import { ZoneSelect } from './scenes/ZoneSelect';
import { installCrispView } from './view-scale';
import { attachGame } from './yandex';
import { installTextLocalization } from './i18n';

const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: 1280,
    height: 720,
    parent: 'game-container',
    backgroundColor: '#000000',
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [
        Boot,
        MainMenu,
        ZoneSelect,
        LevelSelect,
        Editor,
        Game,
        Shop,
        TrapBook,
    ],
    render: {
        antialias: true,
    },
    // All sound is our own Web Audio graph (sfx.ts). Phaser's sound manager would open a second,
    // unused AudioContext and, in dev where React mounts the game twice, try to suspend it after closing.
    audio: {
        noAudio: true,
    },
};

const StartGame = (parent: string) => {
    installTextLocalization();
    const game = new Phaser.Game({ ...config, parent });
    installCrispView(game);
    attachGame(game);
    return game;
};

export default StartGame;
