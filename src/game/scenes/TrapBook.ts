import * as Phaser from 'phaser';
import { addBackground, addFrame, ATLAS, BG_SELECT } from '../assets';
import { EventBus } from '../EventBus';
import { playMusic } from '../sfx';
import { zonePassed } from '../unlock';
import type { StarMap } from '../progress';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, MUTED_HEX, W, WHITE_HEX } from '../theme';
import type { TrapKey } from '../trap-scenes';
import { ACHIEVEMENTS, achieved, checkAchievements, foundTraps } from '../wallet';
import { createButton, onKey } from '../widgets';
import { TRAP_ZONE_TEXT } from '../zone-traps';

type Page = 'yard' | 'cellar' | 'feats';

/** The painted picture shown for each trap (the wall traps use their book-only frames). */
const ICON: Record<TrapKey, string> = {
    floor: 'book-floor', wall: 'ghost-glow', plate: 'bars-gate', bridge: 'lift-bridge', fake: 'burrow-fake', loose: 'book-loose',
    snare: 'mousetrap-armed', turn: 'turnstile', domino: 'book-domino', scales: 'scales-pan', bait: 'bait-cheese', crow: 'crow-perch',
    rusty: 'rusty-spring-broken', sneak: 'burrow-open', cliff: 'book-cliff', dark: 'tool-lantern', draft: 'vent-grille', oil: 'oil-puddle',
    timer: 'door-clock', web: 'cobweb', pipes: 'pipe-exit', water: 'drip-pipe', belt: 'book-belt', magnet: 'magnet', noise: 'noise-meter',
    cat: 'cat-watch', clone: 'cloner', rhythm: 'rhythm-slab', mirror: 'mirror-zone', clock: 'cage-clock',
};

const TABS: Array<{ page: Page; label: string; x: number }> = [
    { page: 'yard', label: 'Подвохи двора', x: W / 2 - 220 },
    { page: 'cellar', label: 'Подвохи подвала', x: W / 2 },
    { page: 'feats', label: 'Достижения', x: W / 2 + 220 },
];
const TAB_W = 200;
const TAB_Y = 104;
const FEATS_VIEW_TOP = 174;
const FEATS_FIRST_Y = 214;
const FEATS_ROW_GAP = 86;
const FEATS_CARD_H = 76;
const FEATS_BOTTOM_PADDING = 24;

/** Trap cards: 5 × 3 per page. */
const CARD_W = 224;
const CARD_H = 150;
const GAP_X = 240;
const GAP_Y = 162;
const FIRST_Y = 252;

type Keep = <T extends Phaser.GameObjects.GameObject>(object: T) => T;

/** «Книга подвохов»: every trap met so far with how to beat it, and the achievements. */
export class TrapBook extends Phaser.Scene {
    private page: Page = 'yard';
    private layer: Phaser.GameObjects.GameObject[] = [];
    private tabMark!: Phaser.GameObjects.Graphics;
    private featsCamera: Phaser.Cameras.Scene2D.Camera | null = null;
    private featsContentBottom = 0;
    private featsDrag: { pointerId: number; lastY: number } | null = null;

    constructor() {
        super('TrapBook');
    }

    create() {
        playMusic('menu');
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(200, 0, 0, 0);
        addBackground(this, BG_SELECT);
        this.featsCamera = null;
        this.featsContentBottom = 0;
        this.featsDrag = null;
        this.add.text(W / 2, 44, 'КНИГА ПОДВОХОВ', { fontFamily: DISPLAY, fontSize: '36px', color: GOLD_HEX }).setOrigin(0.5).setDepth(4).setLetterSpacing(4);
        createButton(this, 118, 44, 160, 40, '← зоны', () => this.scene.start('ZoneSelect'), { fontSize: 18, depth: 6 });
        for (const tab of TABS) createButton(this, tab.x, TAB_Y, TAB_W, 40, tab.label, () => this.show(tab.page), { fontSize: 17, depth: 6 });
        this.tabMark = this.add.graphics().setDepth(7);
        const stars = (this.registry.get('stars') as StarMap | undefined) ?? {};
        checkAchievements(stars, (zone) => zonePassed(zone, stars));
        onKey(this, 'ESC', () => this.scene.start('ZoneSelect'));
        this.input.on('wheel', (pointer: Phaser.Input.Pointer, _over: Phaser.GameObjects.GameObject[], _dx: number, deltaY: number) => {
            if (!this.featsCamera || this.page !== 'feats') return;
            if (pointer.y < this.featsCamera.y || pointer.y > this.featsCamera.y + this.featsCamera.height) return;
            this.scrollFeats(deltaY);
        });
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (!this.featsCamera || this.page !== 'feats') return;
            if (pointer.y < this.featsCamera.y || pointer.y > this.featsCamera.y + this.featsCamera.height) return;
            this.featsDrag = { pointerId: pointer.id, lastY: pointer.y };
        });
        this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            if (!this.featsDrag || this.featsDrag.pointerId !== pointer.id || !this.featsCamera) return;
            const deltaY = pointer.y - this.featsDrag.lastY;
            this.featsDrag.lastY = pointer.y;
            this.scrollFeats(-deltaY / this.featsCamera.zoom);
        });
        this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (this.featsDrag?.pointerId === pointer.id) this.featsDrag = null;
        });
        this.show(this.page);
        EventBus.emit('current-scene-ready', this);
    }

    private show(page: Page) {
        this.page = page;
        if (this.featsCamera) {
            this.cameras.remove(this.featsCamera);
            this.featsCamera = null;
        }
        this.featsDrag = null;
        for (const object of this.layer) object.destroy();
        this.layer = [];
        const keep: Keep = (object) => {
            this.layer.push(object);
            return object;
        };

        // A gold bar under the open tab.
        const tab = TABS.find((item) => item.page === page) ?? TABS[0];
        this.tabMark.clear();
        this.tabMark.fillStyle(GOLD, 1);
        this.tabMark.fillRoundedRect(tab.x - TAB_W / 2 + 18, TAB_Y + 22, TAB_W - 36, 4, 2);

        if (page === 'feats') this.showFeats(keep);
        else this.showTraps(page, keep);
    }

    private showTraps(page: 'yard' | 'cellar', keep: Keep) {
        const found = new Set(foundTraps());
        const all = [...TRAP_ZONE_TEXT[3], ...TRAP_ZONE_TEXT[4]];
        const entries = TRAP_ZONE_TEXT[page === 'yard' ? 3 : 4];
        const here = entries.filter((entry) => found.has(entry.key)).length;
        const total = all.filter((entry) => found.has(entry.key)).length;
        keep(this.add.text(W / 2, 150, `здесь найдено ${here} из ${entries.length} · всего ${total} из ${all.length} · за каждую находку 🧀 5`, {
            fontFamily: FONT, fontSize: '15px', color: MUTED_HEX,
        }).setOrigin(0.5).setDepth(4));

        entries.forEach((entry, i) => {
            const x = W / 2 + ((i % 5) - 2) * GAP_X;
            const y = FIRST_Y + Math.floor(i / 5) * GAP_Y;
            const open = found.has(entry.key);
            keep(addFrame(this, open ? 'card' : 'slot', x, y, CARD_W, CARD_H).setDepth(2).setAlpha(open ? 1 : 0.75));
            // The fake burrow is the burrow faded until its own picture is drawn.
            const frame = entry.key === 'fake' && !this.textures.get(ATLAS).has('burrow-fake') ? 'hole' : ICON[entry.key];
            if (!open) {
                // Not met yet: nothing of it shows, only a question mark.
                keep(this.add.text(x, y - 34, '?', { fontFamily: DISPLAY, fontSize: '46px', color: MUTED_HEX }).setOrigin(0.5).setDepth(4).setAlpha(0.45));
            } else if (this.textures.get(ATLAS).has(frame)) {
                const icon = keep(this.add.image(x, y - 34, ATLAS, frame).setDepth(4));
                icon.setScale(Math.min(116 / icon.frame.realWidth, 58 / icon.frame.realHeight));
                if (entry.key === 'bridge' || entry.key === 'wall') icon.setTint(0xcfe0ff).setAlpha(0.9);
                if (frame === 'hole') icon.setTint(0xc9bba6);
            }
            keep(this.add.text(x, y + 14, open ? entry.name : '???', { fontFamily: DISPLAY, fontSize: '19px', color: open ? GOLD_HEX : MUTED_HEX }).setOrigin(0.5).setDepth(4));
            keep(this.add.text(x, y + 46, open ? entry.hint : 'ещё не встречался', {
                fontFamily: FONT, fontSize: '12px', color: open ? WHITE_HEX : MUTED_HEX, align: 'center', wordWrap: { width: CARD_W - 26 }, lineSpacing: -1,
            }).setOrigin(0.5).setDepth(4));
        });
    }

    private showFeats(keep: Keep) {
        const done = new Set(achieved());
        const got = ACHIEVEMENTS.filter((a) => done.has(a.id)).length;
        const rows: Phaser.GameObjects.GameObject[] = [];
        keep(this.add.text(W / 2, 150, `получено ${got} из ${ACHIEVEMENTS.length} · награды приходят сыром — на шапки в лавке`, {
            fontFamily: FONT, fontSize: '15px', color: MUTED_HEX,
        }).setOrigin(0.5).setDepth(4));
        ACHIEVEMENTS.forEach((a, i) => {
            const x = W / 2 + (i % 2 === 0 ? -300 : 300);
            const y = FEATS_FIRST_Y + Math.floor(i / 2) * FEATS_ROW_GAP;
            const has = done.has(a.id);
            rows.push(keep(addFrame(this, has ? 'card' : 'slot', x, y, 570, FEATS_CARD_H).setDepth(2).setAlpha(has ? 1 : 0.75)));
            rows.push(keep(this.add.text(x - 255, y - 14, `${has ? '★' : '☆'}  ${a.name}`, { fontFamily: DISPLAY, fontSize: '21px', color: has ? GOLD_HEX : WHITE_HEX }).setOrigin(0, 0.5).setDepth(4)));
            rows.push(keep(this.add.text(x - 255, y + 15, a.text, { fontFamily: FONT, fontSize: '14px', color: MUTED_HEX }).setOrigin(0, 0.5).setDepth(4)));
            rows.push(keep(this.add.text(x + 255, y, `🧀 ${a.reward}`, { fontFamily: FONT, fontSize: '17px', color: has ? GOLD_HEX : MUTED_HEX, fontStyle: 'bold' }).setOrigin(1, 0.5).setDepth(4)));
        });
        const lastY = FEATS_FIRST_Y + Math.floor((ACHIEVEMENTS.length - 1) / 2) * FEATS_ROW_GAP;
        this.featsContentBottom = lastY + FEATS_CARD_H / 2 + FEATS_BOTTOM_PADDING;
        const mainCamera = this.cameras.main;
        const viewportY = Math.round(FEATS_VIEW_TOP * mainCamera.zoom);
        this.featsCamera = this.cameras.add(0, viewportY, mainCamera.width, mainCamera.height - viewportY, false, 'achievements');
        this.featsCamera.setOrigin(0, 0).setZoom(mainCamera.zoom).setScroll(0, FEATS_VIEW_TOP);
        mainCamera.ignore(rows);
        this.featsCamera.ignore(this.children.list.filter((object) => !rows.includes(object)));
    }

    private scrollFeats(deltaY: number) {
        const camera = this.featsCamera;
        if (!camera) return;
        const minScroll = FEATS_VIEW_TOP;
        const maxScroll = Math.max(minScroll, this.featsContentBottom - (H - FEATS_VIEW_TOP));
        camera.setScroll(camera.scrollX, Phaser.Math.Clamp(camera.scrollY + deltaY, minScroll, maxScroll));
    }
}
