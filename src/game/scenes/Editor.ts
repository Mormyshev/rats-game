import * as Phaser from 'phaser';
import { drawLevelStructure, drawSaw, drawShaft, drawSlab, drawSlide, drawSlideMark, drawStars, SKY } from '../art';
import { EventBus } from '../EventBus';
<<<<<<< HEAD
import { saveCampaignLevel } from '../levels';
import { createWorld, SLIDE_CHARS, slabSlide, slideCovers, slideKind, slideTravel, TOOLS, type Tool, type World } from '../logic';
import { tone } from '../sfx';
import { COLS, DISPLAY, FONT, GOLD, GOLD_HEX, H, ROWS, TILE, W, WHITE, WHITE_HEX } from '../theme';
import { createButton, onKey, type ButtonHandle } from '../widgets';
import {
    BRUSHES,
=======
import { isAdmin } from '../admin';
import { saveCampaignLevel } from '../levels';
import { createWorld, SLIDE_CHARS, slabSlide, slideCovers, slideKind, slideTravel, TOOLS, type Tool, type World } from '../logic';
import { TRAP_MARKS } from '../traps';
import { play } from '../sfx';
import { COLS, DISPLAY, FONT, GOLD, GOLD_HEX, H, ROWS, TILE, W, WHITE, WHITE_HEX } from '../theme';
import { createButton, onKey, type ButtonHandle } from '../widgets';
import { worldPoint } from '../view-scale';
import {
    BRUSHES,
    TRAP_BRUSHES,
    type Brush,
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    cloneDraft,
    deleteFromLibrary,
    draftHas,
    draftsFromFile,
    type Draft,
    loadCurrent,
    loadLibrary,
    occupiedCells,
    paintCell,
    saveCurrent,
    saveLibrary,
    SLIDE_HELP,
    SLIDE_LABELS,
    TOOL_LABEL,
    toLevel,
    upsertLibrary,
    blankDraft,
    campaignLevelId,
} from '../workshop';

const OX = 16;
const OY = 56;
const PANEL_X = 1092;
<<<<<<< HEAD
const BRUSH_Y = 676;
const BRUSH_STRIDE = Math.floor((COLS * TILE) / BRUSHES.length);
const BRUSH_W = BRUSH_STRIDE - 6;
=======
/** Brushes in two rows under the board; two pages: the hazards, and the traps. */
const PAGES: Brush[][] = [BRUSHES, TRAP_BRUSHES];
const PAGE_NAMES = ['Подвохи', 'Ловушки'];
const BRUSH_ROWS = [654, 692];
const PER_ROW = 11;
const BRUSH_STRIDE = Math.floor((COLS * TILE) / PER_ROW);
const BRUSH_W = BRUSH_STRIDE - 6;
const BRUSH_H = 32;
const brushX = (index: number) => OX + (index % PER_ROW) * BRUSH_STRIDE;
const brushY = (index: number) => BRUSH_ROWS[Math.floor(index / PER_ROW)] ?? BRUSH_ROWS[1];
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

export class Editor extends Phaser.Scene {
    private draft!: Draft;
    private brush = 0;
    private hover: { c: number; r: number } | null = null;
    private painting: 'draw' | 'erase' | null = null;
    private libraryOpen = false;
    private leaving = false;
    private elapsed = 0;
    private bg!: Phaser.GameObjects.Graphics;
    private map!: Phaser.GameObjects.Graphics;
    private nameText!: Phaser.GameObjects.Text;
    private helpText!: Phaser.GameObjects.Text;
    private statusText!: Phaser.GameObjects.Text;
    private quotaText!: Phaser.GameObjects.Text;
    private toolTexts = new Map<Tool, Phaser.GameObjects.Text>();
    private overlay: Phaser.GameObjects.GameObject[] = [];
    private saveButton!: ButtonHandle;
    private saving = false;
    private saveTicket = 0;
    private slideDir = 0;
    private brushTexts: Phaser.GameObjects.Text[] = [];
<<<<<<< HEAD
=======
    private brushZones: Phaser.GameObjects.Zone[] = [];
    private page = 0;
    private pageButton!: ButtonHandle;
    private marks: Phaser.GameObjects.Text[] = [];
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

    constructor() {
        super('Editor');
    }

    create() {
        const remembered = this.registry.get('workshopDraft') as Draft | undefined;
        this.draft = cloneDraft(remembered ?? loadCurrent() ?? blankDraft());
        this.brush = 0;
        this.hover = null;
        this.painting = null;
        this.libraryOpen = false;
        this.leaving = false;
        this.saving = false;
        this.saveTicket = 0;
        this.slideDir = 0;
        this.brushTexts = [];
<<<<<<< HEAD
=======
        this.brushZones = [];
        this.marks = [];
        this.page = 0;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        this.elapsed = 0;
        this.overlay = [];
        this.toolTexts.clear();

        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(180, 0, 0, 0);
        this.input.mouse?.disableContextMenu();

        this.bg = this.add.graphics().setDepth(0);
        this.map = this.add.graphics().setDepth(2);
        this.drawChrome();
        this.bindBrushes();
        this.persist();

        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.libraryOpen) return;
<<<<<<< HEAD
            const cell = this.cellAt(pointer.x, pointer.y);
=======
            const cell = this.pointerCell(pointer);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            if (!cell) return;
            this.painting = pointer.rightButtonDown() ? 'erase' : 'draw';
            this.apply(cell.c, cell.r, true);
        });
        this.input.on('pointerup', () => {
            this.painting = null;
        });
        this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
<<<<<<< HEAD
            this.hover = this.cellAt(pointer.x, pointer.y);
            if (!this.painting || this.libraryOpen) return;
            const cell = this.cellAt(pointer.x, pointer.y);
=======
            this.hover = this.pointerCell(pointer);
            if (!this.painting || this.libraryOpen) return;
            const cell = this.pointerCell(pointer);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            if (cell) this.apply(cell.c, cell.r, false);
        });

        const keys = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'ZERO'] as const;
        BRUSHES.forEach((_, index) => {
            const key = keys[index];
            if (!key) return;
<<<<<<< HEAD
            onKey(this, key, () => this.pickBrush(index));
=======
            onKey(this, key, () => {
                if (this.page === 0) this.pickBrush(index);
            });
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        });
        onKey(this, 'ESC', () => {
            if (this.libraryOpen) this.closeLibrary();
            else this.exit();
        });

        EventBus.emit('current-scene-ready', this);
    }

    update(_time: number, delta: number) {
        this.elapsed += delta;
        const g = this.bg;
        g.clear();
        drawStars(g, SKY, this.elapsed / 1000);

        const map = this.map;
        map.clear();
        map.lineStyle(1, WHITE, 0.28);
        map.strokeRect(OX - 2, OY - 2, COLS * TILE + 4, ROWS * TILE + 4);
        const level = toLevel(this.draft);
        drawLevelStructure(map, level, OX, OY);
        this.drawGadgets(map, level.rows);
<<<<<<< HEAD
=======
        this.drawMarks(map, level.rows);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        if (this.hover && !this.libraryOpen) {
            map.lineStyle(2, GOLD, 0.85);
            map.strokeRect(OX + this.hover.c * TILE + 1, OY + this.hover.r * TILE + 1, TILE - 2, TILE - 2);
        }
        this.drawBrushes(map);
    }

    private drawChrome() {
        const panel = this.add.graphics().setDepth(4);
        panel.fillStyle(0x000000, 0.92);
        panel.fillRect(PANEL_X - 8, 48, W - PANEL_X + 8, H - 48);
        panel.lineStyle(1, WHITE, 0.35);
        panel.lineBetween(PANEL_X - 8, 48, PANEL_X - 8, H);

        createButton(this, 90, 28, 150, 36, '← меню', () => this.exit(), { fontSize: 16, depth: 6 });

        this.nameText = this.add.text(OX + (COLS * TILE) / 2, 28, '', {
            fontFamily: DISPLAY,
            fontSize: '22px',
            color: GOLD_HEX,
        }).setOrigin(0.5).setDepth(6);
        this.nameText.setResolution(2);
        this.add.zone(OX + (COLS * TILE) / 2, 28, 520, 36)
            .setInteractive({ useHandCursor: true })
            .setDepth(7)
            .on('pointerup', () => this.rename());

<<<<<<< HEAD
        this.helpText = this.add.text(OX, 706, '', {
            fontFamily: FONT,
            fontSize: '13px',
            color: WHITE_HEX,
        }).setOrigin(0, 0.5).setDepth(6);
        this.add.text(760, 706, 'ЛКМ ставит · ПКМ стирает · клавиши 1–0', {
            fontFamily: FONT,
            fontSize: '13px',
            color: WHITE_HEX,
        }).setOrigin(0, 0.5).setAlpha(0.7).setDepth(6);
        this.helpText.setResolution(2);

        this.statusText = this.add.text(PANEL_X, 688, '', {
=======
        this.helpText = this.add.text(764, 28, '', {
            fontFamily: FONT,
            fontSize: '12px',
            color: WHITE_HEX,
            wordWrap: { width: 312 },
        }).setOrigin(0, 0.5).setDepth(6);
        this.helpText.setResolution(2);
        this.add.text(PANEL_X, 708, 'ЛКМ ставит · ПКМ стирает', {
            fontFamily: FONT,
            fontSize: '11px',
            color: WHITE_HEX,
        }).setOrigin(0, 0.5).setAlpha(0.6).setDepth(6);

        this.statusText = this.add.text(PANEL_X, 676, '', {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            fontFamily: FONT,
            fontSize: '13px',
            color: GOLD_HEX,
            wordWrap: { width: 160 },
        }).setOrigin(0, 0).setDepth(6);
        this.statusText.setResolution(2);

        this.add.text(PANEL_X, 64, 'КРЫСЫ', {
            fontFamily: FONT,
            fontSize: '13px',
            color: WHITE_HEX,
            fontStyle: 'bold',
        }).setOrigin(0, 0.5).setDepth(6);
        this.quotaText = this.countText(1230, 64);
        this.stepper(64, () => this.bumpQuota(-1), () => this.bumpQuota(1));

        TOOLS.forEach((tool, index) => {
<<<<<<< HEAD
            const y = 108 + index * 34;
=======
            const y = 94 + index * 25;
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            this.add.text(PANEL_X, y, TOOL_LABEL[tool], {
                fontFamily: FONT,
                fontSize: '15px',
                color: WHITE_HEX,
            }).setOrigin(0, 0.5).setDepth(6);
            this.toolTexts.set(tool, this.countText(1230, y));
            this.stepper(y, () => this.bumpTool(tool, -1), () => this.bumpTool(tool, 1));
        });

<<<<<<< HEAD
        createButton(this, 1176, 330, 160, 40, 'Проба', () => this.test(), { fontSize: 18, depth: 6, fill: true, font: DISPLAY });
        this.saveButton = createButton(this, 1176, 378, 160, 36, 'Сохранить', () => this.store(), { fontSize: 15, depth: 6 });
        createButton(this, 1176, 422, 160, 36, 'Имя', () => this.rename(), { fontSize: 15, depth: 6 });
        createButton(this, 1176, 466, 160, 36, 'Подсказка', () => this.editHint(), { fontSize: 15, depth: 6 });
        createButton(this, 1176, 510, 160, 36, 'Мои уровни', () => this.openLibrary(), { fontSize: 15, depth: 6 });
        createButton(this, 1176, 554, 160, 36, 'Новый', () => this.fresh(), { fontSize: 15, depth: 6 });
        createButton(this, 1134, 602, 76, 36, 'Файл', () => this.download(), { fontSize: 14, depth: 6 });
        createButton(this, 1218, 602, 76, 36, 'Открыть', () => this.openFile(), { fontSize: 14, depth: 6 });
=======
        createButton(this, 1176, 362, 160, 38, 'Проба', () => this.test(), { fontSize: 18, depth: 6, fill: true, font: DISPLAY, sound: null });
        this.saveButton = createButton(this, 1176, 405, 160, 34, 'Сохранить', () => this.store(), { fontSize: 15, depth: 6, sound: null });
        createButton(this, 1176, 444, 160, 34, 'Имя', () => this.rename(), { fontSize: 15, depth: 6 });
        createButton(this, 1176, 483, 160, 34, 'Подсказка', () => this.editHint(), { fontSize: 15, depth: 6 });
        createButton(this, 1176, 522, 160, 34, 'Мои уровни', () => this.openLibrary(), { fontSize: 15, depth: 6 });
        createButton(this, 1176, 561, 160, 34, 'Новый', () => this.fresh(), { fontSize: 15, depth: 6 });
        createButton(this, 1134, 600, 76, 34, 'Файл', () => this.download(), { fontSize: 14, depth: 6 });
        createButton(this, 1218, 600, 76, 34, 'Открыть', () => this.openFile(), { fontSize: 14, depth: 6 });
        this.pageButton = createButton(this, 1176, 644, 160, 34, PAGE_NAMES[0], () => this.turnPage(), { fontSize: 15, depth: 6 });
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5

        this.refreshChrome();
        this.helpText.setText(BRUSHES[this.brush].help);
    }

    private countText(x: number, y: number) {
        const text = this.add.text(x, y, '0', {
            fontFamily: FONT,
            fontSize: '16px',
            color: WHITE_HEX,
            fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(6);
        text.setResolution(2);
        return text;
    }

    private stepper(y: number, down: () => void, up: () => void) {
<<<<<<< HEAD
        createButton(this, 1196, y, 28, 28, '−', down, { fontSize: 18, depth: 6 });
        createButton(this, 1260, y, 28, 28, '+', up, { fontSize: 18, depth: 6 });
    }

    private drawBrushes(g: Phaser.GameObjects.Graphics) {
        BRUSHES.forEach((_, index) => {
            const x = OX + index * BRUSH_STRIDE;
            const hot = index === this.brush;
            g.fillStyle(hot ? GOLD : 0x000000, hot ? 0.16 : 0.55);
            g.fillRoundedRect(x, BRUSH_Y - 18, BRUSH_W, 36, 4);
            g.lineStyle(1.5, hot ? GOLD : WHITE, hot ? 1 : 0.7);
            g.strokeRoundedRect(x, BRUSH_Y - 18, BRUSH_W, 36, 4);
=======
        createButton(this, 1196, y, 24, 22, '−', down, { fontSize: 16, depth: 6 });
        createButton(this, 1260, y, 24, 22, '+', up, { fontSize: 16, depth: 6 });
    }

    private brushes(): Brush[] {
        return PAGES[this.page];
    }

    private drawBrushes(g: Phaser.GameObjects.Graphics) {
        this.brushes().forEach((_, index) => {
            const x = brushX(index);
            const y = brushY(index);
            const hot = index === this.brush;
            g.fillStyle(hot ? GOLD : 0x000000, hot ? 0.16 : 0.55);
            g.fillRoundedRect(x, y - BRUSH_H / 2, BRUSH_W, BRUSH_H, 4);
            g.lineStyle(1.5, hot ? GOLD : WHITE, hot ? 1 : 0.7);
            g.strokeRoundedRect(x, y - BRUSH_H / 2, BRUSH_W, BRUSH_H, 4);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        });
    }

    private bindBrushes() {
<<<<<<< HEAD
        BRUSHES.forEach((brush, index) => {
            const x = OX + index * BRUSH_STRIDE + BRUSH_W / 2;
            const zone = this.add.zone(x, BRUSH_Y, BRUSH_W, 36).setInteractive({ useHandCursor: true }).setDepth(7);
            zone.on('pointerup', () => this.pickBrush(index));
            const text = this.add.text(x, BRUSH_Y, brush.label, {
=======
        for (const zone of this.brushZones) zone.destroy();
        for (const text of this.brushTexts) text.destroy();
        this.brushZones = [];
        this.brushTexts = [];
        this.brushes().forEach((brush, index) => {
            const x = brushX(index) + BRUSH_W / 2;
            const y = brushY(index);
            const zone = this.add.zone(x, y, BRUSH_W, BRUSH_H).setInteractive({ useHandCursor: true }).setDepth(7);
            zone.on('pointerup', () => this.pickBrush(index));
            const text = this.add.text(x, y, this.page === 1 ? `${brush.ch} ${brush.label}` : brush.label, {
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
                fontFamily: FONT,
                fontSize: '12px',
                color: WHITE_HEX,
                fontStyle: 'bold',
            }).setOrigin(0.5).setDepth(8);
            text.setResolution(2);
<<<<<<< HEAD
=======
            this.brushZones.push(zone);
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            this.brushTexts.push(text);
        });
    }

<<<<<<< HEAD
    private pickBrush(index: number) {
        const brush = BRUSHES[index];
=======
    /** Switches the brush row between the hazards and the traps. */
    private turnPage() {
        this.page = (this.page + 1) % PAGES.length;
        this.brush = 0;
        this.pageButton.setLabel(PAGE_NAMES[this.page]);
        this.bindBrushes();
        this.helpText.setText(this.brushes()[0].help);
    }

    /** Trap letters on the board, so the map shows where each one is. */
    private drawMarks(g: Phaser.GameObjects.Graphics, rows: string[]) {
        let used = 0;
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const ch = rows[r][c];
                if (!TRAP_MARKS.includes(ch)) continue;
                const x = OX + c * TILE;
                const y = OY + r * TILE;
                g.fillStyle(0x6a3fb0, 0.42);
                g.fillRoundedRect(x + 3, y + 3, TILE - 6, TILE - 6, 6);
                g.lineStyle(1.5, 0xd8c4ff, 0.9);
                g.strokeRoundedRect(x + 3, y + 3, TILE - 6, TILE - 6, 6);
                let text = this.marks[used];
                if (!text) {
                    text = this.add.text(0, 0, '', { fontFamily: DISPLAY, fontSize: '20px', color: '#f0e6ff' }).setOrigin(0.5).setDepth(3);
                    text.setResolution(2);
                    this.marks.push(text);
                }
                text.setText(ch).setPosition(x + TILE / 2, y + TILE / 2).setVisible(true);
                used++;
            }
        }
        for (let i = used; i < this.marks.length; i++) this.marks[i].setVisible(false);
    }

    private pickBrush(index: number) {
        const brush = this.brushes()[index];
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        if (index === this.brush && brush.ch === '>') {
            this.slideDir = (this.slideDir + 1) % SLIDE_CHARS.length;
            this.brushTexts[index]?.setText(SLIDE_LABELS[this.slideDir]);
            this.helpText.setText(this.slideHelp());
<<<<<<< HEAD
            tone(420, 0.03);
=======
            play('tick');
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            return;
        }
        this.brush = index;
        this.helpText.setText(brush.ch === '>' ? this.slideHelp() : brush.help);
<<<<<<< HEAD
        tone(420, 0.03);
=======
        play('tick');
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    }

    private slideHelp(): string {
        return SLIDE_HELP[this.slideDir];
    }

<<<<<<< HEAD
=======
    /** The board cell under a pointer, in world coordinates (the canvas may be zoomed). */
    private pointerCell(pointer: Phaser.Input.Pointer): { c: number; r: number } | null {
        const p = worldPoint(this, pointer);
        return this.cellAt(p.x, p.y);
    }

>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    private cellAt(x: number, y: number): { c: number; r: number } | null {
        const c = Math.floor((x - OX) / TILE);
        const r = Math.floor((y - OY) / TILE);
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
        return { c, r };
    }

    private apply(c: number, r: number, fresh: boolean) {
        if (this.painting === 'erase') {
            if (this.draft.rows[r][c] === '.') return;
            paintCell(this.draft.rows, c, r, '.');
            this.persist();
            return;
        }
<<<<<<< HEAD
        const brush = BRUSHES[this.brush];
=======
        const brush = this.brushes()[this.brush];
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        if (brush.ch === '>' && fresh) {
            const turned = this.turnedSlide(this.draft.rows[r][c]);
            if (turned) {
                paintCell(this.draft.rows, c, r, turned);
                this.persist();
                return;
            }
        }
        const ch = brush.ch === '>' ? SLIDE_CHARS[this.slideDir] : brush.ch;
        if (this.draft.rows[r][c] === ch) return;
        paintCell(this.draft.rows, c, r, ch);
        this.persist();
    }

    private turnedSlide(ch: string): string | null {
        const index = (SLIDE_CHARS as readonly string[]).indexOf(ch);
        if (index < 0) return null;
        return SLIDE_CHARS[(index + 1) % SLIDE_CHARS.length];
    }

    private drawGadgets(g: Phaser.GameObjects.Graphics, rows: string[]) {
        const world = this.preview();
        if (world) {
            for (const slab of world.slabs) {
                drawShaft(g, OX, OY, slab.c0, slab.c1, slab.home, slab.seal);
                drawSlab(g, OX, OY, slab.c0, slab.c1, slab.top, slab.h, slabSlide(world, slab, this.elapsed));
            }
            for (const saw of world.saws) drawSaw(g, OX, OY, saw.c, saw.r, 0, this.elapsed);
        }
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const ch = rows[r][c];
                if (ch !== 'W' && ch !== 'w') continue;
                if (world?.slabs.some((slab) => c >= slab.c0 && c <= slab.c1 && r >= slab.home && r <= slab.seal)) continue;
                g.lineStyle(1.5, WHITE, ch === 'W' ? 0.9 : 0.35);
                g.strokeRect(OX + c * TILE + 5, OY + r * TILE + 5, TILE - 10, TILE - 10);
            }
        }
        if (!world) {
            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    if (rows[r][c] === 'Z') drawSaw(g, OX, OY, c, r, 0, this.elapsed);
                }
            }
        }
        this.drawSlides(g, rows, world);
    }

    private drawSlides(g: Phaser.GameObjects.Graphics, rows: string[], world: World | null) {
        if (world) {
            for (const slide of world.slides) {
                const travel = slideTravel(slide);
                for (const home of slide.homes) {
                    if (!slideCovers(slide, home.c, home.r)) {
                        drawSlideMark(g, OX, OY, home.c, home.r, slide.dc, slide.dr);
                    }
                }
                for (const cell of slide.cells) {
                    drawSlide(g, OX, OY, cell.c + slide.dc * travel, cell.r + slide.dr * travel, 0, 0, slide.kind === 'flee');
                }
            }
            return;
        }
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (!slideKind(rows[r][c])) continue;
                drawSlide(g, OX, OY, c, r, 0, 0, rows[r][c] === 'F');
            }
        }
    }

    private preview(): World | null {
        if (!draftHas(this.draft, 'Hh')) return null;
        return createWorld(toLevel(this.draft));
    }

    private refreshChrome() {
        this.nameText.setText(this.draft.name);
        this.quotaText.setText(String(this.draft.quota));
        for (const tool of TOOLS) {
            const text = this.toolTexts.get(tool);
            if (!text) continue;
            text.setText(String(this.draft.kit[tool]));
            text.setColor(this.draft.kit[tool] > 0 ? GOLD_HEX : WHITE_HEX);
        }
<<<<<<< HEAD
        this.saveButton.setLabel(campaignLevelId(this.draft.id) === null ? 'Сохранить' : 'В игру');
=======
        this.saveButton.setLabel(campaignLevelId(this.draft.id) === null || !isAdmin() ? 'Сохранить' : 'В игру');
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
    }

    private bumpQuota(delta: number) {
        this.draft.quota = Math.max(1, Math.min(8, this.draft.quota + delta));
        this.persist();
        this.refreshChrome();
    }

    private bumpTool(tool: Tool, delta: number) {
        this.draft.kit[tool] = Math.max(0, Math.min(9, this.draft.kit[tool] + delta));
        this.persist();
        this.refreshChrome();
    }

    private rename() {
        const next = window.prompt('Имя уровня', this.draft.name);
        if (next === null) return;
        const name = next.trim();
        if (!name) return;
        this.draft.name = name;
        this.persist();
        this.refreshChrome();
    }

    private editHint() {
        const next = window.prompt('Подсказка во время игры', this.draft.hint);
        if (next === null) return;
        this.draft.hint = next.trim();
        this.persist();
        this.setStatus(this.draft.hint ? 'Подсказка записана' : 'Подсказка стёрта');
    }

    private store() {
        const levelId = campaignLevelId(this.draft.id);
<<<<<<< HEAD
=======
        if (levelId !== null && !isAdmin()) {
            // A player with the crown keeps their edit of a game level as a copy of their own.
            this.draft = { ...cloneDraft(this.draft), id: blankDraft().id, name: `${this.draft.name} (моя)` };
            upsertLibrary(this.draft);
            this.persist();
            this.refreshChrome();
            this.setStatus('Своя версия в «Мои уровни»');
            play('save');
            return;
        }
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        if (levelId === null) {
            upsertLibrary(this.draft);
            this.persist();
            this.setStatus('В списке «Мои уровни»');
<<<<<<< HEAD
            tone(640, 0.05);
=======
            play('save');
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            return;
        }
        if (this.saving) return;
        const ticket = ++this.saveTicket;
        this.saving = true;
        this.setStatus('Записываю в игру…');
        void saveCampaignLevel(levelId, this.draft).then((result) => {
            if (ticket !== this.saveTicket) return;
            this.saving = false;
            if (result === 'ok') {
                this.persist();
                this.setStatus('Записан в игру. Останется после перезапуска сервера');
<<<<<<< HEAD
                tone(640, 0.05);
=======
                play('save');
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
                return;
            }
            if (result === 'offline') {
                this.setStatus('Сервер ещё старый. Перезапусти его и нажми «В игру» снова');
                return;
            }
<<<<<<< HEAD
            this.setStatus('Нужны нора, клетка и хотя бы одна деталь');
=======
            this.setStatus('Нужны две норы, откуда и куда, и хотя бы одна деталь');
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        });
    }

    private fresh() {
        if (occupiedCells(this.draft) > 0) upsertLibrary(this.draft);
        this.draft = blankDraft();
        this.persist();
        this.refreshChrome();
        this.setStatus('Новый уровень');
    }

    private test() {
        if (this.leaving || this.libraryOpen) return;
        if (!draftHas(this.draft, 'Hh')) {
            this.setStatus('Поставь нору: крысам нужен выход');
            return;
        }
        if (!draftHas(this.draft, 'Gg')) {
<<<<<<< HEAD
            this.setStatus('Поставь клетку из двух клеток');
=======
            this.setStatus('Поставь нору-финиш на две клетки');
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
            return;
        }
        this.persist();
        this.registry.set('editorTest', true);
        this.registry.set('editorDraft', toLevel(this.draft));
        this.registry.set('workshopDraft', cloneDraft(this.draft));
        this.leaving = true;
<<<<<<< HEAD
        tone(480, 0.06);
=======
        play('start');
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
        this.cameras.main.fadeOut(160, 0, 0, 0);
        this.time.delayedCall(160, () => this.scene.start('Game'));
    }

    private exit() {
        if (this.leaving) return;
        this.persist();
        this.leaving = true;
        this.scene.start('MainMenu');
    }

    private persist() {
        saveCurrent(this.draft);
        this.registry.set('workshopDraft', cloneDraft(this.draft));
    }

    private setStatus(text: string) {
        this.statusText.setText(text);
    }

    private download() {
        const library = loadLibrary();
        if (!library.some((entry) => entry.id === this.draft.id)) library.unshift(cloneDraft(this.draft));
        const blob = new Blob([JSON.stringify(library, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'levels.json';
        link.click();
        URL.revokeObjectURL(link.href);
        this.setStatus('Файл levels.json');
    }

    private openFile() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/json,.json';
        input.onchange = () => {
            const file = input.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const incoming = draftsFromFile(JSON.parse(String(reader.result)));
                    if (incoming.length === 0) {
                        this.setStatus('В файле нет уровней');
                        return;
                    }
                    const library = loadLibrary();
                    for (const draft of incoming) {
                        const index = library.findIndex((entry) => entry.id === draft.id);
                        if (index >= 0) library[index] = draft;
                        else library.unshift(draft);
                    }
                    saveLibrary(library);
                    this.draft = cloneDraft(incoming[0]);
                    this.persist();
                    this.refreshChrome();
                    this.setStatus(`Открыто уровней: ${incoming.length}`);
                } catch {
                    this.setStatus('Файл не читается');
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }

    private openLibrary() {
        if (this.libraryOpen) return;
        this.libraryOpen = true;
        const list = loadLibrary();
        const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.72).setDepth(20).setInteractive();
        dim.on('pointerup', () => this.closeLibrary());
        this.overlay.push(dim);

        const card = this.add.graphics().setDepth(21);
        card.fillStyle(0x000000, 1);
        card.fillRoundedRect(240, 70, 800, 580, 6);
        card.lineStyle(2, GOLD, 1);
        card.strokeRoundedRect(240, 70, 800, 580, 6);
        this.overlay.push(card);

        const title = this.add.text(W / 2, 108, 'МОИ УРОВНИ', {
            fontFamily: DISPLAY,
            fontSize: '28px',
            color: GOLD_HEX,
        }).setOrigin(0.5).setDepth(22);
        title.setResolution(2);
        this.overlay.push(title);

        if (list.length === 0) {
            const empty = this.add.text(W / 2, 360, 'Пока пусто. Нажми «Сохранить».', {
                fontFamily: FONT,
                fontSize: '18px',
                color: WHITE_HEX,
            }).setOrigin(0.5).setDepth(22);
            this.overlay.push(empty);
        }

        const shown = list.slice(0, 12);
        shown.forEach((draft, index) => {
            const y = 160 + index * 36;
            const hit = this.add.zone(560, y, 560, 32).setInteractive({ useHandCursor: true }).setDepth(23);
            const label = this.add.text(300, y, draft.name, {
                fontFamily: FONT,
                fontSize: '18px',
                color: WHITE_HEX,
            }).setOrigin(0, 0.5).setDepth(22);
            hit.on('pointerover', () => label.setColor(GOLD_HEX));
            hit.on('pointerout', () => label.setColor(WHITE_HEX));
            hit.on('pointerup', () => {
                this.draft = cloneDraft(draft);
                this.persist();
                this.refreshChrome();
                this.closeLibrary();
                this.setStatus(draft.name);
            });
            const remove = this.add.text(960, y, '×', {
                fontFamily: FONT,
                fontSize: '22px',
                color: WHITE_HEX,
            }).setOrigin(0.5).setDepth(24).setInteractive({ useHandCursor: true });
            remove.on('pointerup', () => {
                deleteFromLibrary(draft.id);
                this.closeLibrary();
                this.openLibrary();
            });
            remove.on('pointerover', () => remove.setColor(GOLD_HEX));
            remove.on('pointerout', () => remove.setColor(WHITE_HEX));
            this.overlay.push(hit, label, remove);
        });
        if (list.length > shown.length) {
            const more = this.add.text(W / 2, 160 + shown.length * 36, `и ещё ${list.length - shown.length} — они в файле`, {
                fontFamily: FONT,
                fontSize: '14px',
                color: WHITE_HEX,
            }).setOrigin(0.5).setDepth(22);
            this.overlay.push(more);
        }

        const close = this.add.text(W / 2, 610, 'Закрыть', {
            fontFamily: DISPLAY,
            fontSize: '20px',
            color: GOLD_HEX,
        }).setOrigin(0.5).setDepth(24).setInteractive({ useHandCursor: true });
        close.on('pointerup', () => this.closeLibrary());
        this.overlay.push(close);
    }

    private closeLibrary() {
        for (const node of this.overlay) node.destroy();
        this.overlay = [];
        this.libraryOpen = false;
    }
}
