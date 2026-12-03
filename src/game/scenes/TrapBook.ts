import * as Phaser from 'phaser';
import { addBackground, addFrame, ATLAS, BG_SELECT } from '../assets';
import { EventBus } from '../EventBus';
import { playMusic } from '../sfx';
import { zonePassed } from '../unlock';
import type { StarMap } from '../progress';
import { DISPLAY, FONT, GOLD, GOLD_HEX, MUTED_HEX, W, WHITE_HEX } from '../theme';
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

    constructor() {
        super('TrapBook');
    }

    create() {
        playMusic('menu');
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(200, 0, 0, 0);
        addBackground(this, BG_SELECT);
        this.add.text(W / 2, 44, 'КНИГА ПОДВОХОВ', { fontFamily: DISPLAY, fontSize: '36px', color: GOLD_HEX }).setOrigin(0.5).setDepth(4).setLetterSpacing(4);
        createButton(this, 118, 44, 160, 40, '← зоны', () => this.scene.start('ZoneSelect'), { fontSize: 18, depth: 6 });
        for (const tab of TABS) createButton(this, tab.x, TAB_Y, TAB_W, 40, tab.label, () => this.show(tab.page), { fontSize: 17, depth: 6 });
        this.tabMark = this.add.graphics().setDepth(7);
        const stars = (this.registry.get('stars') as StarMap | undefined) ?? {};
        checkAchievements(stars, (zone) => zonePassed(zone, stars));
        onKey(this, 'ESC', () => this.scene.start('ZoneSelect'));
        this.show(this.page);
        EventBus.emit('current-scene-ready', this);
    }

    private show(page: Page) {
        this.page = page;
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
        keep(this.add.text(W / 2, 150, `получено ${got} из ${ACHIEVEMENTS.length} · награды приходят сыром — на шапки в лавке`, {
            fontFamily: FONT, fontSize: '15px', color: MUTED_HEX,
        }).setOrigin(0.5).setDepth(4));
        ACHIEVEMENTS.forEach((a, i) => {
            const x = W / 2 + (i % 2 === 0 ? -300 : 300);
            const y = 214 + Math.floor(i / 2) * 86;
            const has = done.has(a.id);
            keep(addFrame(this, has ? 'card' : 'slot', x, y, 570, 76).setDepth(2).setAlpha(has ? 1 : 0.75));
            keep(this.add.text(x - 255, y - 14, `${has ? '★' : '☆'}  ${a.name}`, { fontFamily: DISPLAY, fontSize: '21px', color: has ? GOLD_HEX : WHITE_HEX }).setOrigin(0, 0.5).setDepth(4));
            keep(this.add.text(x - 255, y + 15, a.text, { fontFamily: FONT, fontSize: '14px', color: MUTED_HEX }).setOrigin(0, 0.5).setDepth(4));
            keep(this.add.text(x + 255, y, `🧀 ${a.reward}`, { fontFamily: FONT, fontSize: '17px', color: has ? GOLD_HEX : MUTED_HEX, fontStyle: 'bold' }).setOrigin(1, 0.5).setDepth(4));
        });
    }
}
