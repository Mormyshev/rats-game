<<<<<<< HEAD
let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
    try {
        if (!ctx) ctx = new AudioContext();
        if (ctx.state === 'suspended') void ctx.resume();
        return ctx;
    } catch {
        return null;
    }
}

export function tone(freq: number, dur = 0.08, type: OscillatorType = 'triangle', gain = 0.03) {
    const context = ac();
    if (!context) return;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, context.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + dur);
    osc.connect(amp);
    amp.connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + dur);
}

export function chime(notes: number[]) {
    notes.forEach((freq, index) => {
        window.setTimeout(() => tone(freq, 0.14, 'triangle', 0.035), index * 90);
    });
}
=======
/**
 * Sound for the whole game. Every action is a soft marimba note in C major pentatonic,
 * so building a trap and saving rats turns into a little tune. A short room echo ties the
 * notes to the quiet cricket loop (public/assets/sfx/night.ogg, CC0). A spring throws a rat
 * with a short recorded jump and a fan with a synthesized gust; a lost rat squeaks (both
 * recordings CC0, see CREDITS.txt). The mute switch is remembered by the player's browser.
 *
 * Music (public/assets/music, made for the game): one quiet looping track per place, and a short
 * jingle on a win. Two volume sliders (the sound panel): «Звуки» for every sound, the crickets
 * included, and «Музыка» for the music and the win jingle. Both are remembered by the browser.
 */

export type Sfx =
    | 'ui-click'
    | 'ui-back'
    | 'ui-select'
    | 'menu-play'
    | 'place-wood'
    | 'place-ladder'
    | 'place-light'
    | 'flip'
    | 'remove'
    | 'start'
    | 'speed'
    | 'hint'
    | 'saved'
    | 'slab'
    | 'fall'
    | 'win'
    | 'lose'
    | 'tick'
    | 'save'
    | 'squeak'
    | 'spring'
    | 'fan';

const MASTER = 0.7;
const ECHO = 0.3;
/** The crickets: only just there, under the sounds. */
const AMBIENCE = 0.06;
const SOUND_LEVEL_KEY = 'rats.volume.sound';
const MUSIC_LEVEL_KEY = 'rats.volume.music';
const MUTE_KEY = 'rats.sound.muted';
const NIGHT_URL = `${import.meta.env.BASE_URL}assets/sfx/night.ogg`;
const SQUEAK_URL = `${import.meta.env.BASE_URL}assets/sfx/squeak.ogg`;
const SQUEAK_VOLUME = 0.55;
const SPRING_URL = `${import.meta.env.BASE_URL}assets/sfx/spring.ogg`;
/** Brings the jump sample to the loudness the player picked it at. */
const SPRING_VOLUME = 0.31;
/**
 * The pieces' own recorded sounds (Kenney's CC0 impact sounds):
 * the catapult's knock, straw for hay, a plank, the hourglass glass, the gate, paws on a ladder.
 */
const PIECE_SAMPLES = ['catapult', 'hay-1', 'hay-2', 'plank', 'hourglass', 'gate', 'ladder-1', 'ladder-2', 'ladder-3'] as const;
type PieceSample = (typeof PIECE_SAMPLES)[number];
const pieceBuffers = new Map<PieceSample, AudioBuffer>();

/** C major pentatonic steps above the root: any two of them sound good together. */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
/** Middle C, the root of the marimba. */
const ROOT = 60;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** What is holding the sound right now: a hidden tab, an ad, the platform's pause. */
const audioHolds = new Set<string>();
let fx: GainNode | null = null;
let ambienceGain: GainNode | null = null;
let ambience: AudioBufferSourceNode | null = null;
let night: AudioBuffer | null = null;
let squeak: AudioBuffer | null = null;
let jump: AudioBuffer | null = null;
let muted = readMuted();
let soundLevel = readLevel(SOUND_LEVEL_KEY, 1);
let loading: Promise<void> | null = null;

function readMuted(): boolean {
    try {
        return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
        return false;
    }
}

/** A noise tail that fades out: a small, soft room. */
function roomImpulse(context: AudioContext, seconds: number, decay: number): AudioBuffer {
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
    }
    return buffer;
}

function audio(): AudioContext | null {
    if (ctx) return ctx;
    try {
        ctx = new AudioContext();
    } catch {
        return null;
    }
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.ratio.value = 4;
    limiter.connect(ctx.destination);

    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;
    master.connect(limiter);

    // Notes go into `fx`, which feeds both the dry signal and the echo.
    fx = ctx.createGain();
    fx.gain.value = soundLevel;
    fx.connect(master);
    const room = ctx.createConvolver();
    room.buffer = roomImpulse(ctx, 2, 3);
    const wet = ctx.createGain();
    wet.gain.value = ECHO;
    fx.connect(room);
    room.connect(wet);
    wet.connect(master);

    ambienceGain = ctx.createGain();
    ambienceGain.gain.value = AMBIENCE * soundLevel;
    ambienceGain.connect(master);
    return ctx;
}

function fetchSample(context: AudioContext, url: string): Promise<AudioBuffer | null> {
    return fetch(url)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(url))))
        .then((data) => context.decodeAudioData(data))
        .catch(() => null);
}

/** Fetch the cricket loop and the recorded sounds, and listen for the first click. Safe to call more than once. */
export function loadSounds(): Promise<void> {
    if (loading) return loading;
    const context = audio();
    if (!context) return Promise.resolve();
    window.addEventListener('pointerdown', unlockAudio, true);
    window.addEventListener('keydown', unlockAudio, true);
    // The menu music and the win jingle load alongside, without holding up the crickets.
    void trackBuffer(context, 'menu');
    void trackBuffer(context, 'win');
    for (const name of PIECE_SAMPLES) {
        void fetchSample(context, `${import.meta.env.BASE_URL}assets/sfx/${name}.ogg`).then((buffer) => buffer && pieceBuffers.set(name, buffer));
    }
    loading = Promise.all([
        fetchSample(context, NIGHT_URL),
        fetchSample(context, SQUEAK_URL),
        fetchSample(context, SPRING_URL),
    ]).then(([loop, cry, boing]) => {
        night = loop;
        squeak = cry;
        jump = boing;
        startAmbience();
    });
    return loading;
}

/**
 * A recorded sound into the echo, with a touch of pitch spread so two in a row do not
 * sound copied. `fade` seconds at the end are faded out.
 */
function playSample(buffer: AudioBuffer | null, volume: number, fade = 0, pitch = 1, at = 0) {
    if (muted || !buffer) return;
    const context = audio();
    if (!context || !fx) return;
    if (context.state === 'suspended' && audioHolds.size === 0) void context.resume();
    const t = context.currentTime + 0.005 + at;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const rate = pitch * (0.96 + Math.random() * 0.08);
    source.playbackRate.value = rate;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, t);
    if (fade > 0) {
        const end = t + buffer.duration / rate;
        gain.gain.setValueAtTime(volume, end - fade);
        gain.gain.linearRampToValueAtTime(0, end);
    }
    source.connect(gain);
    gain.connect(fx);
    source.start(t);
}

let pieceNoise: AudioBuffer | null = null;

/** Filtered noise with an envelope (seconds): the stuff of whooshes, rustles, sniffs and sand. */
function hiss(
    context: AudioContext, out: AudioNode, t0: number,
    { at = 0, type = 'bandpass' as BiquadFilterType, f = 1500, f2 = 0, q = 1, a = 0.01, hold = 0, d = 0.2, g = 0.4 },
) {
    if (!pieceNoise) {
        pieceNoise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const data = pieceNoise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = t0 + at;
    const end = t + a + hold + d;
    const source = context.createBufferSource();
    source.buffer = pieceNoise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, t);
    if (f2) filter.frequency.exponentialRampToValueAtTime(f2, end);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(g, t + a);
    gain.gain.setValueAtTime(g, t + a + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    source.start(t, Math.random());
    source.stop(end + 0.05);
}

/** A short sine ring: the umbrella's spokes. */
function ring(context: AudioContext, out: AudioNode, t: number, f: number, d: number, g: number) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(g, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + d + 0.05);
}

/** Moments of the pieces, each with its own sound. */
export type PieceSound = 'catapult' | 'umbrella-open' | 'umbrella-fold' | 'hay' | 'plank' | 'hourglass' | 'cheese' | 'lantern' | 'gate' | 'ladder' | 'chain';
let ladderStep = 0;
/** How often each piece sound has played, for checks (like musicNow). */
const pieceHeard = new Map<PieceSound, number>();
export function pieceSoundsHeard(): Record<string, number> {
    return Object.fromEntries(pieceHeard);
}

export function playPiece(name: PieceSound) {
    pieceHeard.set(name, (pieceHeard.get(name) ?? 0) + 1);
    if (muted) return;
    const context = audio();
    const out = fx;
    if (!context || !out) return;
    if (context.state === 'suspended' && audioHolds.size === 0) void context.resume();
    const t = context.currentTime + 0.005;
    const sample = (key: PieceSample, volume: number, pitch = 1, at = 0) => playSample(pieceBuffers.get(key) ?? null, volume, 0, pitch, at);
    switch (name) {
        case 'catapult':
            // A wooden knock as the arm strikes, and the rat whistling away.
            sample('catapult', 0.55, 1.1);
            hiss(context, out, t, { at: 0.03, f: 500, f2: 2600, q: 1.4, a: 0.05, d: 0.28, g: 0.22 });
            return;
        case 'umbrella-open':
            // The canopy whooshes open and its spokes ring.
            hiss(context, out, t, { type: 'highpass', f: 900, f2: 3200, a: 0.06, d: 0.16, g: 0.16 });
            ring(context, out, t + 0.14, 2400, 0.25, 0.05);
            ring(context, out, t + 0.16, 3150, 0.2, 0.04);
            return;
        case 'umbrella-fold':
            hiss(context, out, t, { type: 'lowpass', f: 1000, f2: 400, a: 0.02, d: 0.14, g: 0.16 });
            return;
        case 'hay':
            sample('hay-1', 0.55, 0.8);
            sample('hay-2', 0.4, 0.9, 0.06);
            return;
        case 'plank':
            sample('plank', 0.55, 1.15);
            return;
        case 'hourglass':
            // The glass clinks as it turns, then the sand runs.
            sample('hourglass', 0.4, 1.2);
            hiss(context, out, t, { at: 0.08, type: 'highpass', f: 5000, a: 0.08, hold: 0.55, d: 0.3, g: 0.05 });
            return;
        case 'cheese':
            // Two sniffs, then three crunches as the nibbling starts.
            hiss(context, out, t, { f: 1500, f2: 2400, q: 1.5, a: 0.02, d: 0.06, g: 0.15 });
            hiss(context, out, t, { at: 0.12, f: 1500, f2: 2600, q: 1.5, a: 0.02, d: 0.06, g: 0.15 });
            for (let i = 0; i < 3; i++) hiss(context, out, t, { at: 0.35 + i * 0.09, f: 2800, q: 1.2, a: 0.002, d: 0.05, g: 0.3 });
            return;
        case 'lantern':
            // The wick catches: a soft flare and a few crackles.
            hiss(context, out, t, { type: 'lowpass', f: 300, f2: 1600, a: 0.02, d: 0.25, g: 0.3 });
            for (let i = 0; i < 5; i++) hiss(context, out, t, { at: 0.1 + Math.random() * 0.3, f: 3000 + Math.random() * 3000, q: 3, a: 0.001, d: 0.01, g: 0.12 });
            return;
        case 'gate':
            sample('gate', 0.55, 1.05);
            return;
        case 'chain':
            // An iron link bursts as a falling wall drops: a sharp crack and a short ring.
            hiss(context, out, t, { type: 'highpass', f: 2500, a: 0.001, d: 0.05, g: 0.3 });
            ring(context, out, t, 1900, 0.35, 0.05);
            ring(context, out, t + 0.006, 2870, 0.25, 0.035);
            return;
        case 'ladder':
            ladderStep = (ladderStep + 1) % 3;
            sample(`ladder-${ladderStep + 1}` as PieceSample, 0.28, 1.5);
            return;
    }
}

/** A gust from a fan: noise through a band filter that sweeps up, swelling and fading. */
function gust(context: AudioContext, out: AudioNode, t: number) {
    const rate = 0.96 + Math.random() * 0.08;
    const length = Math.floor(context.sampleRate * 0.45);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(500 * rate, t);
    band.frequency.exponentialRampToValueAtTime(2200 * rate, t + 0.18);
    band.frequency.exponentialRampToValueAtTime(900 * rate, t + 0.42);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    source.connect(band);
    band.connect(gain);
    gain.connect(out);
    source.start(t);
}

/**
 * Paw steps: a claw tick, a few milliseconds of noise through a high band (pick 6 on the
 * footstep page). Kept barely audible, because rats patter all through a run: each step
 * varies by ±1 semitone and ±2 dB, and no more than four sound at once.
 */
const STEP_VOLUME = 0.07;
const STEP_VOICES = 4;
let stepNoise: AudioBuffer | null = null;
let stepEnds: number[] = [];

export function playStep(pan = 0) {
    if (muted) return;
    const context = audio();
    if (!context || !fx || context.state !== 'running') return;
    const t = context.currentTime + 0.003;
    stepEnds = stepEnds.filter((end) => end > t);
    if (stepEnds.length >= STEP_VOICES) return;
    stepEnds.push(t + 0.02);
    if (!stepNoise) {
        stepNoise = context.createBuffer(1, Math.floor(context.sampleRate * 0.05), context.sampleRate);
        const data = stepNoise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const pitch = 2 ** ((Math.random() * 2 - 1) / 12);
    const level = STEP_VOLUME * 10 ** ((Math.random() * 4 - 2) / 20);
    const source = context.createBufferSource();
    source.buffer = stepNoise;
    source.playbackRate.value = pitch;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 2.2;
    band.frequency.value = (4200 + Math.random() * 1800) * pitch;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);
    const panner = context.createStereoPanner();
    panner.pan.value = Math.max(-0.6, Math.min(0.6, pan));
    source.connect(band);
    band.connect(gain);
    gain.connect(panner);
    panner.connect(fx);
    source.start(t, Math.random() * 0.02);
    source.stop(t + 0.02);
}

function playGust() {
    if (muted) return;
    const context = audio();
    if (!context || !fx) return;
    if (context.state === 'suspended' && audioHolds.size === 0) void context.resume();
    gust(context, fx, context.currentTime + 0.005);
}

/**
 * Stops all sound while something outside the game holds it (`on`), and lets it play again once
 * nothing does. The whole audio graph is suspended, so music, crickets and notes stop together.
 */
export function holdAudio(reason: string, on: boolean) {
    if (on) audioHolds.add(reason);
    else audioHolds.delete(reason);
    const context = ctx;
    if (!context) return;
    if (audioHolds.size > 0) void context.suspend().catch(() => undefined);
    else unlockAudio();
}

/** Browsers keep audio silent until the first click or key press; this wakes it up. */
export function unlockAudio() {
    const context = audio();
    if (!context) return;
    if (audioHolds.size > 0) {
        void context.suspend().catch(() => undefined);
        return;
    }
    if (context.state === 'suspended') {
        void context.resume().then(() => {
            startAmbience();
            resumeMusic();
        }).catch(() => undefined);
    }
    startAmbience();
    resumeMusic();
}

export type Track = 'menu' | 'yard' | 'cellar' | 'trials';

const MUSIC_URL = (name: string) => `${import.meta.env.BASE_URL}assets/music/${name}.mp3`;
/** Under the marimba notes and the footsteps. */
const MUSIC_VOLUME = 0.28;
/** Each track ends on its own short fade, so the next round starts this many seconds before the end. */
const LOOP_OVERLAP = 1.6;
/** Changing places: the old track fades out while the new one fades in. */
const SWITCH_FADE = 1.4;
const JINGLE_VOLUME = 0.55;
/** The music dips to this share while the win jingle plays. */
const DUCK = 0.22;

let musicGain: GainNode | null = null;
// An earlier build had a music on/off switch; "off" carries over as a silent slider.
let musicLevel = readLevel(MUSIC_LEVEL_KEY, readFlag('rats.music.off') ? 0 : 1);
const trackLoads = new Map<string, Promise<AudioBuffer | null>>();
let wantedTrack: Track | null = null;
let playing: { name: Track; out: GainNode; buffer: AudioBuffer; next: number; rounds: number; sources: AudioBufferSourceNode[] } | null = null;
let pump: number | null = null;

function readFlag(key: string): boolean {
    try {
        return localStorage.getItem(key) === '1';
    } catch {
        return false;
    }
}

function readLevel(key: string, fallback: number): number {
    try {
        const value = Number(localStorage.getItem(key));
        return localStorage.getItem(key) !== null && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
    } catch {
        return fallback;
    }
}

function saveLevel(key: string, value: number) {
    try {
        localStorage.setItem(key, value.toFixed(2));
    } catch {
        // Private mode: the slider still works for this visit.
    }
}

function rampTo(param: AudioParam, value: number, seconds = 0.08) {
    if (!ctx) return;
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value, ctx.currentTime, seconds);
}

/** Both sliders, 0..1. */
export function volumes(): { sound: number; music: number } {
    return { sound: soundLevel, music: musicLevel };
}

/** «Звуки»: every sound effect, the footsteps and the crickets. */
export function setSoundLevel(value: number) {
    soundLevel = Math.max(0, Math.min(1, value));
    saveLevel(SOUND_LEVEL_KEY, soundLevel);
    audio();
    if (fx) rampTo(fx.gain, soundLevel);
    if (ambienceGain) rampTo(ambienceGain.gain, AMBIENCE * soundLevel);
}

/** «Музыка»: the music and the win jingle. */
export function setMusicLevel(value: number) {
    musicLevel = Math.max(0, Math.min(1, value));
    saveLevel(MUSIC_LEVEL_KEY, musicLevel);
    const context = audio();
    if (context) {
        const bus = musicOut(context);
        if (bus) rampTo(bus.gain, MUSIC_VOLUME * musicLevel);
    }
    if (musicLevel > 0) unlockAudio();
}

function musicOut(context: AudioContext): GainNode | null {
    if (!master) return null;
    if (!musicGain) {
        musicGain = context.createGain();
        musicGain.gain.value = MUSIC_VOLUME * musicLevel;
        musicGain.connect(master);
    }
    return musicGain;
}

function trackBuffer(context: AudioContext, name: string): Promise<AudioBuffer | null> {
    let load = trackLoads.get(name);
    if (!load) {
        load = fetchSample(context, MUSIC_URL(name));
        trackLoads.set(name, load);
    }
    return load;
}

/** The track for this place; nothing changes if it is already playing. */
export function playMusic(name: Track) {
    wantedTrack = name;
    const context = audio();
    if (!context || playing?.name === name) return;
    void trackBuffer(context, name).then((buffer) => {
        if (buffer && wantedTrack === name) startTrack(context, name, buffer);
    });
}

function resumeMusic() {
    if (wantedTrack && !playing) playMusic(wantedTrack);
}

function startTrack(context: AudioContext, name: Track, buffer: AudioBuffer) {
    if (playing?.name === name || context.state !== 'running') return;
    const bus = musicOut(context);
    if (!bus) return;
    stopTrack(SWITCH_FADE);
    const out = context.createGain();
    const t = context.currentTime + 0.05;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(1, t + SWITCH_FADE);
    out.connect(bus);
    playing = { name, out, buffer, next: t, rounds: 0, sources: [] };
    scheduleRounds(context);
    if (pump === null) pump = window.setInterval(() => ctx && scheduleRounds(ctx), 500);
}

/** Queues the next rounds two seconds ahead; each new round starts under the last one's fade. */
function scheduleRounds(context: AudioContext) {
    const p = playing;
    if (!p) return;
    while (p.next < context.currentTime + 2) {
        const source = context.createBufferSource();
        source.buffer = p.buffer;
        const gain = context.createGain();
        if (p.rounds === 0) {
            gain.gain.setValueAtTime(1, p.next);
        } else {
            gain.gain.setValueAtTime(0, p.next);
            gain.gain.linearRampToValueAtTime(1, p.next + 0.35);
        }
        source.connect(gain);
        gain.connect(p.out);
        source.start(p.next);
        source.onended = () => {
            gain.disconnect();
            p.sources = p.sources.filter((item) => item !== source);
        };
        p.sources.push(source);
        p.next += p.buffer.duration - LOOP_OVERLAP;
        p.rounds++;
    }
}

function stopTrack(fade: number) {
    const p = playing;
    if (!p || !ctx) return;
    playing = null;
    const t = ctx.currentTime;
    p.out.gain.cancelScheduledValues(t);
    p.out.gain.setValueAtTime(p.out.gain.value, t);
    p.out.gain.linearRampToValueAtTime(0, t + fade);
    for (const source of p.sources) {
        try {
            source.stop(t + fade + 0.05);
        } catch {
            // Already stopped.
        }
    }
    window.setTimeout(() => p.out.disconnect(), (fade + 0.3) * 1000);
}

/** The win: the recorded jingle over the music, which dips for it. The marimba tune if the jingle is not loaded. */
export function playWin() {
    if (muted) return;
    const context = audio();
    if (!context || !master) return;
    void trackBuffer(context, 'win').then((buffer) => {
        if (!buffer || musicLevel === 0 || context.state !== 'running' || !master) {
            perform(SOUNDS.win);
            return;
        }
        const t = context.currentTime + 0.02;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const gain = context.createGain();
        gain.gain.value = JINGLE_VOLUME * musicLevel;
        source.connect(gain);
        gain.connect(master);
        source.start(t);
        const bus = musicGain;
        if (bus) {
            bus.gain.cancelScheduledValues(t);
            bus.gain.setValueAtTime(bus.gain.value, t);
            const level = MUSIC_VOLUME * musicLevel;
            bus.gain.linearRampToValueAtTime(level * DUCK, t + 0.25);
            bus.gain.setValueAtTime(level * DUCK, t + buffer.duration - 0.3);
            bus.gain.linearRampToValueAtTime(level, t + buffer.duration + 2);
        }
    });
}

/** What the music is doing (for checks): the track, how many rounds were queued, and the audio state. */
export function musicNow(): { track: Track | null; rounds: number; state: string; level: number } {
    return { track: playing?.name ?? null, rounds: playing?.rounds ?? 0, state: ctx?.state ?? 'none', level: musicGain?.gain.value ?? -1 };
}



function startAmbience() {
    if (!ctx || !night || !ambienceGain || ambience || ctx.state !== 'running') return;
    ambience = ctx.createBufferSource();
    ambience.buffer = night;
    ambience.loop = true;
    ambience.connect(ambienceGain);
    ambience.start();
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

function partial(context: AudioContext, out: AudioNode, freq: number, t: number, peak: number, attack: number, decay: number) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + attack + decay + 0.05);
}

/** A wooden bar: a round fundamental plus the bright fourth harmonic that dies fast. */
function marimba(context: AudioContext, out: AudioNode, midi: number, t: number, vel = 1) {
    const f = hz(midi);
    partial(context, out, f, t, 0.38 * vel, 0.003, 0.6);
    partial(context, out, f * 4, t, 0.06 * vel, 0.002, 0.09);
    partial(context, out, f * 10, t, 0.01 * vel, 0.001, 0.02);
}

function softNoise(context: AudioContext, out: AudioNode, t: number, peak: number, decay: number, cutoff: number) {
    const length = Math.floor(context.sampleRate * (decay + 0.02));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    source.start(t);
}

/** A low, round knock for heavy things: the falling wall, a rat lost. */
function thump(context: AudioContext, out: AudioNode, t: number, vel = 1) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.28);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.55 * vel, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.45);
    softNoise(context, out, t, 0.12 * vel, 0.18, 450);
}

type Voice = (note: (midi: number, at?: number, vel?: number) => void, knock: (vel?: number) => void) => void;

function arp(notes: number[], gap: number, vel: number): Voice {
    return (note) => notes.forEach((midi, i) => note(midi, i * gap, vel));
}

const SOUNDS: Record<Exclude<Sfx, 'saved' | 'squeak' | 'spring' | 'fan'>, Voice> = {
    'ui-click': (note) => note(ROOT + 24, 0, 0.3),
    'ui-back': (note) => note(ROOT + 19, 0, 0.3),
    'ui-select': (note) => note(ROOT + 16, 0, 0.4),
    'menu-play': arp([ROOT, ROOT + 4, ROOT + 7, ROOT + 12], 0.08, 0.75),
    'place-wood': (note) => note(ROOT + pick([0, 2, 4, 7, 9]), 0, 0.8),
    'place-ladder': (note) => note(ROOT + pick([0, 2, 4, 7, 9]), 0, 0.8),
    'place-light': (note) => note(ROOT + pick([0, 2, 4, 7, 9]), 0, 0.8),
    flip: (note) => {
        note(ROOT + 4, 0, 0.6);
        note(ROOT + 7, 0.07, 0.55);
    },
    remove: (note) => {
        note(ROOT + 7, 0, 0.5);
        note(ROOT + 2, 0.07, 0.45);
    },
    start: arp([ROOT, ROOT + 4, ROOT + 7], 0.08, 0.8),
    speed: (note) => {
        note(ROOT + 12, 0, 0.5);
        note(ROOT + 19, 0.06, 0.45);
    },
    hint: (note) => {
        note(ROOT + 19, 0, 0.6);
        note(ROOT + 24, 0.1, 0.5);
    },
    slab: (_note, knock) => knock(1),
    fall: (_note, knock) => knock(0.6),
    win: (note) => {
        arp([ROOT, ROOT + 4, ROOT + 7, ROOT + 12, ROOT + 16], 0.09, 0.9)(note, () => undefined);
        [ROOT, ROOT + 4, ROOT + 7].forEach((midi) => note(midi, 0.5, 0.6));
    },
    lose: arp([ROOT + 7, ROOT + 4, ROOT + 2, ROOT], 0.17, 0.5),
    tick: (note) => note(ROOT + 24, 0, 0.2),
    save: arp([ROOT + 12, ROOT + 16], 0.08, 0.6),
};

function perform(voice: Voice) {
    if (muted) return;
    const context = audio();
    const out = fx;
    if (!context || !out) return;
    if (context.state === 'suspended' && audioHolds.size === 0) void context.resume();
    const t = context.currentTime + 0.005;
    voice(
        (midi, at = 0, vel = 1) => marimba(context, out, midi, t + at, vel),
        (vel = 1) => thump(context, out, t, vel),
    );
}

export function play(name: Sfx) {
    if (name === 'squeak') {
        playSample(squeak, SQUEAK_VOLUME);
        return;
    }
    if (name === 'spring') {
        playSample(jump, SPRING_VOLUME, 0.09);
        return;
    }
    if (name === 'fan') {
        playGust();
        return;
    }
    if (name === 'saved') {
        playSaved(0);
        return;
    }
    perform(SOUNDS[name]);
}

/** The `index`-th rat (from 0) to reach the cage on this run: one pentatonic step higher each. */
export function playSaved(index: number) {
    const step = PENTA[Math.min(index, PENTA.length - 1)];
    perform((note) => note(ROOT + step, 0, 1));
}

export function isMuted(): boolean {
    return muted;
}

export function setMuted(value: boolean) {
    muted = value;
    try {
        localStorage.setItem(MUTE_KEY, value ? '1' : '0');
    } catch {
        // Private mode: the switch still works for this visit.
    }
    const context = audio();
    if (context && master) master.gain.setTargetAtTime(value ? 0 : MASTER, context.currentTime, 0.05);
    if (!value) unlockAudio();
}

export function toggleMuted(): boolean {
    setMuted(!muted);
    return muted;
}

/** Caption for the sound switch button. */
export function soundLabel(): string {
    return muted ? 'Звук выкл' : 'Звук вкл';
}
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
