import * as Phaser from 'phaser';
<<<<<<< HEAD
import { drawCrescent, drawStars, SKY } from '../art';
import { EventBus } from '../EventBus';
import { LevelDef, levelsIn, ZONES } from '../levels';
import { draftFromLevel, saveCurrent } from '../workshop';
import { tone } from '../sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, MUTED_HEX, W, WHITE, WHITE_HEX } from '../theme';
import { createButton, onKey } from '../widgets';
=======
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
import { markMapReturn } from './ZoneSelect';
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

const GRID_COLS = 5;
const GRID_ROWS = 4;
const CELL_W = 210;
const CELL_H = 108;
const GAP_X = 18;
const GAP_Y = 16;
<<<<<<< HEAD

export class LevelSelect extends Phaser.Scene {
    private bg!: Phaser.GameObjects.Graphics;
    private borders!: Phaser.GameObjects.Graphics;
    private elapsed = 0;
    private leaving = false;
    private hoverId = 0;
    private cleared = new Set<number>();
=======
/** Inside a level card, from its centre: the number, the name, and the stars clear of the painted frame's bottom edge. */
const CARD_NUMBER_Y = 30 - CELL_H / 2;
const CARD_NAME_Y = 62 - CELL_H / 2;
const CARD_STARS_Y = 84 - CELL_H / 2;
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
    /** The chapter's line, one letter at a time rising into place. */
    private blurbLetters: Array<{ text: Phaser.GameObjects.Text; at: number }> = [];
    private clock = 0;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

    constructor() {
        super('LevelSelect');
    }

    create() {
<<<<<<< HEAD
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(240, 0, 0, 0);
        this.leaving = false;
        this.hoverId = 0;
        this.cleared = new Set<number>((this.registry.get('cleared') as number[] | undefined) ?? []);
        const zoneId = (this.registry.get('zoneId') as number | undefined) ?? 1;
        const zone = ZONES.find((item) => item.id === zoneId) ?? ZONES[0];
        const levels = levelsIn(zone.id);
        this.bg = this.add.graphics().setDepth(0);
        this.borders = this.add.graphics().setDepth(3);

        const title = this.add.text(W / 2 - 70, 48, `ЗОНА ${zone.id}`, {
            fontFamily: DISPLAY,
            fontSize: '36px',
            color: GOLD_HEX,
        }).setOrigin(0.5, 0.5).setDepth(6);
        title.setResolution(2);
        title.setLetterSpacing(4);

        const zoneName = this.add.text(W / 2 + 78, 50, zone.name.toUpperCase(), {
=======
        playMusic('menu');
        this.cameras.main.setBackgroundColor('#000000');
        // The view settles into place out of the dark, from a hair larger, as if just flown into.
        settleFrom(this, 1.08, W / 2, H / 2);
        this.leaving = false;
        this.cards = [];
        this.clock = 0;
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
            fontSize: '36px',
            color: GOLD_HEX,
        }).setOrigin(0, 0.5).setDepth(6);
        title.setResolution(2);
        title.setLetterSpacing(4);

        const zoneName = this.add.text(0, 50, zone.name.toUpperCase(), {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            fontFamily: DISPLAY,
            fontSize: '22px',
            color: WHITE_HEX,
        }).setOrigin(0, 0.5).setDepth(6);
        zoneName.setResolution(2);
        zoneName.setLetterSpacing(3);
<<<<<<< HEAD

        createButton(this, 118, 48, 160, 40, '← зоны', () => this.leave('ZoneSelect'), { fontSize: 18, depth: 6 });

        const passedCount = levels.filter((level) => this.cleared.has(level.id)).length;
        const passed = this.add.text(W - 150, 48, `${passedCount} / ${levels.length}`, {
=======
        const titleGap = 20;
        const titleLeft = W / 2 - (title.width + titleGap + zoneName.width) / 2;
        title.setX(titleLeft);
        zoneName.setX(titleLeft + title.width + titleGap);

        createButton(this, 118, 48, 160, 40, '← зоны', () => this.leave(zone.id), { fontSize: 18, depth: 6, sound: null });

        const passedCount = levels.filter((level) => cleared.has(level.id)).length;
        const starCount = levels.reduce((sum, level) => sum + (this.stars[level.id] ?? 0), 0);
        const passed = this.add.text(W - 150, 48, `${passedCount} / ${levels.length}   ★ ${starCount} / ${levels.length * 3}`, {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            fontFamily: FONT,
            fontSize: '18px',
            color: MUTED_HEX,
            fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(6);
        passed.setResolution(2);

        const totalW = GRID_COLS * CELL_W + (GRID_COLS - 1) * GAP_X;
        const totalH = GRID_ROWS * CELL_H + (GRID_ROWS - 1) * GAP_Y;
        const left0 = (W - totalW) / 2;
        const top0 = 96 + (H - 130 - totalH) / 2;

        levels.forEach((level, index) => {
            const col = index % GRID_COLS;
            const row = Math.floor(index / GRID_COLS);
<<<<<<< HEAD
            const left = left0 + col * (CELL_W + GAP_X);
            const top = top0 + row * (CELL_H + GAP_Y);
            const cx = left + CELL_W / 2;

            const number = this.add.text(cx, top + 36, String(level.no).padStart(2, '0'), {
                fontFamily: DISPLAY,
                fontSize: '32px',
                color: this.cleared.has(level.id) ? GOLD_HEX : WHITE_HEX,
            }).setOrigin(0.5).setDepth(4);
            number.setResolution(2);

            const name = this.add.text(cx, top + 74, level.name, {
                fontFamily: FONT,
                fontSize: '15px',
                color: WHITE_HEX,
                align: 'center',
                wordWrap: { width: CELL_W - 28 },
            }).setOrigin(0.5).setDepth(4);
            name.setResolution(2);

            const hit = this.add.zone(cx, top + CELL_H / 2, CELL_W, CELL_H)
                .setInteractive({ useHandCursor: true })
                .setDepth(5);
            hit.on('pointerover', () => {
                this.hoverId = level.id;
                this.paintBorders(left0, top0, levels);
            });
            hit.on('pointerout', () => {
                if (this.hoverId === level.id) this.hoverId = 0;
                this.paintBorders(left0, top0, levels);
            });
            hit.on('pointerup', () => this.play(level.id));

            const edit = this.add.text(left + CELL_W - 14, top + 14, 'править', {
=======
            const x = left0 + col * (CELL_W + GAP_X) + CELL_W / 2;
            const y = top0 + row * (CELL_H + GAP_Y) + CELL_H / 2;
            this.cards.push(this.card(level, levels, index, x, y, cleared.has(level.id)));
        });

        this.footer = this.add.text(W / 2, H - 24, zone.blurb, {
            fontFamily: FONT,
            fontSize: '15px',
            color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.75).setDepth(4);
        // The line is the same text laid out letter by letter where the whole line would stand.
        this.footer.setVisible(false);
        this.blurbLetters = [];
        const left = this.footer.x - this.footer.width / 2;
        const measure = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '15px' }).setVisible(false);
        [...zone.blurb].forEach((ch, i) => {
            measure.setText(zone.blurb.slice(0, i));
            const text = this.add.text(left + measure.width, H - 24, ch, { fontFamily: FONT, fontSize: '15px', color: MUTED_HEX })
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
        const shadow = this.add.image(x, y + CELL_H / 2 + 6, ensureSoft(this)).setTint(0x000000).setScale(3.6, 0.5).setAlpha(0).setDepth(1.5);
        const node = this.add.container(x, y).setDepth(2);
        node.add(addFrame(this, 'card', 0, 0, CELL_W, CELL_H).setAlpha(dim));
        const number = this.add.text(0, CARD_NUMBER_Y, String(level.no).padStart(2, '0'), {
            fontFamily: DISPLAY,
            fontSize: '32px',
            color: done ? GOLD_HEX : open ? WHITE_HEX : MUTED_HEX,
        }).setOrigin(0.5).setAlpha(dim);
        number.setResolution(2);
        const name = this.add.text(0, CARD_NAME_Y, level.name, {
            fontFamily: FONT,
            fontSize: '15px',
            color: open ? WHITE_HEX : MUTED_HEX,
            align: 'center',
            wordWrap: { width: CELL_W - 28 },
        }).setOrigin(0.5).setAlpha(dim);
        name.setResolution(2);
        node.add([number, name]);

        // Locked: a padlock where the stars will be, and the stars a gate wants beside it.
        const lock = levelLock(level.zone, index, this.stars);
        const gate = lock && lock.gate > 0 && !lock.waitFor ? lock.gate : gateStars(level.zone, index);
        if (!open && this.textures.get(ATLAS).has('zone-lock')) {
            const padlock = this.add.image(gate > 0 ? -26 : 0, CARD_STARS_Y, ATLAS, 'zone-lock');
            padlock.setScale(24 / padlock.frame.realHeight);
            node.add(padlock);
        }
        if (!open && gate > 0) {
            node.add(this.add.text(12, CARD_STARS_Y, `★ ${gate}`, { fontFamily: FONT, fontSize: '17px', color: GOLD_HEX, fontStyle: 'bold' }).setOrigin(0.5));
        }

        const earned = this.stars[level.id] ?? 0;
        const stars: Phaser.GameObjects.Graphics[] = [];
        if (earned > 0) {
            for (let i = 0; i < 3; i++) {
                const g = this.add.graphics().setPosition((i - 1) * STAR_GAP, CARD_STARS_Y);
                drawStar(g, 0, 0, STAR_R, i < earned);
                stars.push(g);
            }
        }
        // The painted card is the frame; a gold outline fades in round the one under the cursor.
        const outline = this.add.graphics().setAlpha(0);
        outline.lineStyle(3, GOLD, 1).strokeRoundedRect(-CELL_W / 2 + 2, -CELL_H / 2 + 2, CELL_W - 4, CELL_H - 4, 8);
        const glint = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
        node.add([...stars, outline, glint]);

        const card: Card = {
            open, node, shadow, outline, glint, stars, x, y, index,
            over: false, down: false, hover: 0, press: 0, tilt: 0, pointerX: 0, glintAt: -1e9,
        };
        const hit = this.add.zone(x, y, CELL_W, CELL_H).setInteractive({ useHandCursor: true }).setDepth(5);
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
            const edit = this.add.text(x + CELL_W / 2 - 14, y - CELL_H / 2 + 14, 'править', {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
                fontFamily: FONT,
                fontSize: '12px',
                color: GOLD_HEX,
            }).setOrigin(1, 0).setDepth(7);
            edit.setResolution(2);
<<<<<<< HEAD
            const editHit = this.add.zone(left + CELL_W - 40, top + 22, 70, 24)
=======
            const editHit = this.add.zone(x + CELL_W / 2 - 40, y - CELL_H / 2 + 22, 70, 24)
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
                .setInteractive({ useHandCursor: true })
                .setDepth(8);
            editHit.on('pointerover', () => edit.setColor(WHITE_HEX));
            editHit.on('pointerout', () => edit.setColor(GOLD_HEX));
            editHit.on('pointerup', () => this.edit(level));
<<<<<<< HEAD
        });

        this.paintBorders(left0, top0, levels);

        this.add.text(W / 2, H - 24, zone.blurb, {
            fontFamily: FONT,
            fontSize: '15px',
            color: MUTED_HEX,
        }).setOrigin(0.5).setAlpha(0.75).setDepth(4);

        onKey(this, 'ESC', () => this.leave('ZoneSelect'));

        EventBus.emit('current-scene-ready', this);
    }

    private paintBorders(left0: number, top0: number, levels: LevelDef[]) {
        const g = this.borders;
        g.clear();
        levels.forEach((level, index) => {
            const col = index % GRID_COLS;
            const row = Math.floor(index / GRID_COLS);
            const left = left0 + col * (CELL_W + GAP_X);
            const top = top0 + row * (CELL_H + GAP_Y);
            const hot = this.hoverId === level.id || this.cleared.has(level.id);
            g.lineStyle(2, hot ? GOLD : WHITE, this.cleared.has(level.id) && this.hoverId !== level.id ? 0.9 : 1);
            g.strokeRoundedRect(left, top, CELL_W, CELL_H, 6);
        });
=======
        }
        return card;
    }

    update(_time: number, delta: number) {
        this.clock += delta;
        const t = this.clock;
        const s = t / 1000;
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
            card.shadow.setAlpha(clamp01(k) * (0.1 + 0.4 * h)).setScale(3.6 + 0.5 * h, 0.5 + 0.12 * h).setY(card.y + CELL_H / 2 + 6 + 4 * h);
            // One glint runs across a card when the pointer comes onto it.
            card.glint.clear();
            const g = (t - card.glintAt) / GLINT_MS;
            if (g >= 0 && g <= 1) {
                const cx = -62 + 124 * inOutSine(g);
                for (const [half, alpha] of [[14, 0.09], [6, 0.17]] as const) {
                    card.glint.fillStyle(0xfff6d8, alpha * Math.sin(g * Math.PI));
                    card.glint.fillPoints([
                        new Phaser.Math.Vector2(cx - half + 16, -CELL_H / 2 + 2),
                        new Phaser.Math.Vector2(cx + half + 16, -CELL_H / 2 + 2),
                        new Phaser.Math.Vector2(cx + half - 16, CELL_H / 2 - 2),
                        new Phaser.Math.Vector2(cx - half - 16, CELL_H / 2 - 2),
                    ], true);
                }
            }
            // Earned stars twinkle in a slow wave, and grow a little on the card under the cursor.
            card.stars.forEach((star, n) => star.setScale(1 + 0.08 * Math.max(0, Math.sin(s * 2.4 - n * 0.7 - card.index * 0.5)) ** 4 + 0.12 * h));
        }
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    }

    private edit(level: LevelDef) {
        if (this.leaving) return;
        this.leaving = true;
        const draft = draftFromLevel(level);
        saveCurrent(draft);
        this.registry.set('workshopDraft', draft);
<<<<<<< HEAD
        tone(480, 0.05);
        this.scene.start('Editor');
    }

    private play(id: number) {
        if (this.leaving) return;
        this.leaving = true;
        tone(560, 0.06);
        this.registry.set('editorTest', false);
        this.registry.set('levelId', id);
        this.cameras.main.fadeOut(160, 0, 0, 0);
        this.time.delayedCall(160, () => this.scene.start('Game'));
    }

    private leave(scene: string) {
        if (this.leaving) return;
        this.leaving = true;
        tone(420, 0.06);
        this.scene.start(scene);
    }

    update(_time: number, delta: number) {
        this.elapsed += delta;
        this.bg.clear();
        drawStars(this.bg, SKY, this.elapsed / 1000);
        drawCrescent(this.bg, 1230, 36, 16);
=======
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
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    }
}
