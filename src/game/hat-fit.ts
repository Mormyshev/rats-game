import * as Phaser from 'phaser';
import anchors from './hat-anchors.json';
import type { HatId } from './wallet';

/**
 * Seats a painted hat on a rat sprite in any of its animation frames. hat-anchors.json gives, for
 * every frame of every rat sheet, where the head is (in frame pixels), how it is tilted and how
 * big it looks; and for every hat, which point of it sits on the head. A hat image placed with
 * `placeHat` follows the rat's frame, flip, position, scale, squash, lean and fade.
 */

interface Anchor { x: number; y: number; angle: number; scale: number; alpha: number }

/**
 * The anchors mark the top of the ear; a hat sits lower, on the crown of the head between the ear and
 * the eye. Source rat-frame pixels in the head's tilted space: forward, and down.
 */
const SEAT = { forward: 1.5, down: 5 };

/** Atlas frame names of the rat sheets, mapped to the motions in hat-anchors.json. */
const MOTIONS: Array<[RegExp, string]> = [
    [/^rat-run-(\d+)$/, 'run'],
    [/^rat-jump-(\d+)$/, 'jump'],
    [/^rat-fall-(\d+)$/, 'fall'],
    [/^rat-shaft-(\d+)$/, 'shaft'],
    [/^rat-climb-(\d+)$/, 'climb'],
    [/^rat-hit-spikes-(\d+)$/, 'hitSpikes'],
    [/^rat-hit-saw-(\d+)$/, 'hitSaw'],
    [/^rat-scared()$/, 'scared'],
    [/^rat-wait-(\d+)$/, 'wait'],
    [/^rat-sniff-(\d+)$/, 'sniff'],
    [/^rat-nibble-(\d+)$/, 'nibble'],
    [/^rat-glide-(\d+)$/, 'glide'],
    [/^rat-yawn-(\d+)$/, 'yawn'],
];

function headAnchor(frame: string): Anchor | null {
    for (const [pattern, id] of MOTIONS) {
        const match = pattern.exec(frame);
        if (!match) continue;
        const motion = anchors.motions.find((item) => item.id === id);
        const anchor = motion?.anchors[match[1] ? Number(match[1]) : 0];
        return anchor ?? null;
    }
    return null;
}

/** The hat's atlas frame. */
export const hatFrame = (id: HatId) => `hat-${id}`;

/** Puts `hat` on the head of `rat` as the rat is drawn right now. False when the frame has no head anchor. */
export function placeHat(hat: Phaser.GameObjects.Image, rat: Phaser.GameObjects.Image, id: HatId): boolean {
    const anchor = headAnchor(rat.frame.name);
    const spec = anchors.hats.find((item) => item.id === id);
    if (!anchor || !spec || anchor.alpha <= 0) return false;
    const fw = rat.frame.realWidth;
    const fh = rat.frame.realHeight;
    const flip = rat.flipX;
    const side = flip ? -1 : 1;
    // The head's tilt, mirrored with the rat; the hat's own offset is measured in that tilted space.
    const tilt = (side * anchor.angle * Math.PI) / 180;
    const ox = side * (spec.offsetX + SEAT.forward);
    const oy = spec.offsetY + SEAT.down;
    const hx = (flip ? fw - anchor.x : anchor.x) + ox * Math.cos(tilt) - oy * Math.sin(tilt);
    const hy = anchor.y + ox * Math.sin(tilt) + oy * Math.cos(tilt);
    // From the rat's origin, through its scale (squash included) and its lean.
    const dx = (hx - rat.originX * fw) * rat.scaleX;
    const dy = (hy - rat.originY * fh) * rat.scaleY;
    const lean = rat.rotation;
    hat.setPosition(rat.x + dx * Math.cos(lean) - dy * Math.sin(lean), rat.y + dx * Math.sin(lean) + dy * Math.cos(lean));
    hat.setFlipX(flip).setOrigin(flip ? 1 - spec.originX : spec.originX, spec.originY).setRotation(lean + tilt);
    const width = spec.gameWidth * anchor.scale * (Math.abs(rat.scaleX) / anchors.referenceGameRatScale);
    hat.setScale(width / hat.frame.realWidth).setAlpha(rat.alpha * anchor.alpha).setVisible(rat.visible);
    return true;
}
