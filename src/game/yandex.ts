/**
 * Yandex Games. When the game runs on the platform this talks to its SDK; anywhere else (local
 * play, another host) every call quietly does nothing, so the game never depends on it.
 *
 * - startPlatform(): before the game boots. Loads /sdk.js (not on localhost), YaGames.init(),
 *   the player and their cloud save, merged into localStorage before the game reads it, and the
 *   supporter pack if it was bought before.
 * - gameReady(): LoadingAPI.ready(), once the main menu can be used.
 * - gameplay(on): GameplayAPI.start() / stop() while a level is being played.
 * - betweenLevels(): a fullscreen ad at a pause between levels; the platform decides how often.
 * - game_api_pause / game_api_resume, ads and a hidden tab hold the sound and the game loop.
 * - saveToCloud(): progress and wallet go to the player's cloud save after each change.
 * - buySupporter(): the supporter pack through the platform's payments (product id SUPPORTER_ID).
 *
 * Docs: https://yandex.ru/dev/games/doc/ru/sdk/sdk-about
 */
import type * as Phaser from 'phaser';
import { holdAudio } from './sfx';

/** The in-app purchase to create in the Yandex Games console (Покупки): the supporter pack. */
export const SUPPORTER_ID = 'supporter';

/** localStorage keys kept in the cloud save: stars and the wallet (cheese, hats, achievements). */
const PROGRESS_KEY = 'rats.progress.v2';
const WALLET_KEY = 'rats.wallet.v1';
const CLOUD_KEYS = [PROGRESS_KEY, WALLET_KEY];
/** Cloud writes are limited (100 in 5 minutes): changes in quick succession go as one. */
const SAVE_DELAY_MS = 2500;
/** If the SDK does not answer in this long, the game starts without it. */
const INIT_TIMEOUT_MS = 5000;

interface Purchase { productID: string; purchaseToken: string }
interface Player {
    getData(keys?: string[]): Promise<Record<string, unknown>>;
    setData(data: Record<string, unknown>, flush?: boolean): Promise<void>;
}
interface Sdk {
    features: {
        LoadingAPI?: { ready(): void };
        GameplayAPI?: { start(): void; stop(): void };
    };
    adv: {
        showFullscreenAdv(options: { callbacks: { onOpen?(): void; onClose?(wasShown: boolean): void; onError?(error: unknown): void } }): void;
    };
    getPlayer(): Promise<Player>;
    getPayments(): Promise<{ purchase(options: { id: string }): Promise<Purchase>; getPurchases(): Promise<Purchase[]> }>;
    on(event: string, callback: () => void): void;
}
declare global {
    interface Window { YaGames?: { init(): Promise<Sdk> } }
}

let sdk: Sdk | null = null;
let player: Player | null = null;
let game: Phaser.Game | null = null;
let playing = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
/** Called when a purchase made on another visit is restored (the supporter pack). */
let onSupporter: (() => void) | null = null;

/** True when the game runs on Yandex Games with the SDK up. */
export function onYandex(): boolean {
    return sdk !== null;
}

function localHost(): boolean {
    return ['localhost', '127.0.0.1', '[::1]', ''].includes(window.location.hostname) || window.location.hostname.endsWith('.localhost');
}

function loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`no ${src}`));
        document.head.appendChild(script);
    });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
    return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/**
 * Connects to Yandex Games if the game runs there. Resolves either way, in a few seconds at most;
 * `restoreSupporter` grants the supporter pack when the player has bought it before.
 */
export async function startPlatform(restoreSupporter: () => void): Promise<void> {
    onSupporter = restoreSupporter;
    document.addEventListener('visibilitychange', () => holdAudio('hidden', document.hidden));
    if (localHost() && !new URLSearchParams(window.location.search).has('yandex')) return;
    try {
        if (!window.YaGames) await loadScript('/sdk.js');
        const ready = await withTimeout(window.YaGames!.init(), INIT_TIMEOUT_MS);
        if (!ready) return;
        sdk = ready;
        sdk.on('game_api_pause', () => hold('platform', true));
        sdk.on('game_api_resume', () => hold('platform', false));
    } catch {
        // Not on Yandex Games, or the SDK failed: the game runs on its own.
        sdk = null;
        return;
    }
    // The cloud save is written only once it has been read: a save that failed to load is never
    // overwritten with this device's (maybe empty) progress.
    try {
        const found = await withTimeout(sdk.getPlayer(), INIT_TIMEOUT_MS);
        const loaded = found ? await withTimeout(loadCloud(found).then(() => true), INIT_TIMEOUT_MS) : null;
        player = loaded ? found : null;
        if (player) saveToCloud();
    } catch {
        player = null;
    }
    void restorePurchases();
}

/** The game, so the platform can pause its loop during ads and pauses. */
export function attachGame(next: Phaser.Game) {
    game = next;
}

const holds = new Set<string>();

/** Something outside the game (an ad, the platform's pause) stops sound and play until it lets go. */
function hold(reason: string, on: boolean) {
    if (on) holds.add(reason);
    else holds.delete(reason);
    holdAudio(reason, on);
    if (!game) return;
    if (holds.size > 0) game.loop.sleep();
    else game.loop.wake();
    if (playing) {
        if (holds.size > 0) sdk?.features.GameplayAPI?.stop();
        else sdk?.features.GameplayAPI?.start();
    }
}

/** The game has loaded and the player can start: the platform takes its loading screen away. */
let readySent = false;
export function gameReady() {
    if (readySent) return;
    readySent = true;
    sdk?.features.LoadingAPI?.ready();
}

/** A level is being played (true) or not (false): menus, results and pauses are not play. */
export function gameplay(on: boolean) {
    if (playing === on) return;
    playing = on;
    if (holds.size > 0) return;
    if (on) sdk?.features.GameplayAPI?.start();
    else sdk?.features.GameplayAPI?.stop();
}

/**
 * A fullscreen ad at a pause between levels (after a result, before the next level). The game
 * and its sound wait while it shows; `done` runs when it is over, or at once when there is none.
 */
export function betweenLevels(done: () => void) {
    if (!sdk) {
        done();
        return;
    }
    let finished = false;
    const finish = () => {
        if (finished) return;
        finished = true;
        hold('ad', false);
        done();
    };
    try {
        sdk.adv.showFullscreenAdv({
            callbacks: {
                onOpen: () => hold('ad', true),
                onClose: () => finish(),
                onError: () => finish(),
            },
        });
    } catch {
        finish();
    }
}

/** Progress or wallet changed: send them to the cloud save shortly (a few changes go as one). */
export function saveToCloud() {
    if (!player) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        saveTimer = null;
        const data: Record<string, string> = {};
        for (const key of CLOUD_KEYS) {
            const value = localStorage.getItem(key);
            if (value !== null) data[key] = value;
        }
        void player?.setData(data, true).catch(() => undefined);
    }, SAVE_DELAY_MS);
}

/**
 * The cloud save comes first on a new device; where both exist they are merged: the best stars of
 * each level, and the wallet that has come further.
 */
async function loadCloud(from: Player) {
    const cloud = await from.getData(CLOUD_KEYS);
    for (const key of CLOUD_KEYS) {
        const remote = typeof cloud[key] === 'string' ? (cloud[key] as string) : null;
        const local = localStorage.getItem(key);
        if (remote === null) continue;
        if (local === null) {
            localStorage.setItem(key, remote);
            continue;
        }
        localStorage.setItem(key, key === PROGRESS_KEY ? mergeStars(local, remote) : richerWallet(local, remote));
    }
}

function parse(text: string): Record<string, unknown> {
    try {
        const value: unknown = JSON.parse(text);
        return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
    } catch {
        return {};
    }
}

function mergeStars(a: string, b: string): string {
    const merged: Record<string, number> = {};
    for (const side of [parse(a), parse(b)]) {
        for (const [id, value] of Object.entries(side)) {
            if (typeof value === 'number') merged[id] = Math.max(merged[id] ?? 0, value);
        }
    }
    return JSON.stringify(merged);
}

function richerWallet(a: string, b: string): string {
    const score = (text: string) => {
        const w = parse(text);
        const count = (key: string) => (Array.isArray(w[key]) ? (w[key] as unknown[]).length : 0);
        const num = (key: string) => (typeof w[key] === 'number' ? (w[key] as number) : 0);
        return count('achieved') * 1000 + count('found') * 100 + count('owned') * 50 + num('spent') + num('bonus') + num('saved');
    };
    return score(b) > score(a) ? b : a;
}

/** The supporter pack bought on an earlier visit or another device is given back. */
async function restorePurchases() {
    if (!sdk) return;
    try {
        const payments = await sdk.getPayments();
        const bought = await payments.getPurchases();
        if (bought.some((item) => item.productID === SUPPORTER_ID)) onSupporter?.();
    } catch {
        // Purchases are not switched on for this game: nothing to restore.
    }
}

/** Buys the supporter pack. Resolves true once it is paid for; false if cancelled or unavailable. */
export async function buySupporter(): Promise<boolean> {
    if (!sdk) return false;
    try {
        hold('purchase', true);
        const payments = await sdk.getPayments();
        const purchase = await payments.purchase({ id: SUPPORTER_ID });
        return purchase.productID === SUPPORTER_ID;
    } catch {
        return false;
    } finally {
        hold('purchase', false);
    }
}
