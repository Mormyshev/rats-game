import * as Phaser from 'phaser';
import { ATLAS } from './assets';

/**
 * Rat fur colours. Each colour is a repainted rat picture turned into a
 * colour table (public/assets/art/fur/<id>.png, 32 levels a channel, built by comparing it pixel
 * by pixel with rat.png); the game runs every rat frame of the atlas through the table once, into
 * a texture of its own with the same frame names. A colour opens with an achievement.
 *
 * The pinto's chocolate spots cannot come from a colour table, so it is painted frame by frame:
 * an atlas of its own (public/assets/art/fur/pinto-atlas.png) holding every rat frame.
 */
export type FurId = 'cream' | 'ginger' | 'smoke' | 'charcoal' | 'pinto';

/** Furs painted as a whole atlas of rat frames rather than made from a colour table. */
const PAINTED: ReadonlySet<FurId> = new Set<FurId>(['pinto']);
const paintedKey = (id: FurId) => `rats-${id}`;

export interface Fur {
    id: FurId;
    name: string;
    /** The achievement that gives it free; none for the rat's own cream. */
    achievement?: string;
    /** Its price in cheese, to have it before the achievement. */
    price?: number;
}

export const FURS: Fur[] = [
    { id: 'cream', name: 'Кремовая' },
    { id: 'ginger', name: 'Рыжая', achievement: 'yard', price: 300 },
    { id: 'smoke', name: 'Дымчатая', achievement: 'cellar', price: 450 },
    { id: 'charcoal', name: 'Угольная', achievement: 'trials', price: 650 },
    { id: 'pinto', name: 'Пятнистая', achievement: 'machines', price: 900 },
];

export const furTable = (id: FurId) => `fur-${id}`;

export function loadFurTables(scene: Phaser.Scene) {
    for (const fur of FURS) {
        if (fur.id === 'cream') continue;
        if (PAINTED.has(fur.id)) scene.load.atlas(paintedKey(fur.id), `assets/art/fur/${fur.id}-atlas.png`, `assets/art/fur/${fur.id}-atlas.json`);
        else scene.load.image(furTable(fur.id), `assets/art/fur/${fur.id}.png`);
    }
}

/** Rat frames are the ones the colour applies to. */
const isRatFrame = (name: string) => name === 'rat' || name.startsWith('rat-');

/**
 * The texture key rats of this colour are drawn from: the atlas itself for cream, else a recoloured
 * copy made the first time it is asked for.
 */
export function furTexture(scene: Phaser.Scene, id: FurId): string {
    if (id === 'cream') return ATLAS;
    if (PAINTED.has(id)) return scene.textures.exists(paintedKey(id)) ? paintedKey(id) : ATLAS;
    const key = `${ATLAS}-${id}`;
    if (scene.textures.exists(key)) return key;
    if (!scene.textures.exists(furTable(id)) || !scene.textures.exists(ATLAS)) return ATLAS;
    const atlas = scene.textures.get(ATLAS);
    const source = atlas.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return ATLAS;
    ctx.drawImage(source, 0, 0);
    const lut = readTable(scene.textures.get(furTable(id)).getSourceImage() as HTMLImageElement);
    if (!lut) return ATLAS;
    const names = atlas.getFrameNames();
    for (const name of names) {
        if (!isRatFrame(name)) continue;
        const f = atlas.get(name);
        const data = ctx.getImageData(f.cutX, f.cutY, f.cutWidth, f.cutHeight);
        const px = data.data;
        for (let i = 0; i < px.length; i += 4) {
            if (px[i + 3] === 0) continue;
            const cell = (((px[i] >> 3) * 32 + (px[i + 1] >> 3)) * 32 + (px[i + 2] >> 3)) * 3;
            px[i] = lut[cell];
            px[i + 1] = lut[cell + 1];
            px[i + 2] = lut[cell + 2];
        }
        ctx.putImageData(data, f.cutX, f.cutY);
    }
    const texture = scene.textures.addCanvas(key, canvas);
    if (!texture) return ATLAS;
    for (const name of names) {
        const f = atlas.get(name);
        texture.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
    }
    return key;
}

/** The colour table as r,g,b per cell, cell = (r * 32 + g) * 32 + b (the image is 1024 × 32: x = b * 32 + g, y = r). */
function readTable(image: HTMLImageElement): Uint8Array | null {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0);
    const px = ctx.getImageData(0, 0, image.width, image.height).data;
    const out = new Uint8Array(32 * 32 * 32 * 3);
    for (let r = 0; r < 32; r++) {
        for (let g = 0; g < 32; g++) {
            for (let b = 0; b < 32; b++) {
                const src = (r * image.width + (b * 32 + g)) * 4;
                const cell = ((r * 32 + g) * 32 + b) * 3;
                out[cell] = px[src];
                out[cell + 1] = px[src + 1];
                out[cell + 2] = px[src + 2];
            }
        }
    }
    return out;
}
