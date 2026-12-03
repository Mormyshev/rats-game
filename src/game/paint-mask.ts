/**
 * Which pixels of a painting may move, worked out from their colours: shared by the living menu
 * and the living chapter map. A mask is a float per pixel of the whole painting, 0 still … 1 free.
 */

export type Rect = { x: number; y: number; w: number; h: number };

export const smooth = (lo: number, hi: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
    return t * t * (3 - 2 * t);
};

export const inside = (x: number, y: number, r: Rect) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

/** Hue (degrees), saturation and value of an RGB pixel. */
export function hsv(r: number, g: number, b: number): [number, number, number] {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const v = max / 255;
    const s = max === 0 ? 0 : (max - min) / max;
    let hue = 0;
    if (max !== min) {
        if (max === r) hue = 60 * (((g - b) / (max - min)) % 6);
        else if (max === g) hue = 60 * ((b - r) / (max - min) + 2);
        else hue = 60 * ((r - g) / (max - min) + 4);
    }
    return [hue < 0 ? hue + 360 : hue, s, v];
}

/** Largest value within `r` pixels, at full strength or fading with distance. */
function grow(from: Float32Array, w: number, h: number, r: number, falloff: boolean): Float32Array {
    const to = new Float32Array(from.length);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let m = 0;
            for (let dy = -r; dy <= r; dy++) {
                const yy = y + dy;
                if (yy < 0 || yy >= h) continue;
                for (let dx = -r; dx <= r; dx++) {
                    const xx = x + dx;
                    if (xx < 0 || xx >= w || dx * dx + dy * dy > r * r + r) continue;
                    const v = from[yy * w + xx];
                    if (v <= m) continue;
                    m = Math.max(m, falloff ? v * (1 - Math.hypot(dx, dy) / (r + 1)) : v);
                }
            }
            to[y * w + x] = m;
        }
    }
    return to;
}

/**
 * Pick the pixels of `rect` that may move, grow them by `radius` at full strength (so a leaf's
 * dark outline and veins move with it and nothing slides under its outline), soften the rim
 * over `soft` pixels, and keep the rectangle's own border still, fading in over `feather` pixels.
 * Written into `into` (the whole painting, `width` pixels wide) where larger.
 */
export function addMask(
    data: Uint8ClampedArray,
    into: Float32Array,
    width: number,
    rect: Rect,
    pick: (r: number, g: number, b: number, x: number, y: number) => number,
    radius: number,
    soft: number,
    feather = 6,
) {
    const mask = new Float32Array(rect.w * rect.h);
    for (let j = 0; j < rect.h; j++) {
        for (let i = 0; i < rect.w; i++) {
            const x = rect.x + i;
            const y = rect.y + j;
            const o = (y * width + x) * 4;
            mask[j * rect.w + i] = pick(data[o], data[o + 1], data[o + 2], x, y);
        }
    }
    const grown = grow(grow(mask, rect.w, rect.h, radius, false), rect.w, rect.h, soft, true);
    for (let j = 0; j < rect.h; j++) {
        for (let i = 0; i < rect.w; i++) {
            const edge = Math.min(i, j, rect.w - 1 - i, rect.h - 1 - j);
            const v = grown[j * rect.w + i] * smooth(1, feather, edge);
            const k = (rect.y + j) * width + rect.x + i;
            if (v > into[k]) into[k] = v;
        }
    }
}
