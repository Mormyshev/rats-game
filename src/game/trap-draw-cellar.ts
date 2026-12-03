import { ATLAS } from './assets';
import { ratProgress } from './logic';
import { COLS, ORIGIN_X, ORIGIN_Y, ROWS, TILE } from './theme';
import { TRAP_TIMING } from './traps';

/**
 * The cobweb's sheets (cobweb-idle 8, cobweb-catch 16): a gentle loop while it waits; when a rat
 * flies in, 0-3 stretch, 4-9 hold and tremble for as long as the web holds it, 10-15 spring back.
 */
const WEB_IDLE_MS = 110;
const WEB_STRETCH = 4;
const WEB_HOLD_FROM = 4;
const WEB_HOLD = 6;
const WEB_RELEASE_FROM = 10;
const WEB_RELEASE = 6;
const WEB_FRAME_MS = 36;
const WEB_HOLD_FRAME_MS = 70;
const WEB_WIDTH = 40;

/** The web's frame now: the catch of its latest rat, or the waiting loop. Mirrored for a rat going left. */
function webFrame(d: DrawCtx, web: { caught: Map<number, number> }): { frame: string; flip: boolean } {
    let at = -1;
    let id = -1;
    for (const [rat, when] of web.caught) if (when > at) [at, id] = [when, rat];
    const flip = d.world.rats.find((rat) => rat.id === id)?.dir === -1;
    const t = d.world.time - at;
    if (at >= 0 && t >= 0 && t < TRAP_TIMING.web + WEB_RELEASE * WEB_FRAME_MS) {
        if (t < WEB_STRETCH * WEB_FRAME_MS) return { frame: `cobweb-catch-${Math.floor(t / WEB_FRAME_MS)}`, flip };
        if (t < TRAP_TIMING.web) return { frame: `cobweb-catch-${WEB_HOLD_FROM + (Math.floor(t / WEB_HOLD_FRAME_MS) % WEB_HOLD)}`, flip };
        return { frame: `cobweb-catch-${WEB_RELEASE_FROM + Math.floor((t - TRAP_TIMING.web) / WEB_FRAME_MS)}`, flip };
    }
    return { frame: `cobweb-idle-${Math.floor(d.real / WEB_IDLE_MS) % 8}`, flip: false };
}
import { noise } from './trap-paint';
import type { DrawCtx } from './trap-view';

/** Drawing for the cellar set (water, darkness, oil, cobweb, pipes, draught) and the tricks set. */

const cellX = (c: number) => ORIGIN_X + c * TILE;
const cellY = (r: number) => ORIGIN_Y + r * TILE;

export function drawWater(d: DrawCtx) {
    const water = d.traps.water;
    if (!water) return;
    const t = d.top;
    const x0 = cellX(water.c0);
    const x1 = cellX(water.c1 + 1);
    const bottom = cellY(water.floor);
    const level = cellY(0) + water.level * TILE;
    // A dripping pipe over the basin (its picture is placed in drawCellar).
    const px = ORIGIN_X + ((water.c0 + water.c1 + 1) / 2) * TILE;
    const py = ORIGIN_Y + 1.2 * TILE;
    if (d.world.running) {
        for (let i = 0; i < 3; i++) {
            const p = (d.real / 520 + i / 3) % 1;
            t.fillStyle(0xa8d8f0, 0.85);
            t.fillEllipse(px + 3, py + 12 + p * p * (level - py - 12), 3, 5);
        }
    }
    if (level < bottom - 0.5) {
        t.fillStyle(0x24628c, 0.5);
        t.fillRect(x0, level, x1 - x0, bottom - level);
        t.fillStyle(0x123a58, 0.35);
        t.fillRect(x0, level + (bottom - level) * 0.5, x1 - x0, (bottom - level) * 0.5);
        t.lineStyle(1.6, 0xbfe6f7, 0.75);
        t.beginPath();
        for (let x = x0; x <= x1; x += 4) {
            const y = level + Math.sin(x / 9 + d.real / 280) * 1.2;
            if (x === x0) t.moveTo(x, y);
            else t.lineTo(x, y);
        }
        t.strokePath();
        const ring = (d.real % 520) / 520;
        t.lineStyle(1.2, 0xbfe6f7, 0.6 * (1 - ring));
        t.strokeEllipse(px + 3, level, 6 + ring * 22, 2 + ring * 4);
    }
    for (const s of water.splashes) {
        const k = (d.now - s.at) / 500;
        if (k >= 1) continue;
        t.lineStyle(2, 0xd8f2ff, 0.8 * (1 - k));
        t.strokeEllipse(ORIGIN_X + (s.c + 0.5) * TILE, level, 10 + k * 40, 3 + k * 8);
    }
}

/**
 * The unlit cellar: pitch black. Only a lantern lights the board (a lantern shown as a hint
 * lights a little too, so a lesson's hint can be seen); each rat carries just enough of a glow
 * to follow it, and the burrow they come out of glows softly. The cage is not lit: finding it
 * is the lantern's job.
 */
/** With the miner's helmet: how dark the dark is (1 is pitch black), the beam's reach in cells and half its angle. */
const HELMET_DARK = 0.6;
const BEAM_REACH = 4.2;
const BEAM_HALF = 0.5;

export function drawDarkness(d: DrawCtx) {
    const dark = d.view.darkness;
    if (!dark) return;
    const ctx = dark.texture.context;
    const S = 4;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, dark.texture.width, dark.texture.height);
    // The miner's helmet: the dark is never quite black, so the board can be read before «Пуск».
    ctx.fillStyle = d.view.lamp ? `rgba(2, 3, 8, ${HELMET_DARK})` : 'rgb(2, 3, 8)';
    ctx.fillRect(0, 0, dark.texture.width, dark.texture.height);
    ctx.globalCompositeOperation = 'destination-out';
    const light = (x: number, y: number, r: number, strength = 1) => {
        const g = ctx.createRadialGradient(x / S, y / S, 0, x / S, y / S, r / S);
        g.addColorStop(0, `rgba(0,0,0,${strength})`);
        g.addColorStop(0.5, `rgba(0,0,0,${strength * 0.85})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x / S, y / S, r / S, 0, Math.PI * 2);
        ctx.fill();
    };
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const ch = d.traps.marks[r][c];
            if (ch === 'H' || ch === 'h') light(ORIGIN_X + (c + 0.5) * TILE, ORIGIN_Y + (r + 0.6) * TILE, 1.25 * TILE, 0.78);
        }
    }
    // The miner's helmet: a wide circle round each rat, and its headlamp's beam ahead of it the
    // way it runs; the goal burrow is lit too.
    const lamp = d.view.lamp;
    const beams: Array<{ x: number; y: number; dir: number }> = [];
    for (const rat of d.world.rats) {
        if (rat.saved || rat.died) continue;
        const p = ratProgress(rat);
        const x = ORIGIN_X + (p.c + 0.5) * TILE;
        const y = ORIGIN_Y + (p.r + 0.6) * TILE;
        light(x, y, (lamp ? 1.9 : 0.72) * TILE, lamp ? 0.9 : 0.6);
        if (lamp) beams.push({ x: x + rat.dir * 0.3 * TILE, y: y - 0.15 * TILE, dir: rat.dir });
    }
    const beam = (b: { x: number; y: number; dir: number }, reach: number, fill: (g: CanvasGradient) => void) => {
        const x = b.x / S;
        const y = b.y / S;
        const r = reach / S;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        fill(g);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const mid = b.dir > 0 ? 0 : Math.PI;
        ctx.arc(x, y, r, mid - BEAM_HALF, mid + BEAM_HALF);
        ctx.closePath();
        ctx.fill();
    };
    for (const b of beams) {
        beam(b, BEAM_REACH * TILE, (g) => {
            g.addColorStop(0, 'rgba(0,0,0,0.95)');
            g.addColorStop(0.6, 'rgba(0,0,0,0.7)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
        });
    }
    if (lamp) {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) if (d.traps.marks[r][c] === 'G' || d.traps.marks[r][c] === 'g') light(ORIGIN_X + (c + 1) * TILE, ORIGIN_Y + (r + 0.5) * TILE, 1.5 * TILE, 0.8);
        }
    }
    for (const [c, r] of d.view.ghostLights) light(ORIGIN_X + (c + 0.5) * TILE, ORIGIN_Y + (r + 0.4) * TILE, 3.6 * TILE, 0.7);
    const flicker = 1 + 0.03 * Math.sin(d.real / 90) + 0.02 * Math.sin(d.real / 37);
    const lanterns: Array<[number, number]> = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (d.world.items[r][c]?.kind === 'lantern') lanterns.push([c, r]);
    for (const [c, r] of lanterns) light(ORIGIN_X + (c + 0.5) * TILE, ORIGIN_Y + (r + 0.4) * TILE, 4.4 * TILE * flicker, 1);
    // The lantern's warm colour, as one smooth gradient on the same canvas (no rings).
    ctx.globalCompositeOperation = 'source-over';
    // The headlamp's beam is a pale cold yellow.
    for (const b of beams) {
        beam(b, BEAM_REACH * TILE, (g) => {
            g.addColorStop(0, 'rgba(255, 244, 200, 0.14)');
            g.addColorStop(1, 'rgba(255, 244, 200, 0)');
        });
    }
    for (const [c, r] of lanterns) {
        const x = (ORIGIN_X + (c + 0.5) * TILE) / S;
        const y = (ORIGIN_Y + (r + 1) * TILE - 20) / S;
        const radius = (3.8 * TILE * flicker) / S;
        const warm = ctx.createRadialGradient(x, y, 0, x, y, radius);
        warm.addColorStop(0, `rgba(255, 166, 74, ${0.16 * flicker})`);
        warm.addColorStop(0.45, 'rgba(255, 150, 60, 0.07)');
        warm.addColorStop(1, 'rgba(255, 140, 50, 0)');
        ctx.fillStyle = warm;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }
    dark.texture.refresh();
}

export function drawCellar(d: DrawCtx) {
    const o = d.o;
    const water = d.traps.water;
    if (water) {
        // The drop leaves the pipe's bent end, where drawWater starts it.
        const px = ORIGIN_X + ((water.c0 + water.c1 + 1) / 2) * TILE;
        const py = ORIGIN_Y + 1.2 * TILE;
        d.art.put('over', 'drip-pipe', px + 6, py + 12, 72, 0.93, 1);
    }

    for (const oil of d.traps.oils) {
        const cx = cellX(oil.c) + TILE / 2;
        const floor = cellY(oil.r + 1);
        d.art.put('under', 'oil-puddle', cx, floor + 2, 52, 0.5, 1);
        const glint = (d.real % 2600) / 2600;
        if (glint < 0.2) {
            o.fillStyle(0xffffff, 0.75 * Math.sin((glint / 0.2) * Math.PI));
            o.fillEllipse(cx - 16 + glint * 160, floor - 2, 5, 1.2);
        }
    }

    for (const web of d.traps.webs) {
        const cx = cellX(web.c) + TILE / 2;
        const floor = cellY(web.r + 1);
        const known = d.known.has(`web@${web.c},${web.r}`) || web.caught.size > 0;
        let pull = { x: 0, y: 0 };
        for (const rat of d.world.rats) {
            if (!web.caught.has(rat.id) || rat.moving || rat.hold <= 0) continue;
            pull = { x: (rat.dir === 1 ? 5 : -5) + Math.sin(d.real / 45) * 2, y: 4 };
        }
        // Barely there until it catches someone; a caught rat stretches it the way it flew in.
        let webTop: number;
        const live = webFrame(d, web);
        const sheet = d.art.scene.textures.get(ATLAS);
        const ref = sheet.has(live.frame) ? (sheet.get(live.frame).customData as { ref?: { x: number; y: number; w: number; h: number } }).ref : undefined;
        if (ref) {
            const image = d.art.put('under', live.frame, cx, floor + 2, WEB_WIDTH);
            const k = WEB_WIDTH / ref.w;
            const fw = image.frame.realWidth;
            const ox = (ref.x + ref.w / 2) / fw;
            image.setScale(k).setOrigin(live.flip ? 1 - ox : ox, (ref.y + ref.h) / image.frame.realHeight).setFlipX(live.flip);
            image.setAlpha(known ? 0.85 : 0.32);
            webTop = floor + 2 - ref.h * k;
        } else {
            const image = d.art.put('under', 'cobweb', cx + pull.x * 0.6, floor + 2 + pull.y * 0.5, WEB_WIDTH);
            image.setAlpha(known ? 0.85 : 0.32).setRotation(pull.x * 0.015);
            webTop = floor + 2 - image.displayHeight;
        }
        o.lineStyle(1, 0xeef3f8, (known ? 0.6 : 0.24) * 0.7);
        o.lineBetween(cx, webTop + 2, cx, ORIGIN_Y);
        const sy = webTop + 6 + Math.sin(d.real / 650) * 5;
        o.lineStyle(1, 0xeef3f8, 0.35);
        o.lineBetween(cx + 14, ORIGIN_Y, cx + 14, sy - 26);
        d.art.put('under', 'spider', cx + 14, sy, 20);
    }

    d.traps.pipes.forEach((pipe, index) => {
        // The pipe goes into the floor; the bricks hide it below the floor line.
        const [mc, mr] = pipe.mouth;
        const mx = cellX(mc) + TILE / 2;
        const floor = cellY(mr + 1);
        d.art.put('back', pipe.rusty ? 'pipe-mouth-rusty' : 'pipe-mouth', mx, floor - 20, 30, 0.5, 0);
        if (pipe.rusty) {
            const dd = (d.real % 2200) / 2200;
            o.fillStyle(0x8a4418, 0.9);
            o.fillEllipse(mx + 11, floor - 14 + dd * 12, 2.5, 3 + dd * 2);
        }
        // The far end comes out of a wall; the wall hides the rest of it.
        const [ec, er] = pipe.exit;
        const wallX = cellX(pipe.dir === 1 ? ec : ec + 1);
        const ey = cellY(er + 1) - 15;
        const endX = wallX + pipe.dir * 18;
        d.art.put('back', 'pipe-exit', endX, ey, 62, 1, 0.5).setFlipX(pipe.dir === -1).setOrigin(pipe.dir === 1 ? 1 : 0, 0.5);
        if (d.traps.pipeFound.has(index) || d.known.has(`pipe@${index}`)) {
            const from = { x: mx, y: floor - 24 };
            const to = { x: endX, y: ey };
            const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 60 };
            const q = (s: number) => ({
                x: (1 - s) * (1 - s) * from.x + 2 * (1 - s) * s * mid.x + s * s * to.x,
                y: (1 - s) * (1 - s) * from.y + 2 * (1 - s) * s * mid.y + s * s * to.y,
            });
            o.lineStyle(2, 0xd9534f, 0.75);
            for (let i = 0; i < 24; i += 2) {
                const p1 = q(i / 24);
                const p2 = q((i + 1) / 24);
                o.lineBetween(p1.x, p1.y, p2.x, p2.y);
            }
        }
    });

    for (const draft of d.traps.drafts) {
        const cx = cellX(draft.c) + TILE / 2;
        const cy = cellY(draft.r) + 18;
        const on = d.traps.runStart >= 0 && d.traps.draftOn() && !d.world.items[draft.r][draft.c];
        d.art.put('under', 'vent-grille', cx, cy, 30, 0.5, 0.5);
        // The ribbon streams out while the draught blows and hangs limp between gusts.
        const ribbon = d.art.put('under', 'vent-ribbon', cx + 12, cy - 8, 26, 0, 0.5);
        ribbon.setRotation(on ? Math.sin(d.real / 60) * 0.08 : Math.PI / 2 - 0.15 + Math.sin(d.real / 700) * 0.05);
        if (!on) continue;
        for (let i = 0; i < 7; i++) {
            const p = (d.real / 420 + noise(i)) % 1;
            const x = cx + 10 + p * 3.4 * TILE;
            const y = cy - 10 + noise(i + 30) * 30;
            o.lineStyle(1.4, 0xf0e6d4, 0.5 * Math.sin(p * Math.PI));
            o.lineBetween(x, y, x + 16, y);
        }
    }
}

export function drawTricks(d: DrawCtx) {
    const o = d.o;
    const t = d.top;
    const cloner = d.traps.cloner;
    if (cloner) {
        const x = cellX(cloner.c) + TILE / 2;
        const floor = cellY(cloner.r + 1);
        const last = cloner.flashes[cloner.flashes.length - 1] ?? -1e9;
        const k = (d.now - last) / 450;
        d.art.put('under', 'cloner', x, floor + 1, 48);
        // Each copy it makes: the column of light, fading.
        if (k >= 0 && k < 1) d.art.put('under', 'cloner-flash', x, floor + 1, 48).setAlpha(1 - k);
        for (const rat of d.world.rats) {
            if (!d.traps.clones.has(rat.id) || rat.saved || rat.died) continue;
            const p = ratProgress(rat);
            const sx = ORIGIN_X + (p.c + 0.5) * TILE;
            const sy = ORIGIN_Y + (p.r + 1) * TILE - 30 + Math.sin(d.real / 200 + rat.id) * 2;
            t.fillStyle(0x9fdcff, 0.35);
            t.fillCircle(sx, sy, 4);
            t.fillStyle(0xe8f7ff, 0.95);
            t.fillCircle(sx, sy, 1.6);
        }
    }

    const cat = d.traps.cat;
    if (cat) {
        const eyes = d.traps.catEyes();
        if (eyes !== 'closed') {
            o.fillStyle(0xffb52e, eyes === 'open' ? 0.3 : 0.1);
            for (const key of d.traps.catView()) {
                const [c, r] = key.split(',').map(Number);
                o.fillRect(cellX(c) + 1, cellY(r) + 1, TILE - 2, TILE - 2);
            }
        }
        const image = d.art.put('over', eyes === 'closed' ? 'cat-sleep' : eyes === 'open' ? 'cat-watch' : 'cat-peek', cellX(cat.c) + TILE / 2, cellY(cat.r + 1) + 1, 42);
        // Breathing, slower while asleep.
        image.setScale(image.scaleX, image.scaleY * (1 + Math.sin(d.real / (eyes === 'closed' ? 700 : 450)) * 0.015));
    }

    const rhythm = d.traps.rhythm;
    if (rhythm) {
        const lit = d.traps.runStart < 0 ? Math.floor(d.real / 550) % 2 === 0 : rhythm.state;
        const phase = d.traps.runStart < 0 ? 0 : (((d.traps.since() - rhythm.offset) % rhythm.period) + rhythm.period) % rhythm.period;
        const warn = lit && d.traps.runStart >= 0 && rhythm.on - phase < 200 ? 0.55 + 0.45 * Math.sin(d.real / 18) : 1;
        for (const [c, r] of rhythm.cells) {
            const x = cellX(c);
            const y = cellY(r);
            const slab = d.art.put('under', 'rhythm-slab', x + TILE / 2, y - 1, TILE - 2, 0.5, 0);
            slab.setDisplaySize(TILE - 2, 15);
            if (lit) {
                slab.setAlpha(warn);
                o.fillStyle(0x7fd0ff, 0.2 * warn);
                o.fillRect(x - 2, y - 4, TILE + 4, 22);
            } else {
                // Out: only a faint ghost of the slab, so it never passes for floor.
                slab.setAlpha(0.18).setTint(0x7fa8d0);
                o.lineStyle(1, 0x7fd0ff, 0.3);
                o.strokeRect(x + 2, y + 1, TILE - 4, 12);
            }
        }
    }

    const sneak = d.traps.sneak;
    if (sneak) {
        const cx = cellX(sneak.c) + TILE / 2;
        const floor = cellY(sneak.r + 1);
        const open = sneak.done || d.known.has(`sneak@${sneak.c},${sneak.r}`);
        d.art.put('under', open ? 'burrow-open' : 'burrow-crack', cx, floor + 3, 40, 0.5, 0.5);
        if (!open) {
            const g = (d.real % 2300) / 2300;
            if (g > 0.8) {
                const f = Math.sin(((g - 0.8) / 0.2) * Math.PI);
                o.fillStyle(0xffe08a, 0.9 * f);
                o.fillCircle(cx - 3, floor + 3, 1.1);
                o.fillCircle(cx + 2, floor + 3, 1.1);
            }
        }
    }
}
