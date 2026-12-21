import * as Phaser from 'phaser';
import { drawStar } from '../art';
import { addBackground, addFrame, ATLAS, BG_SELECT } from '../assets';
import type { StarMap } from '../progress';
import { EventBus } from '../EventBus';
import { LevelDef, levelsIn, ZONES } from '../levels';
import { approach, clamp01, diveInto, ensureSoft, inOutSine, outBack, outCubic, settleFrom } from '../motion';
import { draftFromLevel, saveCurrent } from '../workshop';
import { gateStars, levelLock, levelOpen } from '../unlock';
import { canEdit } from '../admin';
import { play, playMusic } from '../sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, MUTED_HEX, W, WHITE_HEX } from '../theme';
import { createButton, onKey } from '../widgets';
import { isCompactLandscape } from '../view-scale';
import { markMapReturn } from './ZoneSelect';

const GRID_COLS = 5;
const GRID_ROWS = 4;
const CELL_W = 210;
const CELL_H = 108;
const GAP_X = 18;
const GAP_Y = 16;
const MOBILE_CELL_H = 140;
const MOBILE_GAP_Y = 10;
const STAR_R = 7;
const STAR_GAP = 21;
/** The cards come in as a wave, each this much after the one before. */
const CASCADE_DELAY_MS = 120;
const CASCADE_STAGGER_MS = 32;
const CASCADE_MS = 300;
/** The chapter line: when its first letter starts to rise, the step to the next, how long each rises. */
const BLURB_DELAY_MS = 350;
const BLURB_STAGGER_MS = 34;
const BLURB_RISE_MS = 260;
/** Under the pointer a card rises this far and grows by this share; pressed, it gives a little. */
const LIFT = 7;
const GROW = 0.045;
const GLINT_MS = 520;

interface Card {
    open: boolean;
    node: Phaser.GameObjects.Container;
    shadow: Phaser.GameObjects.Image;
    outline: Phaser.GameObjects.Graphics;
    glint: Phaser.GameObjects.Graphics;
    stars: Phaser.GameObjects.Graphics[];
    x: number;
    y: number;
    index: number;
    over: boolean;
    down: boolean;
    hover: number;
    press: number;
    tilt: number;
    pointerX: number;
    glintAt: number;
}

export class LevelSelect extends Phaser.Scene {
    private leaving = false;
    private cards: Card[] = [];
    private stars: StarMap = {};
    private footer!: Phaser.GameObjects.Text;
    private mobileUI = false;
    /** The chapter's line, one letter at a time rising into place. */
    private blurbLetters: Array<{ text: Phaser.GameObjects.Text; at: number }> = [];
    private clock = 0;

    constructor() {
        super('LevelSelect');
    }

    create() {
        playMusic('menu');
        this.cameras.main.setBackgroundColor('#000000');
        // The view settles into place out of the dark, from a hair larger, as if just flown into.
        settleFrom(this, 1.08, W / 2, H / 2);
        this.leaving = false;
        this.cards = [];
        this.clock = 0;
        this.mobileUI = isCompactLandscape();
        ensureSoft(this);
        this.stars = { ...((this.registry.get('stars') as StarMap | undefined) ?? {}) };
        const cleared = new Set<number>(Object.keys(this.stars).map(Number));
        const zoneId = (this.registry.get('zoneId') as number | undefined) ?? 1;
        const zone = ZONES.find((item) => item.id === zoneId) ?? ZONES[0];
        const levels = levelsIn(zone.id);
        addBackground(this, BG_SELECT);

        // «ГЛАВА 1» in gold and the zone's name in white, centred together.
        const title = this.add.text(0, 48, zone.label, {
            fontFamily: DISPLAY,
            fontSize: this.mobileUI ? '46px' : '38px',
            color: GOLD_HEX,
        }).setOrigin(0, 0.5).setDepth(6);
        title.setResolution(2);
        title.setLetterSpacing(4);

        const zoneName = this.add.text(0, 50, zone.name.toUpperCase(), {
            fontFamily: DISPLAY,
            fontSize: this.mobileUI ? '28px' : '24px',
            color: WHITE_HEX,
        }).setOrigin(0, 0.5).setDepth(6);
        zoneName.setResolution(2);
        zoneName.setLetterSpacing(3);
        const titleGap = 20;
        const titleLeft = W / 2 - (title.width + titleGap + zoneName.width) / 2;
        title.setX(titleLeft);
        zoneName.setX(titleLeft + title.width + titleGap);

        createButton(this, 118, 48, 160, this.mobileUI ? 56 : 40, '← зоны', () => this.leave(zone.id), {
            fontSize: this.mobileUI ? 24 : 20, depth: 6, sound: null,
        });

        const passedCount = levels.filter((level) => cleared.has(level.id)).length;
        const starCount = levels.reduce((sum, level) => sum + (this.stars[level.id] ?? 0), 0);
        const passed = this.add.text(W - (this.mobileUI ? 190 : 150), 48, `${passedCount} / ${levels.length}   ★ ${starCount} / ${levels.length * 3}`, {
            fontFamily: FONT,
            fontSize: this.mobileUI ? '22px' : '19px',
            color: MUTED_HEX,
            fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(6);
        passed.setResolution(2);

        const cellH = this.mobileUI ? MOBILE_CELL_H : CELL_H;
        const gapY = this.mobileUI ? MOBILE_GAP_Y : GAP_Y;
        const totalW = GRID_COLS * CELL_W + (GRID_COLS - 1) * GAP_X;
        const totalH = GRID_ROWS * cellH + (GRID_ROWS - 1) * gapY;
        const left0 = (W - totalW) / 2;
        const bottomReserve = this.mobileUI ? 150 : 130;
        const top0 = 96 + (H - bottomReserve - totalH) / 2;

        levels.forEach((level, index) => {
            const col = index % GRID_COLS;
            const row = Math.floor(index / GRID_COLS);
            const x = left0 + col * (CELL_W + GAP_X) + CELL_W / 2;
            const y = top0 + row * (cellH + gapY) + cellH / 2;
            this.cards.push(this.card(level, levels, index, x, y, cleared.has(level.id)));
        });

        this.footer = this.add.text(W / 2, H - 24, zone.blurb, {
            fontFamily: FONT,
            fontSize: this.mobileUI ? '21px' : '16px',
            color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.75).setDepth(4);
        // The line is the same text laid out letter by letter where the whole line would stand.
        this.footer.setVisible(false);
        this.blurbLetters = [];
        const left = this.footer.x - this.footer.width / 2;
        const footerFontSize = this.mobileUI ? '21px' : '16px';
        const measure = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: footerFontSize }).setVisible(false);
        [...zone.blurb].forEach((ch, i) => {
            measure.setText(zone.blurb.slice(0, i));
            const text = this.add.text(left + measure.width, H - 24, ch, { fontFamily: FONT, fontSize: footerFontSize, color: MUTED_HEX })
                .setOrigin(0, 0.5).setAlpha(0).setDepth(4);
            this.blurbLetters.push({ text, at: BLURB_DELAY_MS + i * BLURB_STAGGER_MS });
        });
        measure.destroy();

        onKey(this, 'ESC', () => this.leave(zone.id));

        EventBus.emit('current-scene-ready', this);
    }

    private card(level: LevelDef, levels: LevelDef[], index: number, x: number, y: number, done: boolean): Card {
        const open = levelOpen(levels[0].zone, index, this.stars);
        const dim = open ? 1 : 0.6;
        const cellH = this.mobileUI ? MOBILE_CELL_H : CELL_H;
        const starRadius = this.mobileUI ? 9 : STAR_R;
        const starGap = this.mobileUI ? 25 : STAR_GAP;
        const rewardHalfHeight = this.mobileUI ? 14 : 12;
        const numberNameGap = this.mobileUI ? 2 : 5;
        const nameRewardGap = this.mobileUI ? 8 : 6;
        const upwardShift = this.mobileUI ? 4 : 2;
        const shadow = this.add.image(x, y + cellH / 2 + 6, ensureSoft(this)).setTint(0x000000).setScale(3.6, 0.5).setAlpha(0).setDepth(1.5);
        const node = this.add.container(x, y).setDepth(2);
        node.add(addFrame(this, 'card', 0, 0, CELL_W, cellH).setAlpha(dim));
        const number = this.add.text(0, 0, String(level.no).padStart(2, '0'), {
            fontFamily: DISPLAY,
            fontSize: this.mobileUI ? '44px' : '34px',
            color: done ? GOLD_HEX : open ? WHITE_HEX : MUTED_HEX,
        }).setOrigin(0.5).setAlpha(dim);
        number.setResolution(2);
        const name = this.add.text(0, 0, level.name, {
            fontFamily: FONT,
            fontSize: this.mobileUI ? '22px' : '17px',
            color: open ? WHITE_HEX : MUTED_HEX,
            align: 'center',
            wordWrap: { width: CELL_W - 20 },
        }).setOrigin(0.5).setAlpha(dim);
        name.setResolution(2);
        const contentHeight = number.height + name.height + rewardHalfHeight * 2 + numberNameGap + nameRewardGap;
        const contentTop = -contentHeight / 2 - upwardShift;
        number.setY(contentTop + number.height / 2);
        name.setY(contentTop + number.height + numberNameGap + name.height / 2);
        const starsY = contentTop + number.height + numberNameGap + name.height + nameRewardGap + rewardHalfHeight;
        node.add([number, name]);

        // Locked: a padlock where the stars will be, and the stars a gate wants beside it.
        const lock = levelLock(level.zone, index, this.stars);
        const gate = lock && lock.gate > 0 && !lock.waitFor ? lock.gate : gateStars(level.zone, index);
        if (!open && this.textures.get(ATLAS).has('zone-lock')) {
            const padlock = this.add.image(gate > 0 ? -26 : 0, starsY, ATLAS, 'zone-lock');
            padlock.setScale((this.mobileUI ? 28 : 24) / padlock.frame.realHeight);
            node.add(padlock);
        }
        if (!open && gate > 0) {
            node.add(this.add.text(12, starsY, `★ ${gate}`, {
                fontFamily: FONT, fontSize: this.mobileUI ? '21px' : '18px', color: GOLD_HEX, fontStyle: 'bold',
            }).setOrigin(0.5));
        }

        const earned = this.stars[level.id] ?? 0;
        const stars: Phaser.GameObjects.Graphics[] = [];
        if (earned > 0) {
            for (let i = 0; i < 3; i++) {
                const g = this.add.graphics().setPosition((i - 1) * starGap, starsY);
                drawStar(g, 0, 0, starRadius, i < earned);
                stars.push(g);
            }
        }
        // The painted card is the frame; a gold outline fades in round the one under the cursor.
        const outline = this.add.graphics().setAlpha(0);
        outline.lineStyle(3, GOLD, 1).strokeRoundedRect(-CELL_W / 2 + 2, -cellH / 2 + 2, CELL_W - 4, cellH - 4, 8);
        const glint = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
        node.add([...stars, outline, glint]);

        const card: Card = {
            open, node, shadow, outline, glint, stars, x, y, index,
            over: false, down: false, hover: 0, press: 0, tilt: 0, pointerX: 0, glintAt: -1e9,
        };
        const hit = this.add.zone(x, y, CELL_W, cellH).setInteractive({ useHandCursor: true }).setDepth(5);
        hit.on('pointerover', () => {
            if (!open) return;
            card.over = true;
            card.glintAt = this.clock;
        });
        hit.on('pointerout', () => {
            card.over = false;
            card.down = false;
        });
        hit.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            card.pointerX = (this.cameras.main.getWorldPoint(pointer.x, pointer.y).x - x) / (CELL_W / 2);
        });
        hit.on('pointerdown', () => (card.down = open));
        hit.on('pointerup', () => {
            card.down = false;
            if (open) {
                this.play(level.id, x, y);
                return;
            }
            play('ui-back');
            const why = levelLock(level.zone, index, this.stars);
            if (!why) return;
            for (const letter of this.blurbLetters) letter.text.setVisible(false);
            this.footer.setVisible(true).setText(why.gate > 0
                ? `Нужно ★ ${why.gate} в этой главе, сейчас ★ ${why.have}`
                : `Сначала пройдите «${why.waitFor?.name ?? ''}»`).setAlpha(1).setColor(GOLD_HEX);
        });

        // Editing levels is for the authors and the crown (admin.ts).
        if (canEdit()) {
            const edit = this.add.text(x + CELL_W / 2 - 14, y - cellH / 2 + 14, 'править', {
                fontFamily: FONT,
                fontSize: this.mobileUI ? '16px' : '14px',
                color: GOLD_HEX,
            }).setOrigin(1, 0).setDepth(7);
            edit.setResolution(2);
            const editHit = this.add.zone(
                x + CELL_W / 2 - (this.mobileUI ? 48 : 40),
                y - cellH / 2 + (this.mobileUI ? 27 : 22),
                this.mobileUI ? 86 : 70,
                this.mobileUI ? 32 : 24,
            )
                .setInteractive({ useHandCursor: true })
                .setDepth(8);
            editHit.on('pointerover', () => edit.setColor(WHITE_HEX));
            editHit.on('pointerout', () => edit.setColor(GOLD_HEX));
            editHit.on('pointerup', () => this.edit(level));
        }
        return card;
    }

    update(_time: number, delta: number) {
        this.clock += delta;
        const t = this.clock;
        const s = t / 1000;
        const cellH = this.mobileUI ? MOBILE_CELL_H : CELL_H;
        for (const letter of this.blurbLetters) {
            const k = clamp01((t - letter.at) / BLURB_RISE_MS);
            letter.text.setAlpha(0.75 * k).setY(H - 24 + 8 * (1 - outCubic(k)));
        }
        for (const card of this.cards) {
            // The wave in: each card rises into place, fading in and settling with a little spring.
            const k = (t - CASCADE_DELAY_MS - card.index * CASCADE_STAGGER_MS) / CASCADE_MS;
            const enter = outCubic(k);
            card.hover = approach(card.hover, card.over ? 1 : 0, delta, 220);
            card.press = approach(card.press, card.down ? 1 : 0, delta, 90);
            card.tilt = approach(card.tilt, card.over ? card.pointerX : 0, delta, 260);
            const h = card.hover;
            card.node.setAlpha(clamp01(k * 1.6));
            card.node.setY(card.y + 22 * (1 - enter) - LIFT * h + 2 * card.press);
            card.node.setScale((0.92 + 0.08 * outBack(k)) * (1 + GROW * h - 0.05 * card.press));
            card.node.setRotation(0.025 * card.tilt * h);
            card.outline.setAlpha(h);
            card.shadow.setAlpha(clamp01(k) * (0.1 + 0.4 * h)).setScale(3.6 + 0.5 * h, 0.5 + 0.12 * h)
                .setY(card.y + cellH / 2 + 6 + 4 * h);
            // One glint runs across a card when the pointer comes onto it.
            card.glint.clear();
            const g = (t - card.glintAt) / GLINT_MS;
            if (g >= 0 && g <= 1) {
                const cx = -62 + 124 * inOutSine(g);
                for (const [half, alpha] of [[14, 0.09], [6, 0.17]] as const) {
                    card.glint.fillStyle(0xfff6d8, alpha * Math.sin(g * Math.PI));
                    card.glint.fillPoints([
                        new Phaser.Math.Vector2(cx - half + 16, -cellH / 2 + 2),
                        new Phaser.Math.Vector2(cx + half + 16, -cellH / 2 + 2),
                        new Phaser.Math.Vector2(cx + half - 16, cellH / 2 - 2),
                        new Phaser.Math.Vector2(cx - half - 16, cellH / 2 - 2),
                    ], true);
                }
            }
            // Earned stars twinkle in a slow wave, and grow a little on the card under the cursor.
            card.stars.forEach((star, n) => star.setScale(1 + 0.08 * Math.max(0, Math.sin(s * 2.4 - n * 0.7 - card.index * 0.5)) ** 4 + 0.12 * h));
        }
    }

    private edit(level: LevelDef) {
        if (this.leaving) return;
        this.leaving = true;
        const draft = draftFromLevel(level);
        saveCurrent(draft);
        this.registry.set('workshopDraft', draft);
        play('ui-click');
        this.scene.start('Editor');
    }

    private play(id: number, x: number, y: number) {
        if (this.leaving) return;
        this.leaving = true;
        play('ui-select');
        this.registry.set('editorTest', false);
        this.registry.set('levelId', id);
        diveInto(this, x, y, () => this.scene.start('Game'), 420, 1.4);
    }

    private leave(zoneId: number) {
        if (this.leaving) return;
        this.leaving = true;
        play('ui-back');
        // Back on the map the view comes out of this chapter's badge.
        markMapReturn(this, zoneId);
        diveInto(this, W / 2, H / 2, () => this.scene.start('ZoneSelect'), 300, -0.06);
    }
}
