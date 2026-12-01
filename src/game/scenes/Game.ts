import * as Phaser from 'phaser';
import { drawArc, drawLevelStructure, drawPiece, drawRat, drawSaw, drawShaft, drawSlab, drawSlide, drawSlideMark, drawSocket, drawStars, goalBounds, SKY } from '../art';
import { EventBus } from '../EventBus';
import { getLevel, LEVELS } from '../levels';
import { draftFromLevel, saveCurrent } from '../workshop';
import {
    canPlace,
    createWorld,
    handleCell,
    itemDir,
    makeItem,
    previewCells,
    ratProgress,
    slabCovers,
    slabSlide,
    slideCovers,
    slideTravel,
    startRun,
    tick,
    TOOLS,
    Tool,
    World,
} from '../logic';
import { chime, tone } from '../sfx';
import {
    COLS,
    DISPLAY,
    FONT,
    GOLD,
    GOLD_HEX,
    H,
    ORIGIN_X,
    ORIGIN_Y,
    ROWS,
    TILE,
    W,
    WHITE,
    WHITE_HEX,
} from '../theme';
import { createButton, onKey } from '../widgets';

interface Spark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    max: number;
}

export class Game extends Phaser.Scene {
    private levelId = 1;
    private world!: World;
    private bg!: Phaser.GameObjects.Graphics;
    private levelGfx!: Phaser.GameObjects.Graphics;
    private fx!: Phaser.GameObjects.Graphics;
    private toolGfx!: Phaser.GameObjects.Graphics;
    private hint!: Phaser.GameObjects.Text;
    private counter!: Phaser.GameObjects.Text;
    private counts = new Map<Tool, Phaser.GameObjects.Text>();
    private toolOrder: Tool[] = [];
    private startLabel!: Phaser.GameObjects.Text;
    private resetLabel!: Phaser.GameObjects.Text;
    private tool: Tool = 'block';
    private hover: { c: number; r: number } | null = null;
    private uiHover: string | null = null;
    private frozen = false;
    private freezeT = 0;
    private overlayShown = false;
    private sparks: Spark[] = [];
    private elapsed = 0;
    private leaving = false;
    private editorTest = false;

    constructor() {
        super('Game');
    }

    create() {
        this.editorTest = this.registry.get('editorTest') === true;
        this.levelId = (this.registry.get('levelId') as number | undefined) ?? 1;
        const drafted = this.editorTest ? this.registry.get('editorDraft') as ReturnType<typeof getLevel> | undefined : undefined;
        const level = drafted ?? getLevel(this.levelId);
        this.world = createWorld(level);
        this.toolOrder = TOOLS.filter((tool) => level.kit[tool] > 0);
        this.tool = this.toolOrder[0] ?? 'block';
        this.hover = null;
        this.uiHover = null;
        this.frozen = false;
        this.freezeT = 0;
        this.overlayShown = false;
        this.sparks = [];
        this.elapsed = 0;
        this.leaving = false;
        this.counts.clear();

        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(220, 0, 0, 0);
        this.input.mouse?.disableContextMenu();

        this.bg = this.add.graphics().setDepth(0);
        this.levelGfx = this.add.graphics().setDepth(1);
        drawLevelStructure(this.levelGfx, level, ORIGIN_X, ORIGIN_Y);
        this.fx = this.add.graphics().setDepth(2);
        this.toolGfx = this.add.graphics().setDepth(6);

        this.registry.set('zoneId', level.zone);
        const name = this.add.text(W / 2, 32, `${level.no}.  ${level.name.toUpperCase()}`, {
            fontFamily: DISPLAY,
            fontSize: '22px',
            color: GOLD_HEX,
        }).setOrigin(0.5).setDepth(8);
        name.setResolution(2);
        name.setLetterSpacing(2);

        this.counter = this.add.text(1040, 32, '', {
            fontFamily: FONT,
            fontSize: '20px',
            color: WHITE_HEX,
            fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(8);
        this.counter.setResolution(2);

        const toolsRight = 24 + this.toolOrder.length * 112;
        const hintWidth = Math.max(200, 960 - toolsRight - 16);
        this.hint = this.add.text((toolsRight + 960) / 2, 688, level.hint, {
            fontFamily: FONT,
            fontSize: '15px',
            color: WHITE_HEX,
            align: 'center',
            wordWrap: { width: hintWidth },
        }).setOrigin(0.5).setDepth(8);
        this.hint.setResolution(2);

        const keys = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'] as const;
        this.toolOrder.forEach((tool, index) => {
            const x = 78 + index * 112;
            this.counts.set(tool, this.toolText(x + 28, 688));
            this.bindTool(tool, x, 688);
            onKey(this, keys[index], () => { this.tool = tool; });
        });
        this.resetLabel = this.toolText(1040, 688);
        this.resetLabel.setText('Заново');
        this.startLabel = this.toolText(1184, 688);
        this.startLabel.setText('Пуск');

        createButton(this, 110, 32, 170, 40, this.editorTest ? '← конструктор' : '← уровни', () => this.leave(), { fontSize: 16, depth: 8 });
        if (!this.editorTest) {
            createButton(this, 292, 32, 150, 40, 'Править', () => this.editLevel(), { fontSize: 16, depth: 8 });
        }

        this.bindAction('reset', 1040, 688, 130, 48, () => this.scene.restart());
        this.bindAction('start', 1184, 688, 130, 48, () => this.begin());

        this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            this.hover = this.cellAt(pointer.x, pointer.y);
        });
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.frozen || this.overlayShown) return;
            const cell = this.cellAt(pointer.x, pointer.y);
            if (!cell) return;
            const result = handleCell(this.world, cell.c, cell.r, this.tool, pointer.button === 2 ? 'right' : 'left');
            if (result === 'placed' || result === 'flipped') tone(result === 'flipped' ? 520 : 680, 0.05);
            if (result === 'removed') tone(280, 0.05);
        });

        onKey(this, 'ESC', () => this.leave());
        onKey(this, 'R', () => this.scene.restart());
        onKey(this, 'SPACE', () => this.begin());

        EventBus.emit('current-scene-ready', this);
    }

    private toolText(x: number, y: number) {
        const text = this.add.text(x, y, '', {
            fontFamily: FONT,
            fontSize: '18px',
            color: WHITE_HEX,
            fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(8);
        text.setResolution(2);
        return text;
    }

    private bindTool(id: Tool, x: number, y: number) {
        const zone = this.add.zone(x, y, 104, 50).setInteractive({ useHandCursor: true }).setDepth(9);
        zone.on('pointerover', () => { this.uiHover = id; });
        zone.on('pointerout', () => { if (this.uiHover === id) this.uiHover = null; });
        zone.on('pointerup', () => { this.tool = id; });
    }

    private bindAction(id: string, x: number, y: number, w: number, h: number, fn: () => void) {
        const zone = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).setDepth(9);
        zone.on('pointerover', () => { this.uiHover = id; });
        zone.on('pointerout', () => { if (this.uiHover === id) this.uiHover = null; });
        zone.on('pointerup', fn);
    }

    private begin() {
        if (this.world.running || this.frozen) return;
        startRun(this.world);
        tone(480, 0.08);
    }

    private leave() {
        if (this.leaving) return;
        this.leaving = true;
        this.scene.start(this.editorTest ? 'Editor' : 'LevelSelect');
    }

    private editLevel() {
        if (this.leaving || this.editorTest) return;
        const draft = draftFromLevel(this.world.level);
        saveCurrent(draft);
        this.registry.set('workshopDraft', draft);
        this.leaving = true;
        this.scene.start('Editor');
    }

    private cellAt(x: number, y: number): { c: number; r: number } | null {
        const c = Math.floor((x - ORIGIN_X) / TILE);
        const r = Math.floor((y - ORIGIN_Y) / TILE);
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
        return { c, r };
    }

    update(_time: number, delta: number) {
        const step = Math.min(delta, 40);
        const before = this.world.saved;
        tick(this.world, step);
        this.elapsed += delta;

        if (this.world.saved > before) {
            this.burst();
            if (!this.world.finished) tone(740, 0.06);
        }

        if (this.world.finished && !this.frozen) {
            this.frozen = true;
            this.freezeT = 0;
            if (!this.editorTest) this.markCleared();
            if (this.world.finished === 'win') chime([523, 659, 784, 1046]);
            else tone(120, 0.28, 'sawtooth', 0.04);
        }
        if (this.frozen && !this.overlayShown) {
            this.freezeT += delta;
            if (this.freezeT > 620) this.openOverlay();
        }

        this.drawSky();
        this.drawWorld();
        this.drawToolbar();
        this.drawHud();
    }

    private drawSky() {
        this.bg.clear();
        drawStars(this.bg, SKY, this.elapsed / 1000);
    }

    private drawWorld() {
        const g = this.fx;
        const level = this.world.level;
        g.clear();

        for (const slab of this.world.slabs) {
            drawShaft(g, ORIGIN_X, ORIGIN_Y, slab.c0, slab.c1, slab.home, slab.seal);
            drawSlab(g, ORIGIN_X, ORIGIN_Y, slab.c0, slab.c1, slab.top, slab.h, slabSlide(this.world, slab, this.elapsed));
            const propR = slab.seal - 1;
            if (propR >= 0 && !this.world.items[propR][slab.c0] && !slabCovers(slab, slab.c0, propR)) {
                drawSocket(g, ORIGIN_X, ORIGIN_Y, slab.c0, propR);
            }
        }

        for (const saw of this.world.saws) {
            drawSaw(g, ORIGIN_X, ORIGIN_Y, saw.c, saw.r, saw.rise, this.elapsed);
        }

        for (const slide of this.world.slides) {
            const travel = slideTravel(slide);
            for (const home of slide.homes) {
                if (!slideCovers(slide, home.c, home.r)) {
                    drawSlideMark(g, ORIGIN_X, ORIGIN_Y, home.c, home.r, slide.dc, slide.dr);
                }
            }
            for (const cell of slide.cells) {
                drawSlide(
                    g,
                    ORIGIN_X,
                    ORIGIN_Y,
                    cell.c + slide.dc * travel,
                    cell.r + slide.dr * travel,
                    travel > 0 ? slide.dc : 0,
                    travel > 0 ? slide.dr : 0,
                    slide.kind === 'flee',
                );
            }
        }

        if (!this.world.running) {
            for (const [c, r] of level.guide) {
                if (this.world.items[r][c]) continue;
                const alpha = 0.4 + 0.35 * (0.5 + 0.5 * Math.sin(this.elapsed / 180));
                drawPiece(g, 'block', ORIGIN_X + c * TILE, ORIGIN_Y + r * TILE, TILE, 1, alpha);
            }
        }

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const item = this.world.items[r][c];
                if (!item) continue;
                const x = ORIGIN_X + c * TILE;
                const y = ORIGIN_Y + r * TILE;
                const dir = itemDir(item);
                drawPiece(g, item.kind, x, y, TILE, dir, 1);
                const preview = previewCells(this.world, c, r, item);
                if (preview.length > 0) drawArc(g, preview, ORIGIN_X, ORIGIN_Y, 0.9);
            }
        }

        if (this.hover && !this.frozen && !this.world.items[this.hover.r][this.hover.c]) {
            const { c, r } = this.hover;
            if (canPlace(this.world, c, r) && this.world.left[this.tool] > 0) {
                const x = ORIGIN_X + c * TILE;
                const y = ORIGIN_Y + r * TILE;
                const ghost = makeItem(this.tool, 1);
                const dir = itemDir(ghost);
                drawPiece(g, ghost.kind, x, y, TILE, dir, 0.4);
                drawArc(g, previewCells(this.world, c, r, ghost), ORIGIN_X, ORIGIN_Y, 0.55);
            } else if (!canPlace(this.world, c, r)) {
                g.lineStyle(1, WHITE, 0.25);
                g.strokeRect(ORIGIN_X + c * TILE + 2, ORIGIN_Y + r * TILE + 2, TILE - 4, TILE - 4);
            }
        }

        for (const rat of this.world.rats) {
            const progress = ratProgress(rat);
            const x = ORIGIN_X + progress.c * TILE + TILE / 2;
            let y = ORIGIN_Y + progress.r * TILE + TILE * 0.62 - progress.lift * 16;
            let alpha = 1;
            let scale = 1;
            if (rat.saved) {
                const k = Math.min(1, rat.exit / 260);
                alpha = 1 - k;
                scale = 1 - k * 0.75;
                y -= k * 8;
            } else if (rat.died) {
                const k = Math.min(1, rat.exit / 420);
                alpha = 1 - k;
                y += k * 14;
            }
            if (alpha <= 0) continue;
            const phase = rat.moving ? rat.t * Math.PI * 2 + rat.id : this.elapsed / 180 + rat.id;
            drawRat(g, x, y, rat.dir, phase, scale, alpha);
        }

        for (const spark of this.sparks) {
            spark.life -= this.game.loop.delta;
            spark.x += spark.vx * (this.game.loop.delta / 1000);
            spark.y += spark.vy * (this.game.loop.delta / 1000);
            spark.vy += 280 * (this.game.loop.delta / 1000);
            if (spark.life <= 0) continue;
            g.lineStyle(2, GOLD, spark.life / spark.max);
            g.lineBetween(spark.x, spark.y, spark.x - spark.vx * 0.02, spark.y - spark.vy * 0.02);
        }
        this.sparks = this.sparks.filter((spark) => spark.life > 0);
    }

    private drawToolbar() {
        const g = this.toolGfx;
        g.clear();
        this.toolOrder.forEach((tool, index) => {
            this.paintTool(g, tool, 78 + index * 112, 688, this.world.left[tool]);
        });
        this.paintAction(g, 'reset', 1040, 688, 130, 'Заново');
        this.paintAction(g, 'start', 1184, 688, 130, this.world.running ? 'Идут' : 'Пуск');
    }

    private paintTool(g: Phaser.GameObjects.Graphics, id: Tool, x: number, y: number, count: number) {
        const w = 104;
        const h = 50;
        const hot = this.tool === id || this.uiHover === id;
        const dim = count <= 0 && this.tool !== id;
        g.lineStyle(2, hot ? GOLD : WHITE, dim ? 0.35 : 1);
        g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 4);
        if (this.tool === id) {
            g.fillStyle(GOLD, 0.12);
            g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 4);
        }
        drawPiece(g, id, x - 48, y - 18, 36, 1, dim ? 0.35 : 1);
    }

    private paintAction(g: Phaser.GameObjects.Graphics, id: string, x: number, y: number, w: number, label: string) {
        const h = 48;
        const hot = this.uiHover === id;
        const pulse = id === 'start' && !this.world.running;
        const alpha = pulse ? 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(this.elapsed / 160)) : 1;
        g.lineStyle(2, hot || pulse ? GOLD : WHITE, this.world.running && id === 'start' ? 0.4 : alpha);
        g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 4);
        if (id === 'start') this.startLabel.setText(label).setColor(hot || pulse ? GOLD_HEX : WHITE_HEX);
        if (id === 'reset') this.resetLabel.setColor(hot ? GOLD_HEX : WHITE_HEX);
    }

    private drawHud() {
        const level = this.world.level;
        this.counter.setText(`Крысы  ${this.world.saved} / ${level.quota}`);
        for (const tool of this.toolOrder) {
            const label = this.counts.get(tool);
            if (!label) continue;
            label.setText(`×${this.world.left[tool]}`);
            label.setColor(this.tool === tool || this.uiHover === tool ? GOLD_HEX : WHITE_HEX);
        }
        const stuck = this.world.running
            && !this.world.finished
            && this.world.time > 16000
            && this.world.saved === 0
            && this.world.spawned >= 2;
        this.hint.setText(stuck ? 'Не выходит — поправь ловушку или нажми «Заново»' : level.hint);
        this.hint.setColor(stuck ? GOLD_HEX : WHITE_HEX);
    }

    private burst() {
        const goal = goalBounds(this.world.level);
        if (!goal) return;
        const x = ORIGIN_X + ((goal.c0 + goal.c1 + 1) / 2) * TILE;
        const y = ORIGIN_Y + goal.r0 * TILE + TILE * 0.4;
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
            const speed = 80 + Math.random() * 120;
            this.sparks.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 40,
                life: 360,
                max: 360,
            });
        }
    }

    private markCleared() {
        if (this.world.finished !== 'win') return;
        const prev = (this.registry.get('cleared') as number[] | undefined) ?? [];
        if (!prev.includes(this.levelId)) this.registry.set('cleared', [...prev, this.levelId]);
    }

    private openOverlay() {
        if (this.overlayShown) return;
        this.overlayShown = true;
        const win = this.world.finished === 'win';
        const depth = 30;
        this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.72).setDepth(depth);

        const panel = this.add.graphics().setDepth(depth + 1);
        panel.fillStyle(0x000000, 1);
        panel.fillRoundedRect(W / 2 - 310, H / 2 - 140, 620, 280, 6);
        panel.lineStyle(2, GOLD, 1);
        panel.strokeRoundedRect(W / 2 - 310, H / 2 - 140, 620, 280, 6);
        panel.lineStyle(1.5, GOLD, 0.8);
        panel.lineBetween(W / 2 - 70, H / 2 - 28, W / 2 + 70, H / 2 - 28);

        const title = this.add.text(W / 2, H / 2 - 62, win ? 'ЛОВУШКА СРАБОТАЛА' : 'КРЫСА СОРВАЛАСЬ', {
            fontFamily: DISPLAY,
            fontSize: '32px',
            color: GOLD_HEX,
        }).setOrigin(0.5).setDepth(depth + 2);
        title.setResolution(2);
        title.setLetterSpacing(1);

        this.add.text(W / 2, H / 2 - 4, win ? this.world.level.win : 'Эта дыра их не держит. Собери ловушку заново', {
            fontFamily: FONT,
            fontSize: '18px',
            color: WHITE_HEX,
            align: 'center',
            wordWrap: { width: 520 },
        }).setOrigin(0.5).setDepth(depth + 2);

        const next = this.editorTest ? undefined : LEVELS.find((level) => level.id === this.levelId + 1);
        const buttons: Array<{ label: string; fn: () => void; fill?: boolean }> = [];
        if (win && next) {
            buttons.push({
                label: 'Дальше',
                fill: true,
                fn: () => {
                    this.registry.set('levelId', next.id);
                    this.registry.set('zoneId', next.zone);
                    this.scene.start('Game');
                },
            });
        }
        buttons.push({ label: 'Ещё раз', fn: () => this.scene.restart() });
        buttons.push({
            label: this.editorTest ? 'В конструктор' : 'К уровням',
            fn: () => this.scene.start(this.editorTest ? 'Editor' : 'LevelSelect'),
        });

        const gap = 16;
        const bw = 170;
        const total = buttons.length * bw + (buttons.length - 1) * gap;
        let x = W / 2 - total / 2 + bw / 2;
        for (const button of buttons) {
            createButton(this, x, H / 2 + 78, bw, 48, button.label, button.fn, {
                fontSize: 18,
                depth: depth + 3,
                fill: button.fill,
                font: DISPLAY,
            });
            x += bw + gap;
        }
    }
}
