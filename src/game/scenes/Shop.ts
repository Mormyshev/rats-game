import * as Phaser from 'phaser';
import { addBackground, addFrame, ATLAS, BG_SELECT } from '../assets';
import { EventBus } from '../EventBus';
import { FURS, furTexture, type FurId } from '../fur';
import { drawHat } from '../hats';
import { hatFrame, placeHat } from '../hat-fit';
import { starCheese } from '../levels';
import type { StarMap } from '../progress';
import { play, playMusic } from '../sfx';
import { DISPLAY, FONT, GOLD, GOLD_HEX, H, MUTED_HEX, W, WHITE_HEX } from '../theme';
import {
    ACHIEVEMENTS, buyFur, buyHat, checkAchievements, cheese, equippedHat, furOpen, grantSupporter, HATS, isSupporter, ownedHats, SUPPORTER_PERKS, wearFur, wearHat, wornFur,
    type Hat, type HatId,
} from '../wallet';
import { createButton, onKey, type ButtonHandle } from '../widgets';
import { buySupporter, onYandex } from '../yandex';

/** The grid on the left and the card of the chosen item on the right. */
const GRID_X = 420;
const GRID_W = 780;
const CARD_X = 1040;
const CARD_W = 400;
const PANEL_Y = 380;
const PANEL_H = 540;

/** Tiles: four in the first row, three in the second. A tile is clicked to show it on the card. */
const TILE_W = 170;
const TILE_H = 212;
const TILE_GAP = 182;
const ROW_Y = [302, 524];
const TAB_Y = 142;

/** drawHat (the code fallback) is tuned for the rat at 0.55 with the hat at 1.4. */
const hatK = (ratScale: number) => (1.4 * ratScale) / 0.55;
const bodyDx = (ratScale: number) => (-8.5 * ratScale) / 0.8;
const bodyUp = (ratScale: number) => (11.6 * ratScale) / 0.8;
const TILE_RAT = 0.8;
const CARD_RAT = 1.5;

const NO_CHEESE_HEX = '#d98a7a';

type Tab = 'hats' | 'furs';

/**
 * «Лавка»: hats for cheese earned in play, each with a power; fur colours opened by achievements;
 * and the supporter pack (the crown). Prices are shown up front, nothing is random, and money buys
 * no power.
 */
export class Shop extends Phaser.Scene {
    private balance!: Phaser.GameObjects.Text;
    private message!: Phaser.GameObjects.Text;
    private tab: Tab = 'hats';
    private chosenHat: HatId = 'cap';
    private chosenFur: FurId = 'cream';
    private grid: Phaser.GameObjects.GameObject[] = [];
    private card: Phaser.GameObjects.GameObject[] = [];
    private cardButton: ButtonHandle | null = null;
    private tabMark!: Phaser.GameObjects.Graphics;

    constructor() {
        super('Shop');
    }

    private stars(): number {
        return starCheese((this.registry.get('stars') as StarMap | undefined) ?? {});
    }

    create() {
        playMusic('menu');
        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(200, 0, 0, 0);
        addBackground(this, BG_SELECT);
        this.grid = [];
        this.card = [];
        this.cardButton = null;
        this.add.text(W / 2, 48, 'ЛАВКА', { fontFamily: DISPLAY, fontSize: '40px', color: GOLD_HEX }).setOrigin(0.5).setDepth(4).setLetterSpacing(6);
        createButton(this, 118, 48, 160, 40, '← зоны', () => this.scene.start('ZoneSelect'), { fontSize: 18, depth: 6 });
        addFrame(this, 'slot', W - 250, 48, 150, 44).setDepth(3);
        this.balance = this.add.text(W - 250, 47, '', { fontFamily: FONT, fontSize: '21px', color: GOLD_HEX, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);

        addFrame(this, 'card', GRID_X, PANEL_Y, GRID_W, PANEL_H).setDepth(2);
        createButton(this, GRID_X - 95, TAB_Y, 170, 38, 'Шапки', () => this.show('hats'), { fontSize: 17, depth: 6 });
        createButton(this, GRID_X + 95, TAB_Y, 170, 38, 'Окрас', () => this.show('furs'), { fontSize: 17, depth: 6 });
        this.tabMark = this.add.graphics().setDepth(7);
        addFrame(this, 'card', CARD_X, PANEL_Y, CARD_W, PANEL_H).setDepth(2);
        this.message = this.add.text(W / 2, H - 34, '', { fontFamily: FONT, fontSize: '16px', color: GOLD_HEX, align: 'center' }).setOrigin(0.5).setDepth(6);

        // Open on the hat being worn, else the cheapest one not owned yet.
        const owned = ownedHats();
        this.chosenHat = equippedHat() ?? HATS.find((hat) => !hat.supporter && !owned.includes(hat.id))?.id ?? 'cap';
        this.chosenFur = wornFur();
        onKey(this, 'ESC', () => this.scene.start('ZoneSelect'));
        this.show('hats');
        EventBus.emit('current-scene-ready', this);
    }

    private show(tab: Tab) {
        this.tab = tab;
        this.message.setText('');
        this.tabMark.clear();
        this.tabMark.fillStyle(GOLD, 1);
        this.tabMark.fillRoundedRect(GRID_X + (tab === 'hats' ? -95 : 95) - 64, TAB_Y + 21, 128, 4, 2);
        this.refresh();
    }

    /** Rebuilds the grid and the card for the open tab. */
    private refresh() {
        for (const object of this.grid) object.destroy();
        this.grid = [];
        const wallet = cheese(this.stars());
        this.balance.setText(`🧀 ${wallet}`);
        const keep = <T extends Phaser.GameObjects.GameObject>(object: T) => {
            this.grid.push(object);
            return object;
        };
        const fur = furTexture(this, wornFur());
        if (this.tab === 'hats') {
            keep(this.add.text(GRID_X, 178, 'Сыр даётся за звёзды, найденные подвохи и достижения', { fontFamily: FONT, fontSize: '14px', color: MUTED_HEX }).setOrigin(0.5).setDepth(4));
            const owned = ownedHats();
            const worn = equippedHat();
            HATS.forEach((hat, i) => {
                const { x, y } = tileAt(i, HATS.length);
                const rat = this.tile(keep, x, y, hat.name, status(hat, owned, worn), statusColor(hat, owned, worn, wallet), this.chosenHat === hat.id, fur, () => {
                    this.chosenHat = hat.id;
                });
                this.putHat(keep, rat, hat.id);
            });
            this.showHatCard(wallet, owned, worn);
            return;
        }
        keep(this.add.text(GRID_X, 178, 'Окрас покупается за сыр или даётся за достижение', { fontFamily: FONT, fontSize: '14px', color: MUTED_HEX }).setOrigin(0.5).setDepth(4));
        const worn = wornFur();
        FURS.forEach((item, i) => {
            const { x, y } = tileAt(i, FURS.length);
            const open = furOpen(item.id);
            const line = worn === item.id ? 'выбрана' : open ? 'есть' : `🧀 ${item.price ?? 0}`;
            const color = worn === item.id ? GOLD_HEX : open ? MUTED_HEX : wallet >= (item.price ?? 0) ? GOLD_HEX : NO_CHEESE_HEX;
            const rat = this.tile(keep, x, y, item.name, line, color, this.chosenFur === item.id, furTexture(this, item.id), () => {
                this.chosenFur = item.id;
            });
            if (!open) rat.setAlpha(0.75);
            const hat = equippedHat();
            if (hat) this.putHat(keep, rat, hat);
        });
        this.showFurCard(wallet);
    }

    /** One tile: frame, a rat, the name and a status line. Picking it shows it on the card. */
    private tile(
        keep: <T extends Phaser.GameObjects.GameObject>(object: T) => T,
        x: number, y: number, name: string, line: string, lineColor: string, picked: boolean, texture: string, pick: () => void,
    ): Phaser.GameObjects.Image {
        keep(addFrame(this, picked ? 'slot-active' : 'slot', x, y, TILE_W, TILE_H).setDepth(3));
        const rat = keep(this.add.image(x, y + 22, texture, 'rat-run-0').setScale(TILE_RAT).setOrigin(0.5, 1).setDepth(4));
        keep(this.add.text(x, y + 50, name, { fontFamily: FONT, fontSize: '16px', color: WHITE_HEX, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4));
        keep(this.add.text(x, y + 76, line, { fontFamily: FONT, fontSize: '15px', color: lineColor }).setOrigin(0.5).setDepth(4));
        const hit = keep(this.add.zone(x, y, TILE_W, TILE_H).setInteractive({ useHandCursor: true }).setDepth(6));
        hit.on('pointerup', () => {
            if (picked) return;
            pick();
            play('ui-select');
            this.message.setText('');
            this.refresh();
        });
        return rat;
    }

    /** The painted hat on a shop rat, placed as in the game (the code-drawn one if there is no picture). */
    private putHat(keep: <T extends Phaser.GameObjects.GameObject>(object: T) => T, rat: Phaser.GameObjects.Image, id: HatId) {
        if (this.textures.get(ATLAS).has(hatFrame(id))) {
            const hat = keep(this.add.image(0, 0, ATLAS, hatFrame(id)).setDepth(rat.depth + 0.5));
            placeHat(hat, rat, id);
            return;
        }
        const scale = rat.scaleX;
        drawHat(keep(this.add.graphics().setDepth(rat.depth + 0.5)), id, rat.x + bodyDx(scale), rat.y - bodyUp(scale), 1, hatK(scale));
    }

    private clearCard() {
        for (const object of this.card) object.destroy();
        this.card = [];
        this.cardButton?.destroy();
        this.cardButton = null;
    }

    private cardRat(texture: string, hat: HatId | null): Phaser.GameObjects.Image {
        const keep = <T extends Phaser.GameObjects.GameObject>(object: T) => {
            this.card.push(object);
            return object;
        };
        const rat = keep(this.add.image(CARD_X + 8, 290, texture, 'rat-run-0').setScale(CARD_RAT).setOrigin(0.5, 1).setDepth(4));
        if (hat) this.putHat(keep, rat, hat);
        return rat;
    }

    /** The hat card: the hat on a big rat, its power, its price and what to do. */
    private showHatCard(wallet: number, owned: HatId[], worn: HatId | null) {
        this.clearCard();
        const keep = <T extends Phaser.GameObjects.GameObject>(object: T) => {
            this.card.push(object);
            return object;
        };
        const hat = HATS.find((item) => item.id === this.chosenHat) ?? HATS[0];
        keep(this.add.text(CARD_X, 140, hat.name, { fontFamily: DISPLAY, fontSize: '28px', color: GOLD_HEX }).setOrigin(0.5).setDepth(4));
        this.cardRat(furTexture(this, wornFur()), hat.id);
        keep(this.add.text(CARD_X, 332, 'СПОСОБНОСТЬ', { fontFamily: FONT, fontSize: '14px', color: MUTED_HEX, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4).setLetterSpacing(3));
        if (hat.supporter) {
            keep(this.add.text(CARD_X, 362, hat.power, { fontFamily: FONT, fontSize: '20px', color: WHITE_HEX, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4));
            keep(this.add.text(CARD_X, 400, 'Набор поддержки:', { fontFamily: FONT, fontSize: '15px', color: MUTED_HEX }).setOrigin(0.5).setDepth(4));
            SUPPORTER_PERKS.forEach((perk, i) => {
                keep(this.add.text(CARD_X - CARD_W / 2 + 36, 424 + i * 34, `★  ${perk}`, {
                    fontFamily: FONT, fontSize: '15px', color: WHITE_HEX, wordWrap: { width: CARD_W - 72 },
                }).setDepth(4));
            });
            const supporter = isSupporter();
            this.cardButton = createButton(this, CARD_X, 586, 280, 50, supporter ? 'Спасибо! Набор ваш' : 'Поддержать', () => this.support(), {
                fontSize: 21, fill: !supporter, font: DISPLAY, depth: 6,
            });
            return;
        }
        keep(this.add.text(CARD_X, 370, hat.power, {
            fontFamily: FONT, fontSize: '22px', color: WHITE_HEX, fontStyle: 'bold', align: 'center', wordWrap: { width: CARD_W - 60 },
        }).setOrigin(0.5).setDepth(4));
        keep(this.add.text(CARD_X, 470, status(hat, owned, worn), {
            fontFamily: FONT, fontSize: '24px', color: statusColor(hat, owned, worn, wallet), fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(4));
        const has = owned.includes(hat.id);
        const label = worn === hat.id ? 'Снять' : has ? 'Надеть' : 'Купить';
        this.cardButton = createButton(this, CARD_X, 560, 240, 50, label, () => this.pressHat(hat.id), {
            fontSize: 21, fill: !has && wallet >= hat.price, font: DISPLAY, depth: 6,
        });
    }

    /** The colour card: a big rat in it, wearing the worn hat, how to get it and a button to buy or choose it. */
    private showFurCard(wallet: number) {
        this.clearCard();
        const keep = <T extends Phaser.GameObjects.GameObject>(object: T) => {
            this.card.push(object);
            return object;
        };
        const fur = FURS.find((item) => item.id === this.chosenFur) ?? FURS[0];
        const open = furOpen(fur.id);
        keep(this.add.text(CARD_X, 140, fur.name, { fontFamily: DISPLAY, fontSize: '28px', color: GOLD_HEX }).setOrigin(0.5).setDepth(4));
        this.cardRat(furTexture(this, fur.id), equippedHat()).setAlpha(open ? 1 : 0.6);
        keep(this.add.text(CARD_X, 332, 'КАК ПОЛУЧИТЬ', { fontFamily: FONT, fontSize: '14px', color: MUTED_HEX, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4).setLetterSpacing(3));
        const feat = ACHIEVEMENTS.find((a) => a.id === fur.achievement);
        keep(this.add.text(CARD_X, 372, feat ? `Купить или получить за «${feat.name}»` : 'Есть с самого начала', {
            fontFamily: FONT, fontSize: '20px', color: WHITE_HEX, fontStyle: 'bold', align: 'center', wordWrap: { width: CARD_W - 60 },
        }).setOrigin(0.5).setDepth(4));
        if (feat) keep(this.add.text(CARD_X, 408, feat.text, { fontFamily: FONT, fontSize: '15px', color: MUTED_HEX }).setOrigin(0.5).setDepth(4));
        const worn = wornFur() === fur.id;
        const price = fur.price ?? 0;
        keep(this.add.text(CARD_X, 470, worn ? 'выбрана' : open ? 'есть' : `🧀 ${price}`, {
            fontFamily: FONT, fontSize: '24px', color: worn ? GOLD_HEX : open ? MUTED_HEX : wallet >= price ? GOLD_HEX : NO_CHEESE_HEX, fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(4));
        if (worn) return;
        if (!open) {
            this.cardButton = createButton(this, CARD_X, 560, 240, 50, 'Купить', () => {
                if (buyFur(fur.id, this.stars())) {
                    this.message.setText(`«${fur.name}» ваша${this.collectionNote()}`);
                    play('win');
                } else {
                    this.message.setText(`Не хватает сыра: нужно ${price}, есть ${cheese(this.stars())}`);
                    play('ui-back');
                }
                this.refresh();
            }, { fontSize: 21, fill: wallet >= price, font: DISPLAY, depth: 6 });
            return;
        }
        this.cardButton = createButton(this, CARD_X, 560, 240, 50, 'Выбрать', () => {
            wearFur(fur.id);
            play('ui-select');
            this.refresh();
        }, { fontSize: 21, fill: true, font: DISPLAY, depth: 6 });
    }

    private pressHat(id: HatId) {
        const hat = HATS.find((item) => item.id === id);
        if (!hat) return;
        const owned = ownedHats().includes(id);
        if (equippedHat() === id) {
            wearHat(null);
            play('ui-back');
        } else if (owned) {
            wearHat(id);
            play('ui-select');
        } else if (buyHat(id, this.stars())) {
            this.message.setText(`«${hat.name}» ваша: ${hat.power.toLowerCase()}${this.collectionNote()}`);
            play('win');
        } else {
            this.message.setText(`Не хватает сыра: нужно ${hat.price}, есть ${cheese(this.stars())}`);
            play('ui-back');
        }
        this.refresh();
    }

    /** The collection rewards a purchase has just won, as a note for the message. */
    private collectionNote(): string {
        const stars = (this.registry.get('stars') as StarMap | undefined) ?? {};
        const fresh = checkAchievements(stars, () => false);
        if (fresh.length === 0) return '';
        return ` · достижение «${fresh.map((a) => a.name).join('», «')}»: 🧀 +${fresh.reduce((s, a) => s + a.reward, 0)}`;
    }

    private support() {
        if (isSupporter()) return;
        play('ui-select');
        // On Yandex Games the pack is bought through the platform; elsewhere there is no payment.
        if (!onYandex()) {
            this.message.setText('Оплата появится в версии для магазина');
            return;
        }
        void buySupporter().then((paid) => {
            if (!this.scene.isActive()) return;
            if (paid) grantSupporter();
            this.message.setText(paid ? 'Спасибо за поддержку!' : 'Покупка не прошла');
            this.refresh();
        });
    }
}

/** Where tile `i` of `count` sits: up to four in the first row, the rest centred in the second. */
function tileAt(i: number, count: number): { x: number; y: number } {
    const row = i < 4 ? 0 : 1;
    const inRow = row === 0 ? Math.min(4, count) : count - 4;
    const col = row === 0 ? i : i - 4;
    return { x: GRID_X + (col - (inRow - 1) / 2) * TILE_GAP, y: ROW_Y[row] };
}

function status(hat: Hat, owned: HatId[], worn: HatId | null): string {
    if (worn === hat.id) return 'надета';
    if (owned.includes(hat.id)) return 'есть';
    if (hat.supporter) return 'набор поддержки';
    return `🧀 ${hat.price}`;
}

function statusColor(hat: Hat, owned: HatId[], worn: HatId | null, wallet: number): string {
    if (worn === hat.id) return GOLD_HEX;
    if (owned.includes(hat.id) || hat.supporter) return MUTED_HEX;
    return wallet >= hat.price ? GOLD_HEX : NO_CHEESE_HEX;
}
