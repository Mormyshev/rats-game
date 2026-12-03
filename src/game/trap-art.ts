import * as Phaser from 'phaser';
import { SpritePool } from './assets';

export type Layer = 'back' | 'under' | 'over';

/**
 * The painted trap pictures, taken from pools
 * every frame. `back` sits under the bricks, so a pipe going into a wall or the floor is hidden
 * where it enters; `under` is under the pieces and rats, `over` over them. The code-drawn glows,
 * hints and moving bits go on the graphics layers just above each.
 */
export class TrapArt {
    private pools: Record<Layer, SpritePool>;

    constructor(readonly scene: Phaser.Scene) {
        this.pools = { back: new SpritePool(scene, 0.99), under: new SpritePool(scene, 1.09), over: new SpritePool(scene, 4.18) };
    }

    begin() {
        for (const pool of Object.values(this.pools)) pool.begin();
    }

    end() {
        for (const pool of Object.values(this.pools)) pool.end();
    }

    /** A picture `w` game pixels wide (height keeps its proportions), its origin at `x`,`y`. */
    put(layer: Layer, frame: string, x: number, y: number, w: number, ox = 0.5, oy = 1): Phaser.GameObjects.Image {
        const image = this.pools[layer].take(frame).setOrigin(ox, oy).setPosition(x, y).clearTint();
        return image.setScale(w / image.frame.realWidth);
    }
}
