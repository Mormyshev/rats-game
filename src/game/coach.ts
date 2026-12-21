import * as Phaser from 'phaser';
import { addFrame, ATLAS } from './assets';
import { itemDir, type Tool, type World } from './logic';
import { TUTORIAL_ZONE, tutorialSolution } from './tutorial';
import { clamp01, outBack, outCubic } from './motion';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, ORIGIN_X, ORIGIN_Y, TILE, W, WHITE_HEX } from './theme';

/**
 * The lessons of «Первые шаги» taught with the screen: the screen dims, a lit window shows one thing
 * at a time and a little card says what it is and what to do. The first lesson walks through the
 * whole screen — the burrow, the home burrow, the pit, the pieces, the buttons; every later one
 * shows its new piece, where it goes, and «Пуск». Steps that only tell wait for a tap; steps that
 * ask for something (pick a piece, place it, turn it, press «Пуск») wait until it is done.
 * A lesson is taught until it is passed once.
 */

export interface Rect { x: number; y: number; w: number; h: number }

/** What the coach needs to know about the level screen. */
export interface CoachProbe {
    world(): World;
    slot(index: number): Rect | null;
    /** The tool slot of a piece, and the piece picked now. */
    slotOf(tool: Tool): Rect | null;
    tool(): Tool;
    button(id: 'start' | 'reset' | 'hint'): Rect;
    finished(): boolean;
}

interface Step {
    text: string;
    /** What to light; null: no window, the card stands at the top. */
    target: (p: CoachProbe) => Rect | null;
    /** Until this is true the step waits; without it a tap moves on. */
    done?: (p: CoachProbe) => boolean;
    /** Dim the screen round the window (off while the rats run, so the run can be watched). */
    dim?: boolean;
    /** Pictures shown in the card beside the text: each a mouse's and a finger's frame, picked by the device. */
    pictures?: Array<[string, string]>;
}

const cells = (c: number, r: number, w = 1, h = 1): Rect => ({ x: ORIGIN_X + c * TILE, y: ORIGIN_Y + r * TILE, w: w * TILE, h: h * TILE });
/** The top bar's rat counter and the deadly fall height (Game.ts lays them out there). */
const TOP_COUNTER: Rect = { x: 966, y: 12, w: 104, h: 40 };
const TOP_FALL: Rect = { x: 898, y: 10, w: 64, h: 44 };
const pad = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });

/** The first lesson, «Ящик-мостик»: a pit between the burrow and the home burrow, one box. */
export const FIRST_LESSON: Step[] = [
    { text: 'Это нора. Отсюда выбегут крысы.', target: () => pad(cells(1, 6), 6), dim: true },
    { text: 'А это их дом. Нужно, чтобы сюда добежали все крысы.', target: () => pad(cells(19, 6, 2), 6), dim: true },
    { text: 'Здесь видно, сколько крыс уже дома и сколько нужно спасти. Потерять нельзя ни одной.', target: () => TOP_COUNTER, dim: true },
    { text: 'А это высота, с которой падать опасно: с четырёх клеток и выше крыса разобьётся. На каждом уровне она своя.', target: () => TOP_FALL, dim: true },
    { text: 'Крысы бегут сами: прямо, пока не упрутся в стену. А здесь яма — без помощи они упадут.', target: () => pad(cells(9, 6, 1, 5), 4), dim: true },
    { text: 'Внизу — детали. Сейчас выбран ящик, он подсвечен. Цифра — сколько ящиков осталось.', target: (p) => p.slot(0), dim: true },
    {
        text: 'Нажми на яму, чтобы поставить туда ящик.',
        target: () => pad(cells(9, 7), 4),
        done: (p) => p.world().items[7]?.[9]?.kind === 'block',
        dim: true,
    },
    {
        text: 'Левая кнопка мыши ставит деталь, а по стоящей — разворачивает её. Правая кнопка убирает. На телефоне: тап — поставить, долгое нажатие — убрать.',
        target: () => pad(cells(9, 7), 4),
        dim: true,
        pictures: [['mouse-lmb', 'hand-tap'], ['mouse-rmb', 'hand-hold']],
    },
    { text: 'Ошибся — «Заново» уберёт все поставленные детали.', target: (p) => p.button('reset'), dim: true },
    { text: 'Застрял — «Подсказка» покажет, куда что ставить. Подсказки открывает шапка «Кепка» из лавки.', target: (p) => p.button('hint'), dim: true },
    { text: 'Всё готово. Нажми «Пуск»!', target: (p) => p.button('start'), done: (p) => p.world().running, dim: true },
    { text: 'Смотри: крысы бегут по ящику, как по мосту.', target: () => null, done: (p) => p.finished() },
];

const DIM = 0.7;
const CARD_W = 420;
const DEPTH = 40;

export class Coach {
    private shade: Phaser.GameObjects.Graphics;
    private card: Phaser.GameObjects.Container;
    private cardFrame: Phaser.GameObjects.NineSlice;
    private text: Phaser.GameObjects.Text;
    private more: Phaser.GameObjects.Text;
    private pictures: Phaser.GameObjects.Image[] = [];
    private scene: Phaser.Scene;
    private catcher: Phaser.GameObjects.Zone;
    private index = -1;
    private since = 0;
    private clock = 0;
    /** The lit window now, easing from the last one to the new. */
    private hole: Rect = { x: W / 2, y: H / 2, w: 0, h: 0 };
    private from: Rect = { x: W / 2, y: H / 2, w: 0, h: 0 };
    private fade = 0;

    constructor(scene: Phaser.Scene, private probe: CoachProbe, private steps: Step[] = FIRST_LESSON) {
        this.scene = scene;
        this.shade = scene.add.graphics().setDepth(DEPTH);
        this.cardFrame = addFrame(scene, 'card', 0, 0, CARD_W, 110);
        this.text = scene.add.text(0, -10, '', {
            fontFamily: FONT, fontSize: '19px', color: WHITE_HEX, align: 'center', wordWrap: { width: CARD_W - 48 },
        }).setOrigin(0.5).setResolution(2);
        this.more = scene.add.text(CARD_W / 2 - 22, 38, 'дальше ›', { fontFamily: DISPLAY, fontSize: '16px', color: GOLD_HEX })
            .setOrigin(1, 0.5).setResolution(2);
        this.card = scene.add.container(0, 0, [this.cardFrame, this.text, this.more]).setDepth(DEPTH + 1).setAlpha(0);
        // While a step only tells, the whole screen is one tap «дальше»; the game underneath waits.
        this.catcher = scene.add.zone(W / 2, H / 2, W, H).setInteractive().setDepth(DEPTH + 2);
        this.catcher.on('pointerup', () => {
            if (this.holds() && this.clock - this.since > 350) this.go(this.index + 1);
        });
        this.go(0);
    }

    /** True while the coach takes taps (a step that only tells): the board must not react. */
    holds(): boolean {
        const step = this.steps[this.index];
        return !!step && !step.done;
    }

    /** False once the lesson is over. */
    active(): boolean {
        return this.index < this.steps.length;
    }

    private go(index: number) {
        this.index = index;
        this.since = this.clock;
        this.from = { ...this.hole };
        const step = this.steps[index];
        if (!step) {
            this.catcher.disableInteractive();
            return;
        }
        this.text.setText(step.text);
        this.more.setVisible(!step.done);
        // The mouse's buttons (or a finger) drawn beside the words, when those pictures exist.
        for (const picture of this.pictures) picture.destroy();
        this.pictures = [];
        // A phone gets the finger, a computer the mouse.
        const touch = this.scene.sys.game.device.input.touch && !this.scene.sys.game.device.os.desktop;
        const frames = (step.pictures ?? []).map(([mouse, hand]) => (touch ? hand : mouse)).filter((frame) => this.scene.textures.get(ATLAS).has(frame));
        const side = frames.length > 0 ? 74 : 0;
        frames.forEach((frame) => {
            const picture = this.scene.add.image(-CARD_W / 2 + 52, 0, ATLAS, frame);
            picture.setScale(56 / Math.max(picture.frame.realWidth, picture.frame.realHeight));
            picture.setData('base', picture.scaleX);
            this.pictures.push(picture);
        });
        this.card.add(this.pictures);
        this.text.setWordWrapWidth(CARD_W - 48 - side).setX(side / 2);
        if (step.done) this.catcher.disableInteractive();
        else this.catcher.setInteractive();
        const lines = Math.max(1, this.text.height / 24);
        // The frame is drawn at the art's scale: its size is set in its own pixels.
        const scale = this.cardFrame.scaleX || 1;
        const height = Math.max(100, 58 + lines * 24, this.pictures.length * 66 + 30);
        this.cardFrame.setSize(CARD_W / scale, height / scale);
        this.text.setY(step.done ? 0 : -12);
        // Two pictures stand one above the other at the card's left.
        this.pictures.forEach((picture, i) => picture.setY((i - (this.pictures.length - 1) / 2) * 64 - 6));
        this.more.setY(height / 2 - 18);
    }

    update(delta: number) {
        this.clock += delta;
        const step = this.steps[this.index];
        if (step?.done?.(this.probe)) this.go(this.index + 1);
        const live = this.steps[this.index];
        const u = (this.clock - this.since) / 1000;
        this.fade = clamp01(this.fade + (live?.dim ? 1 : -1) * (delta / 220));
        const target = live?.target(this.probe) ?? null;
        const goal = target ?? { x: W / 2, y: H / 2, w: 0, h: 0 };
        const e = outCubic(clamp01(u / 0.35));
        this.hole = {
            x: this.from.x + (goal.x - this.from.x) * e,
            y: this.from.y + (goal.y - this.from.y) * e,
            w: this.from.w + (goal.w - this.from.w) * e,
            h: this.from.h + (goal.h - this.from.h) * e,
        };
        this.draw(target, u);
        if (!live) {
            this.card.setAlpha(Math.max(0, this.card.alpha - delta / 200));
            return;
        }
        // The card pops up by its window: above it in the lower half of the screen, else below.
        const ch = this.cardFrame.displayHeight;
        let cx = W / 2;
        let cy = 120;
        if (target) {
            cx = Phaser.Math.Clamp(target.x + target.w / 2, CARD_W / 2 + 16, W - CARD_W / 2 - 16);
            const above = target.y + target.h / 2 > H / 2;
            cy = above ? target.y - ch / 2 - 34 : target.y + target.h + ch / 2 + 34;
            cy = Phaser.Math.Clamp(cy, ch / 2 + 12, H - ch / 2 - 12);
        }
        const pop = outBack(clamp01(u / 0.3));
        this.card.setPosition(cx, cy + (1 - clamp01(u / 0.3)) * 10).setScale(0.85 + 0.15 * pop).setAlpha(clamp01(u / 0.18));
        this.more.setAlpha(0.6 + 0.4 * Math.sin(u * 4));
        // The pictures press in turn: each swells a little, one after the other.
        this.pictures.forEach((picture, i) => {
            const beat = Math.max(0, Math.sin(u * 3.2 - i * Math.PI));
            picture.setScale(picture.getData('base') * (1 + 0.08 * beat)).setAlpha(0.85 + 0.15 * beat);
        });
    }

    private draw(target: Rect | null, u: number) {
        const g = this.shade;
        g.clear();
        const h = this.hole;
        if (this.fade > 0) {
            // Everything but the window goes dark.
            g.fillStyle(0x05070d, DIM * this.fade);
            g.fillRect(0, 0, W, h.y);
            g.fillRect(0, h.y + h.h, W, H - h.y - h.h);
            g.fillRect(0, h.y, h.x, h.h);
            g.fillRect(h.x + h.w, h.y, W - h.x - h.w, h.h);
        }
        if (!target || h.w <= 0) return;
        // A gold frame breathes round the window, and an arrow bobs toward it from the card's side.
        const breathe = 0.5 + 0.5 * Math.sin(u * 4.2);
        g.lineStyle(3, GOLD, 0.65 + 0.35 * breathe);
        g.strokeRoundedRect(h.x - 2 - breathe * 2, h.y - 2 - breathe * 2, h.w + 4 + breathe * 4, h.h + 4 + breathe * 4, 10);
        const above = target.y + target.h / 2 > H / 2;
        const ax = h.x + h.w / 2;
        const bob = 5 * Math.sin(u * 6);
        const ay = above ? h.y - 10 - bob : h.y + h.h + 10 + bob;
        const dir = above ? 1 : -1;
        g.fillStyle(GOLD, 0.95);
        g.fillTriangle(ax, ay, ax - 10, ay - 14 * dir, ax + 10, ay - 14 * dir);
    }
}

/** What each lesson's new piece does, as its card says it when the piece is lit. */
const NEW_PIECE: Partial<Record<Tool, string>> = {
    spring: 'Новая деталь — пружина. С неё крыса прыгает на пять клеток вперёд.',
    ladder: 'Новая деталь — лестница. По ней крыса лезет вверх, а лестницы ставятся друг на друга.',
    ramp: 'Новая деталь — горка. Она поднимает крысу на одну клетку, через уступ.',
    fan: 'Новая деталь — вентилятор. Он толкает крысу прямо вперёд, даже под низким потолком.',
    gate: 'Новая деталь — ворота. Они разворачивают крысу туда, куда смотрят.',
    hay: 'Новая деталь — сено. С высоты падать опасно, а в сено — мягко.',
    plank: 'Новая деталь — доска. Это пол прямо там, где она лежит.',
    catapult: 'Новая деталь — катапульта. Она бросает крысу на восемь клеток.',
    lantern: 'Здесь темно. Новая деталь — фонарь: он освещает дорогу вокруг.',
    umbrella: 'Новая деталь — зонтик. Крыса берёт его на бегу и плавно спускается.',
    hourglass: 'Новая деталь — песочные часы. Они задерживают крысу на секунду.',
    cheese: 'Новая деталь — сыр. Крыса учует его за четыре клетки и побежит к нему.',
};
const PIECE_NAME: Partial<Record<Tool, string>> = { block: 'ящик', spring: 'пружину', ladder: 'лестницу', ramp: 'горку', fan: 'вентилятор', gate: 'ворота', hay: 'сено', plank: 'доску', catapult: 'катапульту', lantern: 'фонарь', umbrella: 'зонтик', hourglass: 'часы', cheese: 'сыр' };

/** The coached steps of a lesson by its level id (none for a level that is not a lesson). */
export function lessonSteps(levelId: number, card: string): Step[] {
    const fix = tutorialSolution(levelId);
    if (!fix) return [];
    const index = levelId - (TUTORIAL_ZONE - 1) * 20 - 1;
    if (index === 0) return FIRST_LESSON;
    const steps: Step[] = [];
    const first = fix[0].item.kind;
    if (index === 1) {
        steps.push({ text: 'Снова ящик, но здесь он работает как стена: упёршись в него, крыса развернётся.', target: (p) => p.slotOf('block'), dim: true });
    } else if (first === 'hay') {
        // The soft landing is where falls are taught: each level's own deadly height and the arrows.
        steps.push({ text: 'Здесь высоко. Число вверху — высота, с которой падать опасно. Она на каждом уровне своя: смотри на неё перед «Пуском».', target: () => TOP_FALL, dim: true });
        steps.push({ text: 'Красные стрелки отмечают обрывы, с которых крыса разобьётся. Отсюда ей лететь шесть клеток.', target: () => pad(cells(4, 2, 2, 1), 10), dim: true });
        steps.push({ text: NEW_PIECE.hay ?? '', target: (p) => p.slotOf('hay'), dim: true });
    } else if (NEW_PIECE[first]) {
        steps.push({ text: NEW_PIECE[first] ?? '', target: (p) => p.slotOf(first), dim: true });
    }
    fix.forEach((step, n) => {
        const kind = step.item.kind;
        // Pick the piece first; a step whose piece is picked already passes by itself.
        if (n === 0 || kind !== fix[n - 1].item.kind) {
            steps.push({ text: `${n === 0 ? 'Выбери' : 'Теперь выбери'} ${PIECE_NAME[kind] ?? 'деталь'} — нажми на значок внизу.`, target: (p) => p.slotOf(kind), done: (p) => p.tool() === kind, dim: true });
        }
        steps.push({
            text: n === 0 ? 'Нажми на мерцающее место, чтобы поставить деталь.' : kind === fix[n - 1].item.kind ? 'И ещё одну — сюда.' : `Поставь ${PIECE_NAME[kind] ?? 'деталь'} сюда.`,
            target: () => pad(cells(step.c, step.r), 4),
            done: (p) => p.world().items[step.r]?.[step.c]?.kind === kind,
            dim: true,
        });
        const want = 'dir' in step.item ? step.item.dir : 1;
        if (want === -1) {
            steps.push({
                text: 'Ворота смотрят не туда. Нажми на них ещё раз — они развернутся.',
                target: () => pad(cells(step.c, step.r), 4),
                done: (p) => { const item = p.world().items[step.r]?.[step.c]; return !!item && itemDir(item) === want; },
                dim: true,
            });
        }
    });
    if (index === 1) {
        steps.push({ text: 'Чтобы убрать деталь, нажми на неё правой кнопкой мыши или подержи пальцем.', target: () => pad(cells(fix[0].c, fix[0].r), 4), dim: true, pictures: [['mouse-rmb', 'hand-hold']] });
    }
    steps.push({ text: 'Готово. Нажми «Пуск»!', target: (p) => p.button('start'), done: (p) => p.world().running, dim: true });
    steps.push({ text: card ? `${card}. Смотри!` : 'Смотри!', target: () => null, done: (p) => p.finished() });
    return steps;
}
