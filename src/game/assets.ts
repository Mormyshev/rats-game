import * as Phaser from 'phaser';
import { loadDecor } from './decor';
import { loadFurTables } from './fur';
import { H, W } from './theme';

/**
 * Painted art. Everything lives at twice the game's pixel size and is drawn at half scale,
 * so it stays sharp when the canvas is stretched to a large screen.
 */
export const ATLAS = 'art';
export const BG_MENU = 'bg-menu';
export const BG_SELECT = 'bg-select';
export const BG_GAME = 'bg-game';
export const BRICK = 'brick';
export const LEDGE = 'ledge';
/** The studio's mark for the corner of the start screen. */
export const STUDIO_LOGO = 'studio-logo';

/** Each zone set's background and wall pictures. The yard keeps the original red brick. */
export const LOOKS = {
    yard: { bg: 'bg-zone-yard', brick: BRICK, ledge: LEDGE },
    cellar: { bg: 'bg-zone-cellar', brick: 'brick-cellar', ledge: 'ledge-cellar' },
    barn: { bg: 'bg-zone-barn', brick: 'brick-barn', ledge: 'ledge-barn' },
    pantry: { bg: 'bg-zone-pantry', brick: 'brick-pantry', ledge: 'ledge-pantry' },
    // The clockwork workshop of «Механизмы»: its own background, the barn's plank walls.
    machines: { bg: 'bg-zone-machines', brick: 'brick-barn', ledge: 'ledge-barn' },
} as const;
export type Look = (typeof LOOKS)[keyof typeof LOOKS];

let look: Look = LOOKS.yard;

/** The wall set the next board is painted with (board-view and the trap painter read it). */
export function useLook(next: Look) {
    look = next;
}

/** Wall and ledge texture keys for the current look, falling back to the red brick. */
export function wallKeys(scene: Phaser.Scene): { brick: string; ledge: string } {
    const ok = scene.textures.exists(look.brick) && scene.textures.exists(look.ledge);
    return ok ? { brick: look.brick, ledge: look.ledge } : { brick: BRICK, ledge: LEDGE };
}

/** The background for the current look, falling back to the old game background. */
export function lookBackground(scene: Phaser.Scene): string {
    return scene.textures.exists(look.bg) ? look.bg : BG_GAME;
}

/** Atlas pixels per game pixel. */
export const ART_SCALE = 2;

/** Centre of the fan's round opening, as a fraction of the fan body frame. */
export const FAN_CENTER = { x: 0.3484, y: 0.3689 };

const BASE = 'assets/art/';

export function loadArt(scene: Phaser.Scene) {
    scene.load.atlas(ATLAS, `${BASE}atlas.png`, `${BASE}atlas.json`);
    scene.load.image(BG_MENU, `${BASE}bg-menu.jpg`);
    scene.load.image(BG_SELECT, `${BASE}bg-select.jpg`);
    scene.load.image(BG_GAME, `${BASE}bg-game.jpg`);
    scene.load.image(BRICK, `${BASE}brick.png`);
    scene.load.image(LEDGE, `${BASE}ledge.png`);
    scene.load.image(STUDIO_LOGO, `${BASE}studio-logo.png`);
    loadFurTables(scene);
    loadDecor(scene);
    const walls = new Set<string>([BRICK]);
    for (const set of Object.values(LOOKS)) {
        scene.load.image(set.bg, `${BASE}${set.bg}.jpg`);
        if (walls.has(set.brick)) continue;
        walls.add(set.brick);
        scene.load.image(set.brick, `${BASE}${set.brick}.png`);
        scene.load.image(set.ledge, `${BASE}${set.ledge}.png`);
    }
}

export function hasArt(scene: Phaser.Scene): boolean {
    return scene.textures.exists(ATLAS);
}

/** A full-screen background picture behind everything else. */
export function addBackground(scene: Phaser.Scene, key: string, depth = -10): Phaser.GameObjects.Image | null {
    if (!scene.textures.exists(key)) return null;
    // World size, not canvas size: the canvas is larger than the world when the view is zoomed.
    return scene.add.image(0, 0, key).setOrigin(0, 0).setDisplaySize(W, H).setDepth(depth);
}

/** Corner size of each stretchable frame, in atlas pixels. */
const SLICES: Record<string, number> = {
    btn: 30,
    'btn-hover': 30,
    'btn-primary': 30,
    slot: 30,
    'slot-active': 30,
    card: 44,
};

/**
 * A frame stretched to `w`×`h` game pixels with its corners kept intact.
 * Built at atlas size and scaled down, so the corners keep their painted detail.
 */
export function addFrame(
    scene: Phaser.Scene,
    frame: string,
    x: number,
    y: number,
    w: number,
    h: number,
): Phaser.GameObjects.NineSlice {
    const s = SLICES[frame] ?? 30;
    const width = Math.max(w * ART_SCALE, s * 2 + 2);
    const height = Math.max(h * ART_SCALE, s * 2 + 2);
    const slice = scene.add.nineslice(x, y, ATLAS, frame, width, height, s, s, s, s);
    slice.setScale(w / width, h / height);
    return slice;
}

/** Scale an image so its frame fits inside `maxW`×`maxH` game pixels, keeping proportions. */
export function fitImage(image: Phaser.GameObjects.Image, maxW: number, maxH: number): Phaser.GameObjects.Image {
    const k = Math.min(maxW / image.frame.realWidth, maxH / image.frame.realHeight);
    image.setScale(k);
    return image;
}

/**
 * Images reused frame to frame: call `begin()`, `take()` one per thing to draw,
 * then `end()` hides whatever was not taken this frame.
 */
export class SpritePool {
    private items: Phaser.GameObjects.Image[] = [];
    private used = 0;

    /** Texture the frames are looked up in first (a recoloured copy of the atlas for rats). */
    private texture = ATLAS;

    constructor(private scene: Phaser.Scene, private depth: number) {}

    useTexture(key: string) {
        this.texture = key;
    }

    begin() {
        this.used = 0;
    }

    take(frame: string): Phaser.GameObjects.Image {
        let image = this.items[this.used];
        if (!image) {
            image = this.scene.add.image(0, 0, ATLAS, frame).setDepth(this.depth);
            this.items.push(image);
        }
        this.used++;
        // Frames not in the atlas yet are separate textures (placeholder-art.ts).
        if (this.texture !== ATLAS && this.scene.textures.get(this.texture).has(frame)) image.setTexture(this.texture, frame);
        else if (this.scene.textures.get(ATLAS).has(frame)) image.setTexture(ATLAS, frame);
        else image.setTexture(frame);
        return image
            .setCrop()
            .setVisible(true)
            .setAlpha(1)
            .setAngle(0)
            .setFlip(false, false)
            .setOrigin(0.5, 0.5)
            .setScale(1);
    }

    end() {
        for (let i = this.used; i < this.items.length; i++) this.items[i].setVisible(false);
    }

    /** The images taken so far this frame. */
    active(): Phaser.GameObjects.Image[] {
        return this.items.slice(0, this.used);
    }
}
