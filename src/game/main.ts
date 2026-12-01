import * as Phaser from 'phaser';
import { Boot } from './scenes/Boot';
import { Editor } from './scenes/Editor';
import { Game } from './scenes/Game';
import { LevelSelect } from './scenes/LevelSelect';
import { MainMenu } from './scenes/MainMenu';
import { ZoneSelect } from './scenes/ZoneSelect';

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
    ],
    render: {
        antialias: true,
    },
};

const StartGame = (parent: string) => {
    return new Phaser.Game({ ...config, parent });
};

export default StartGame;
