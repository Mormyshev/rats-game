import * as Phaser from 'phaser';
import { drawGlowPath, drawSlideMark, drawStar, goalCages } from '../art';
import { addBackground, addFrame, ATLAS, lookBackground, LOOKS, useLook } from '../assets';
import { addPieceIcon, animRef, BoardView, CAGE_ENTRY_MS, rampSurface, springStandHeight } from '../board-view';
import { clamp01, outBack } from '../motion';
import { PieceJuice } from '../piece-juice';
import { EventBus } from '../EventBus';
import { refreshSceneTextLocalization } from '../i18n';
import { getLevel, nextLevel, starCheese, starValue, ZONES } from '../levels';
import { draftFromLevel, saveCurrent } from '../workshop';
import { saveStars, starsFor, type StarMap } from '../progress';
import { findSolution, type SolutionStep } from '../solutions';
import {
    canPlace,
    createWorld,
    handleCell,
    itemDir,
    makeItem,
    previewCells,
    ratProgress,
    slideCovers,
    startRun,
    tick,
    TOOLS,
    FALL_MS,
    HOP_MS,
    HOURGLASS_MS,
    SNIFF_MS,
    Tool,
    traceLadderExits,
    SIM_STEP_MS,
    SLAB_HANG,
    WALK_MS,
    World,
    type Dir,
    type Item,
    type Rat,
} from '../logic';
import { RatCinema } from '../rat-cinema';
import { DecorView } from '../decor';
import { deadlyLips, drawFallMarks } from '../fall-marks';
import { TrapView } from '../trap-view';
import { drawHat } from '../hats';
import { addSaved, checkAchievements, cheese, chefBonus, equippedHat, hasHat, nextGoal, noteTrap, wornFur } from '../wallet';
import { furTexture } from '../fur';
import { canEdit } from '../admin';
import { Coach, lessonSteps, type Rect } from '../coach';
import { trapKeysOf } from '../zone-traps';
import { levelOpen, zoneById, zoneOpen, zonePassed } from '../unlock';
import type { TrapKey } from '../trap-scenes';
import { levelsIn } from '../levels';
import { lookTile, type TrapEvent, type TrapEventKind } from '../traps';
import type { LevelDef } from '../levels';
import { play, playMusic, playPiece, playSaved, playStep, playWin, toggleMuted, type Sfx } from '../sfx';
import { openSoundPanel } from '../sound-panel';
import {
    COLS,
    DISPLAY,
    FONT,
    GOLD,
    GOLD_HEX,
    H,
    MUTED_HEX,
    ORIGIN_X,
    ORIGIN_Y,
    ROWS,
    TILE,
    W,
    WHITE,
    WHITE_HEX,
} from '../theme';
import { createButton, onKey } from '../widgets';
import { isCompactLandscape, viewZoom, worldPoint } from '../view-scale';
import { betweenLevels, gameplay } from '../yandex';

const LONG_PRESS_MS = 450;
/** Width of the win panel: wide enough that its corner mice and top leaves clear the content. */
const PANEL_W = 760;
const NOTICE_MS = 2600;
/** The spring sheet: 16 frames at 50 fps; frame 8 is the push that should meet the rat's take-off. */
const SPRING_FRAMES = 16;
const SPRING_FRAME_MS = 20;
const SPRING_LAUNCH_FRAME = 8;
/** How long a catapult shows its arm thrown forward after a throw. */
const CATAPULT_FIRE_MS = 420;
/** Piece and effect sheets play at 30 frames a second. */
const SHEET_FRAME_MS = 33;
/** The catapult sheet: 16 frames; the rat leaves the spoon on frame 5. */
const CATAPULT_FRAMES = 16;
const CATAPULT_RELEASE_FRAME = 5;
/** Frames in each piece sheet, and the frame the touch happens on (played so it meets the touch). */
const PIECE_SHEETS = {
    'gate-nod': { count: 8, hit: 1 },
    'gate-flip': { count: 12, hit: 0 },
    hay: { count: 12, hit: 1 },
    plank: { count: 12, hit: 1 },
    'block-bump': { count: 8, hit: 1 },
    'block-land': { count: 8, hit: 1 },
    ramp: { count: 8, hit: 1 },
} as const;
type PieceSheet = keyof typeof PIECE_SHEETS | 'catapult';
/**
 * The umbrella, hourglass and cheese live on their own: a loop while they wait (frames, ms a
 * frame), and a one-off when used (the umbrella pulled out, the hourglass turned, the cheese
 * eaten), which holds its last frame.
 */
const LIVE_PIECES = {
    umbrella: { idle: 'umbrella-open', idleFrames: 1, idleMs: 100, used: 'umbrella-fold', usedFrames: 8, usedMs: 30 },
    hourglass: { idle: 'hourglass-idle', idleFrames: 8, idleMs: 100, used: 'hourglass-flip', usedFrames: 16, usedMs: HOURGLASS_MS / 16 },
    cheese: { idle: 'cheese-smell', idleFrames: 12, idleMs: 90, used: 'cheese-bite', usedFrames: 8, usedMs: 70 },
} as const;
/** Bites the cheese shows: frames 1-3 of its bite sheet, each smaller. */
const CHEESE_BITES = 3;
/** Rat poses at the new pieces (120x72 like the run): waiting at the hourglass, sniffing, nibbling. */
const WAIT_FRAME_MS = 100;
/** The yawn's 12 frames fit in the hourglass's second. */
const YAWN_FRAME_MS = 80;
const NIBBLE_FRAME_MS = 80;
/** The glide sheet: 0-2 the umbrella opens, 3-8 the drifting loop; the body sits at 96,132 of 192. */
const GLIDE_OPEN = 3;
const GLIDE_LOOP = 6;
const GLIDE_FRAME_MS = 70;
const GLIDE_PIVOT = 132 / 192;
/**
 * Under the open umbrella the whole glide picture hangs from the canopy's tip (127,13 of 192) and
 * swings like a pendulum, drifting a little in the air; the canopy pops open with a spring.
 */
const GLIDE_HANG = { x: 127 / 192, y: 13 / 192 };
const GLIDE_POP_MS = 260;
/** A taken umbrella leaves the holder empty this long, then a new one grows up out of it. */
const UMBRELLA_EMPTY_MS = 520;
const UMBRELLA_GROW_MS = 420;
/** The umbrella flying onto the back settles there over this part of its flight. */
const UMBRELLA_SETTLE = { from: 220, ms: 160 };
/** Height of a rat's body above its feet (the glide sheet is pinned there, like the shaft fall). */
const RAT_BODY = 13;
/** Effect sheets: frames, and the size drawn (game pixels across the whole cell of the sheet). */
const FX = {
    'fx-place': { count: 8, width: 68, depth: 3.2 },
    'fx-remove': { count: 8, width: 62, depth: 3.2 },
    'fx-land': { count: 6, width: 70, depth: 3.95 },
    'fx-saved': { count: 8, width: 64, depth: 4.5 },
    'slab-dust': { count: 8, width: 0, depth: 2.5 },
} as const;
type FxSheet = keyof typeof FX;
/** Win-screen stars: drawn this wide, filling one after another after the panel opens. */
const STAR_SIZE = 34;
const STAR_FRAMES = 12;
const STAR_DELAY_MS = 250;
const STAR_STAGGER_MS = 260;
/** A rat stepping onto a spring hops up between these shares of its step, with a little arc. */
const HOP_ON_START = 0.38;
const HOP_ON_LENGTH = 0.32;
const HOP_ON_ARC = 6;
const DUST_MS = 420;
const LIGHTS_BACK_MS = 600;
const SQUASH_MS = 160;
/** A falling wall that has not moved for this long has come to rest. */
const SLAB_REST_MS = 260;
/** The tallest the line under the board may be and still sit inside the bottom bar. */
const HINT_MAX_H = 46;
/** Room for the level name in the top bar: right of the sound button, left of the rat counter. */
const TITLE_LEFT = 516;
const TITLE_RIGHT = 958;
/** With the deadly height shown in the top bar, the title stops short of it. */
const TITLE_RIGHT_WITH_FALL = 900;
/** Toolbar slots: the full spacing, and the room a big kit packs into. */
const TOOL_PITCH = 112;
const TOOLS_ROOM = 680;
const GAMEPLAY_UI_DEPTH = 5;
const INTRO_CAMERA_ZOOM = 1.08;
const MAX_CAMERA_ZOOM = 1.8;
const WHEEL_ZOOM_SENSITIVITY = 0.0025;
const PINCH_ZOOM_SENSITIVITY = 1.3;

interface ZoomAnchor {
    screenX: number;
    screenY: number;
    worldX: number;
    worldY: number;
    followsCenter: boolean;
}

interface TouchPoint {
    x: number;
    y: number;
}

interface TouchPan {
    pointerId: number;
    start: TouchPoint;
    moved: boolean;
}

function placeSound(tool: Tool): Sfx {
    if (tool === 'ladder') return 'place-ladder';
    if (tool === 'spring' || tool === 'fan') return 'place-light';
    return 'place-wood';
}

/** What the player did on a level since they last won it: shown hints and lost runs. */
interface LevelTry {
    hints: number;
    fails: number;
    /** Traps found on this level: drawn revealed, and finding them again costs nothing. */
    known: string[];
}

/** Sounds for trap moments. */
const TRAP_SOUND: Partial<Record<TrapEventKind, Sfx>> = {
    crack: 'tick', collapse: 'slab', ghost: 'slab', press: 'flip', 'gate-open': 'place-wood', 'gate-shut': 'slab',
    bridge: 'hint', trapdoor: 'slab', 'loose-wobble': 'tick', 'loose-land': 'slab', snare: 'slab', 'snare-safe': 'slab',
    turn: 'flip', slip: 'tick', web: 'squeak', 'pipe-in': 'place-light', 'pipe-out': 'flip', gust: 'fan', clone: 'hint',
    domino: 'tick', 'domino-land': 'slab', sneak: 'squeak', 'scales-up': 'place-wood', 'scales-down': 'slab',
    magnet: 'tick', 'magnet-drop': 'slab', rocks: 'slab', eat: 'place-light', crow: 'flip',
    creak: 'tick', 'rusty-break': 'slab', 'cage-shut': 'slab',
};

/** Trap ids (as traps.ts reports them) to the book entry they belong to. */
const TRAP_OF_ID: Record<string, TrapKey> = {
    crumble: 'floor', ghost: 'wall', bridge: 'bridge', trapdoor: 'fake', loose: 'loose', snare: 'snare', oil: 'oil', web: 'web',
    pipe: 'pipes', cloner: 'clone', cat: 'cat', domino: 'domino', sneak: 'sneak', magnet: 'magnet', noise: 'noise', bait: 'bait',
    crow: 'crow', cliff: 'cliff', rusty: 'rusty', clock: 'clock',
};

/** The level as the brick painter should see it: trap cells are drawn by the trap view. */
function lookLevel(level: LevelDef): LevelDef {
    return { ...level, rows: level.rows.map((row) => [...row].map(lookTile).join('')) };
}

interface Earned {
    stars: number;
    hints: number;
    fails: number;
    /** Cheese this win brought (stars, traps, the chef's hat, achievements). */
    cheese: number;
}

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
    private view!: BoardView;
    private fx!: Phaser.GameObjects.Graphics;
    /** The pieces' little bits of life: wobbles, swings and bits of dust, straw, crumbs and feathers. */
    private juice!: PieceJuice;
    private slots = new Map<Tool, { normal: Phaser.GameObjects.NineSlice; active: Phaser.GameObjects.NineSlice; icon: Phaser.GameObjects.Image[] }>();
    private actions = new Map<string, { normal: Phaser.GameObjects.NineSlice; hover: Phaser.GameObjects.NineSlice; primary?: Phaser.GameObjects.NineSlice }>();
    private hint!: Phaser.GameObjects.Text;
    private counter!: Phaser.GameObjects.Text;
    private counts = new Map<Tool, Phaser.GameObjects.Text>();
    private toolOrder: Tool[] = [];
    private mobileHud = false;
    private hudCamera!: Phaser.Cameras.Scene2D.Camera;
    private cameraLayerObjects = new Set<Phaser.GameObjects.GameObject>();
    private cameraZoom = 1;
    private cameraZoomTarget = 1;
    private cameraZoomEase = 120;
    private zoomAnchor: ZoomAnchor | null = null;
    private appliedCameraShakeX = 0;
    private appliedCameraShakeY = 0;
    private manualCameraZoom = false;
    private touchPointerAdded = false;
    private touchPoints = new Map<number, TouchPoint>();
    private touchPan: TouchPan | null = null;
    private pinchActive = false;
    private pinchGesture = false;
    private pinchStartDistance = 1;
    private pinchStartZoom = 1;
    private pinchWorldPoint: TouchPoint | null = null;
    private startLabel!: Phaser.GameObjects.Text;
    private resetLabel!: Phaser.GameObjects.Text;
    private tool: Tool = 'block';
    /** The guided first lesson (a test, opened from the map's «Обучение»), and where the tool slots are. */
    private coach: Coach | null = null;
    private slotRects: Rect[] = [];
    private hover: { c: number; r: number } | null = null;
    private uiHover: string | null = null;
    private frozen = false;
    private freezeT = 0;
    private overlayShown = false;
    private sparks: Spark[] = [];
    private elapsed = 0;
    /** Frame time not yet stepped into the world. */
    private simAcc = 0;
    private leaving = false;
    private editorTest = false;
    private press: { c: number; r: number; id: number; at: number } | null = null;
    private fast = false;
    /** `undefined` until first needed; `null` when no known build wins this level. */
    private plan: SolutionStep[] | null | undefined = undefined;
    private hintsShown = 0;
    private notice: { text: string; until: number } | null = null;
    private earned: Earned | null = null;
    private slabSeen: Array<{ top: number; movedAt: number; landed: boolean; snapped: boolean }> = [];
    private exitCache = new Map<string, Map<string, Set<Dir>>>();
    /** World time at which each spring cell's push animation starts, keyed `"c,r"`. */
    private springPush = new Map<string, number>();
    /** The volume panel is open: the board takes no clicks. */
    private panelOpen = false;
    /** When each catapult last threw, to show its arm thrown forward for a moment. */
    private catapultFire = new Map<string, number>();
    private ratMoves = new Map<number, string>();
    /**
     * A piece playing an animation sheet, keyed `"c,r"`: a catapult throw, a gate nod, hay
     * squashing... `scene` sheets run on scene time (the player's clicks), the rest on world time.
     */
    private pieceAnims = new Map<string, { sheet: PieceSheet; start: number; scene: boolean; mirror?: boolean }>();
    /** One-off effects drawn over the board (dust, sparkles), each with its own image. */
    private effects: Array<{ sheet: FxSheet; start: number; image: Phaser.GameObjects.Image }> = [];
    /** Each rat's way last frame, to see the moment a gate or a box turns it. */
    private ratDirs = new Map<number, Dir>();
    /** World time each rat's glide began, while it drifts under its umbrella. */
    private glideAt = new Map<number, number>();
    /** World time each rat's last glide ended: its umbrella folds away over the shoulder. */
    private glideEnd = new Map<number, number>();
    /** Where and when each rat now carrying an umbrella took it, for its flight onto the back. */
    private umbrellaTook = new Map<number, { at: number; c: number; r: number }>();
    private savedSeen = new Set<number>();
    private ratKinds = new Map<number, string>();
    private landedAt = new Map<number, number>();
    /** Rats launched by a spring or fan that have not touched ground yet. */
    private airborne = new Set<number>();
    /** The last hop path each rat was heard taking off on: a new one is a new launch. */
    private takeoffs = new Map<number, Rat['hopPath']>();
    /** Row each falling rat started its drop from. */
    private fallFrom = new Map<number, number>();
    /** World time a rat was last flying each launcher's path, keyed `"c,r"`. */
    private lastRidden = new Map<string, number>();
    /** World time a rat last used each ladder exit cell, keyed `"c,r"`. */
    private arrowBusy = new Map<string, number>();
    private dust: Array<{ x: number; y: number; at: number }> = [];
    /** The last paw contact heard for each rat, so each one ticks once. */
    private stepKeys = new Map<number, string>();
    /** When each rat's current stop at the hourglass or the cheese began, to sound it once. */
    private busySeen = new Map<number, number>();
    /** The step onto a plank each rat last knocked, so each step knocks once. */
    private plankKeys = new Map<number, string>();
    private cinema!: RatCinema;
    private decor!: DecorView;
    private trapView: TrapView | null = null;
    /** The level as loaded, trap marks and all (the world runs on a plain copy). */
    private source!: LevelDef;
    /** Traps first found in this run. */
    private newTraps = new Set<string>();
    /** Hats over the rats' heads. */
    private hatLayer!: Phaser.GameObjects.Graphics;
    /** The atlas has a picture for the worn hat. */
    private paintedHats = true;
    private hat: ReturnType<typeof equippedHat> = null;

    constructor() {
        super('Game');
    }

    create() {
        this.mobileHud = isCompactLandscape();
        this.cameraZoom = 1;
        this.cameraZoomTarget = 1;
        this.cameraZoomEase = 120;
        this.zoomAnchor = null;
        this.appliedCameraShakeX = 0;
        this.appliedCameraShakeY = 0;
        this.manualCameraZoom = false;
        this.cameraLayerObjects.clear();
        this.touchPoints.clear();
        this.touchPan = null;
        this.pinchActive = false;
        this.pinchGesture = false;
        this.pinchWorldPoint = null;
        this.pinchStartDistance = 1;
        this.pinchStartZoom = 1;
        this.editorTest = this.registry.get('editorTest') === true;
        this.levelId = (this.registry.get('levelId') as number | undefined) ?? 1;
        const drafted = this.editorTest ? this.registry.get('editorDraft') as ReturnType<typeof getLevel> | undefined : undefined;
        const level = drafted ?? getLevel(this.levelId);
        this.source = level;
        this.world = createWorld(level);
        this.newTraps = new Set();
        this.toolOrder = TOOLS.filter((tool) => level.kit[tool] > 0);
        this.tool = this.toolOrder[0] ?? 'block';
        this.hover = null;
        this.uiHover = null;
        this.frozen = false;
        this.freezeT = 0;
        this.overlayShown = false;
        this.sparks = [];
        this.elapsed = 0;
        this.simAcc = 0;
        this.leaving = false;
        this.press = null;
        this.fast = this.registry.get('fast') === true;
        this.plan = undefined;
        this.notice = null;
        this.earned = null;
        this.slabSeen = [];
        this.exitCache = new Map();
        this.springPush = new Map();
        this.panelOpen = false;
        this.catapultFire = new Map();
        this.pieceAnims = new Map();
        this.effects = [];
        this.ratDirs = new Map();
        this.glideAt = new Map();
        this.glideEnd = new Map();
        this.umbrellaTook = new Map();
        this.savedSeen = new Set();
        this.ratMoves = new Map();
        this.ratKinds = new Map();
        this.landedAt = new Map();
        this.airborne = new Set();
        this.takeoffs = new Map();
        this.fallFrom = new Map();
        this.lastRidden = new Map();
        this.arrowBusy = new Map();
        this.dust = [];
        this.hintsShown = this.editorTest ? 0 : this.levelTry().hints;
        // A lesson shows its whole build from the start, and that costs nothing.
        if (level.tutorial) this.hintsShown = this.hintPlan()?.length ?? 0;
        if (this.hintsShown > 0) this.hintPlan();
        this.counts.clear();

        this.cameras.main.setBackgroundColor('#000000');
        this.cameras.main.fadeIn(220, 0, 0, 0);
        this.input.mouse?.disableContextMenu();
        const canvas = this.game.canvas;
        const preventWheel = (event: WheelEvent) => event.preventDefault();
        canvas.addEventListener('wheel', preventWheel, { passive: false });
        if (!this.touchPointerAdded) {
            this.input.addPointer(1);
            this.touchPointerAdded = true;
        }

        const look = ZONES.find((zone) => zone.id === level.zone)?.look ?? 'yard';
        useLook(LOOKS[look]);
        playMusic(look === 'cellar' ? 'cellar' : look === 'pantry' ? 'trials' : 'yard');
        addBackground(this, lookBackground(this));
        this.decor = new DecorView(this, look, level.name);
        this.view = new BoardView(this, lookLevel(level));
        this.view.setFur(furTexture(this, wornFur()));
        const traps = this.world.traps;
        this.trapView = traps ? new TrapView(this, this.world, traps, new Set(this.editorTest ? [] : this.levelTry().known)) : null;
        if (this.trapView && !this.editorTest) {
            // Hat powers that change how traps look: the daisy senses hidden ones, the helmet's lamp lights the dark.
            this.trapView.sense = hasHat('flower');
            this.trapView.lamp = hasHat('helmet');
        }
        this.cinema = new RatCinema(this, this.view);
        this.hatLayer = this.add.graphics().setDepth(4.05);
        this.hat = equippedHat();
        this.stepKeys = new Map();
        this.busySeen = new Map();
        this.plankKeys = new Map();
        this.fx = this.add.graphics().setDepth(2.5);
        this.juice = new PieceJuice(this);
        this.slots.clear();
        this.actions.clear();
        const toolbarY = this.mobileHud ? 678 : 688;
        const actionWidth = this.mobileHud ? 104 : 130;
        const actionHeight = this.mobileHud ? 68 : 48;
        const actionGap = 10;
        const actionLayout = this.mobileHud
            ? {
                reset: { x: W - 32 - actionWidth / 2 - actionWidth - actionGap, y: toolbarY, w: actionWidth, h: actionHeight },
                start: { x: W - 32 - actionWidth / 2, y: toolbarY, w: actionWidth, h: actionHeight },
            }
            : {
                reset: { x: 1040, y: 688, w: actionWidth, h: actionHeight },
                start: { x: 1184, y: 688, w: actionWidth, h: actionHeight },
            };
        const toolLeft = this.mobileHud ? 32 : 24;
        const toolCount = Math.max(1, this.toolOrder.length);
        const toolRoom = this.mobileHud
            ? actionLayout.reset.x - actionLayout.reset.w / 2 - toolLeft - 16
            : TOOLS_ROOM;
        const pitch = Math.min(this.mobileHud ? 108 : TOOL_PITCH, Math.floor(toolRoom / toolCount));
        const slotW = pitch - (this.mobileHud ? 6 : 8);
        const toolsRight = toolLeft + this.toolOrder.length * pitch;
        const hintWidth = this.mobileHud ? W - 64 : Math.max(200, 960 - toolsRight - 16);
        const hintX = this.mobileHud ? W / 2 : (toolsRight + 960) / 2;
        const hintY = this.mobileHud ? 625 : 688;
        addFrame(
            this,
            'card',
            W / 2,
            this.mobileHud ? 660 : 688,
            this.mobileHud ? W - 32 : W - 8,
            this.mobileHud ? 118 : 62,
        ).setDepth(5);

        this.registry.set('zoneId', level.zone);
        const name = this.add.text(W / 2, 32, `${level.no}.  ${level.name.toUpperCase()}`, {
            fontFamily: DISPLAY,
            fontSize: '22px',
            color: GOLD_HEX,
        }).setOrigin(0.5).setDepth(8);
        name.setResolution(2);
        name.setLetterSpacing(2);
        name.setFontSize(28).setShadow(0, 2, '#000000', 4, false, true);
        // The name sits between the sound button and the rat counter: a long one gets a smaller
        // font, and moves off the centre rather than under a button.
        const deadly = level.traps?.cliff?.deadly;
        const titleRight = deadly ? TITLE_RIGHT_WITH_FALL : TITLE_RIGHT;
        for (let size = 28; size > 18 && name.width > titleRight - TITLE_LEFT; size -= 2) name.setFontSize(size - 2);
        name.setX(Math.max(TITLE_LEFT + name.width / 2, Math.min(titleRight - name.width / 2, W / 2)));
        // The level's deadly fall height: a falling rat and the number of cells. The board also
        // marks every ledge a rat would fall that far from (fall-marks.ts).
        if (deadly && this.textures.get(ATLAS).has('rat-fall-1')) {
            const fall = this.add.image(920, 32, ATLAS, 'rat-fall-1').setDepth(8);
            fall.setScale(34 / fall.frame.realWidth);
            this.add.text(940, 32, String(deadly), { fontFamily: FONT, fontSize: '24px', color: '#ff8a5c' })
                .setOrigin(0, 0.5).setDepth(8).setShadow(0, 2, '#000000', 3, false, true);
        }

        const ratIcon = this.add.image(986, 32, ATLAS, 'icon-rat').setDepth(8);
        ratIcon.setScale(30 / ratIcon.frame.realWidth);
        this.counter = this.add.text(1008, 32, '', {
            fontFamily: FONT,
            fontSize: '24px',
            color: WHITE_HEX,
        }).setOrigin(0, 0.5).setDepth(8).setShadow(0, 2, '#000000', 3, false, true);
        this.counter.setResolution(2);

        // Up to six kinds of piece get full slots; a bigger kit packs its slots closer so the line under
        // the board keeps room beside them.
        this.hint = this.add.text(hintX, hintY, level.hint, {
            fontFamily: FONT,
            fontSize: this.mobileHud ? '20px' : '15px',
            color: WHITE_HEX,
            align: 'center',
            wordWrap: { width: hintWidth },
        }).setOrigin(0.5).setDepth(8);
        this.hint.setResolution(2);
        this.fitHint(level.hint, true);

        const keys = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'] as const;
        const tight = slotW < 104;
        const slotHeight = this.mobileHud ? 68 : 50;
        this.slotRects = [];
        this.toolOrder.forEach((tool, index) => {
            const x = toolLeft + pitch / 2 + index * pitch;
            const iconSize = this.mobileHud ? Math.min(44, Math.max(30, Math.floor(slotW * 0.48))) : tight ? 34 : 38;
            const iconOffset = this.mobileHud ? Math.round(iconSize * 0.46) : tight ? 16 : 22;
            const countOffset = this.mobileHud ? Math.round(iconSize * 0.62) : tight ? 20 : 26;
            this.slotRects.push({ x: x - slotW / 2, y: toolbarY - slotHeight / 2, w: slotW, h: slotHeight });
            this.slots.set(tool, {
                normal: addFrame(this, 'slot', x, toolbarY, slotW, slotHeight).setDepth(6),
                active: addFrame(this, 'slot-active', x, toolbarY, slotW, slotHeight).setDepth(6).setVisible(false),
                icon: addPieceIcon(this, tool, x - iconOffset, toolbarY, iconSize, 7),
            });
            this.counts.set(tool, this.toolText(x + countOffset, toolbarY));
            this.bindTool(tool, x, toolbarY, slotW, slotHeight);
            onKey(this, keys[index], () => { this.tool = tool; });
        });
        for (const id of ['reset', 'start'] as const) {
            const { x, y, w, h } = actionLayout[id];
            this.actions.set(id, {
                normal: addFrame(this, 'btn', x, y, w, h).setDepth(6),
                hover: addFrame(this, 'btn-hover', x, y, w, h).setDepth(6).setVisible(false),
                primary: id === 'start' ? addFrame(this, 'btn-primary', x, y, w, h).setDepth(6).setVisible(false) : undefined,
            });
        }
        this.resetLabel = this.toolText(actionLayout.reset.x, actionLayout.reset.y);
        this.resetLabel.setText('Заново');
        this.startLabel = this.toolText(actionLayout.start.x, actionLayout.start.y);
        this.startLabel.setText('Пуск');

        const editable = !this.editorTest && canEdit();
        const topButtonY = this.mobileHud ? 38 : 32;
        const topButtonHeight = this.mobileHud ? 70 : 40;
        const topFontSize = this.mobileHud ? 20 : 16;
        const backX = this.mobileHud ? (this.editorTest ? 120 : 112) : 110;
        const backWidth = this.mobileHud ? (this.editorTest ? 176 : 160) : 170;
        const hintButton = {
            x: this.mobileHud ? W - 32 - 82 : 1196,
            y: topButtonY,
            w: this.mobileHud ? 164 : 148,
            h: topButtonHeight,
        };
        createButton(this, backX, topButtonY, backWidth, topButtonHeight, this.editorTest ? '← конструктор' : '← уровни', () => this.leave(), { fontSize: topFontSize, depth: 8 });
        if (!this.editorTest) {
            if (editable) createButton(this, this.mobileHud ? 270 : 292, topButtonY, this.mobileHud ? 138 : 150, topButtonHeight, 'Править', () => this.editLevel(), { fontSize: topFontSize, depth: 8 });
            createButton(this, hintButton.x, hintButton.y, hintButton.w, hintButton.h, 'Подсказка', () => this.showHint(), { fontSize: topFontSize, depth: 8, sound: null });
            // Hints come with the cap: without it the button wears a padlock.
            if (!level.tutorial && !hasHat('cap') && this.textures.get(ATLAS).has('zone-lock')) {
                const lock = this.add.image(hintButton.x - 62, topButtonY, ATLAS, 'zone-lock').setDepth(9);
                lock.setScale(20 / lock.frame.realHeight);
            }
            onKey(this, 'H', () => this.showHint());
        }
        const settingsX = this.mobileHud ? (editable ? 426 : 382) : 442;
        const settingsWidth = this.mobileHud ? (editable ? 150 : 160) : 124;
        createButton(this, settingsX, topButtonY, settingsWidth, topButtonHeight, '⚙ Настройки', () => {
            if (this.panelOpen) return;
            this.panelOpen = true;
            // Released a moment later, so the key that closed the panel does not also act on the level.
            openSoundPanel(
                this,
                () => this.time.delayedCall(60, () => (this.panelOpen = false)),
                () => refreshSceneTextLocalization(this),
            );
        }, { fontSize: topFontSize, depth: 8 });
        onKey(this, 'M', () => toggleMuted());

        this.bindAction('reset', actionLayout.reset.x, actionLayout.reset.y, actionLayout.reset.w, actionLayout.reset.h, () => this.restartLevel());
        this.bindAction('start', actionLayout.start.x, actionLayout.start.y, actionLayout.start.w, actionLayout.start.h, () => this.startOrSpeed());

        this.input.on('wheel', (
            pointer: Phaser.Input.Pointer,
            _currentlyOver: Phaser.GameObjects.GameObject[],
            _deltaX: number,
            deltaY: number,
            _deltaZ: number,
        ) => {
            if (this.frozen || this.overlayShown || this.panelOpen) return;
            this.manualCameraZoom = true;
            this.setCameraZoomTarget(
                this.cameraZoomTarget * Math.exp(-deltaY * WHEEL_ZOOM_SENSITIVITY),
                pointer.x,
                pointer.y,
                100,
            );
        });
        this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            const previousTouch = this.touchPoints.get(pointer.id);
            if (previousTouch) {
                const deltaX = pointer.x - previousTouch.x;
                const deltaY = pointer.y - previousTouch.y;
                const point = { x: pointer.x, y: pointer.y };
                this.touchPoints.set(pointer.id, point);
                if (this.pinchActive) this.updatePinchZoom();
                else if (this.touchPan?.pointerId === pointer.id) {
                    if (!this.touchPan.moved && Phaser.Math.Distance.Between(
                        this.touchPan.start.x,
                        this.touchPan.start.y,
                        point.x,
                        point.y,
                    ) >= 8) {
                        this.touchPan.moved = true;
                        this.press = null;
                        this.cameraZoomTarget = this.cameraZoom;
                        this.zoomAnchor = null;
                        this.manualCameraZoom = true;
                    }
                    if (this.touchPan.moved) this.panCameraBy(deltaX, deltaY);
                }
            }
            if (this.pinchGesture || this.touchPan?.moved) {
                this.hover = null;
                return;
            }
            this.hover = this.pointerCell(pointer);
        });
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.frozen || this.overlayShown || this.panelOpen) return;
            if (pointer.wasTouch) {
                if (this.isHudPointer(pointer)) return;
                this.touchPoints.set(pointer.id, { x: pointer.x, y: pointer.y });
                if (this.touchPoints.size >= 2) {
                    this.beginPinchZoom();
                    return;
                }
                if (this.pinchGesture) return;
                if (this.cameraZoom > 1.001) {
                    this.touchPan = {
                        pointerId: pointer.id,
                        start: { x: pointer.x, y: pointer.y },
                        moved: false,
                    };
                }
            }
            if (this.coach?.holds()) return;
            const cell = this.pointerCell(pointer);
            if (!cell) return;
            if (pointer.wasTouch) {
                // A finger has no right button: tap acts on release, a long hold removes.
                this.press = { c: cell.c, r: cell.r, id: pointer.id, at: this.elapsed };
                return;
            }
            this.useCell(cell.c, cell.r, pointer.button === 2 ? 'right' : 'left');
        });
        this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
            const wasPinchGesture = this.pinchGesture;
            const wasTouchPan = this.touchPan?.pointerId === pointer.id && this.touchPan.moved;
            if (this.touchPan?.pointerId === pointer.id) this.touchPan = null;
            if (this.touchPoints.delete(pointer.id)) {
                if (this.touchPoints.size < 2) {
                    this.pinchActive = false;
                    this.pinchWorldPoint = null;
                }
                if (this.touchPoints.size === 0) this.pinchGesture = false;
            }
            if (wasPinchGesture || wasTouchPan) {
                this.press = null;
                return;
            }
            const press = this.press;
            if (!press || press.id !== pointer.id) return;
            this.press = null;
            if (this.frozen || this.overlayShown || this.panelOpen || this.coach?.holds()) return;
            const cell = this.pointerCell(pointer);
            if (!cell || cell.c !== press.c || cell.r !== press.r) return;
            this.useCell(cell.c, cell.r, 'left');
        });

        const unlessPanel = (fn: () => void) => () => {
            if (!this.panelOpen) fn();
        };
        onKey(this, 'ESC', unlessPanel(() => this.leave()));
        onKey(this, 'R', unlessPanel(() => this.restartLevel()));
        onKey(this, 'SPACE', unlessPanel(() => this.startOrSpeed()));
        onKey(this, 'F', unlessPanel(() => this.toggleSpeed()));

        // Placing pieces and watching the run is play; the result panel and other screens are not.
        gameplay(true);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => gameplay(false));
        // A lesson not passed yet is taught with the screen (coach.ts).
        this.coach = null;
        // `?coach=1` shows it on passed lessons too, to look at it again.
        const again = new URLSearchParams(window.location.search).get('coach') === '1';
        const passed = !again && ((this.registry.get('stars') as StarMap | undefined) ?? {})[this.levelId] !== undefined;
        const steps = !this.editorTest && level.tutorial && !passed ? lessonSteps(this.levelId, level.card ?? '') : [];
        if (steps.length > 0) {
            this.coach = new Coach(this, {
                world: () => this.world,
                slot: (i) => this.slotRects[i] ?? null,
                slotOf: (tool) => this.slotRects[this.toolOrder.indexOf(tool)] ?? null,
                tool: () => this.tool,
                button: (id) => {
                    if (id === 'hint') return {
                        x: hintButton.x - hintButton.w / 2,
                        y: hintButton.y - hintButton.h / 2,
                        w: hintButton.w,
                        h: hintButton.h,
                    };
                    const action = actionLayout[id];
                    return { x: action.x - action.w / 2, y: action.y - action.h / 2, w: action.w, h: action.h };
                },
                finished: () => !!this.world.finished,
            }, steps);
        }
        this.createHudCamera();
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            canvas.removeEventListener('wheel', preventWheel);
            this.cameraLayerObjects.clear();
            this.touchPoints.clear();
            this.touchPan = null;
            this.pinchActive = false;
            this.pinchGesture = false;
            this.pinchWorldPoint = null;
        });
        if (this.mobileHud) {
            this.time.delayedCall(500, () => {
                if (this.scene.isActive() && !this.manualCameraZoom && !this.frozen) this.zoomTowardFirstHole();
            });
        }
        EventBus.emit('current-scene-ready', this);
    }

    private createHudCamera() {
        const gameCamera = this.cameras.main;
        this.hudCamera = this.cameras.add(0, 0, gameCamera.width, gameCamera.height, false, 'game-ui');
        this.hudCamera.setOrigin(0, 0).setZoom(viewZoom()).setScroll(0, 0);
        this.syncCameraLayers();
    }

    private syncCameraLayers() {
        const gameCamera = this.cameras.main;
        for (const object of this.children.list) {
            if (this.cameraLayerObjects.has(object)) continue;
            const depth = 'depth' in object && typeof object.depth === 'number' ? object.depth : 0;
            if (depth >= GAMEPLAY_UI_DEPTH) gameCamera.ignore(object);
            else this.hudCamera.ignore(object);
            this.cameraLayerObjects.add(object);
        }
    }

    private worldAtScreen(camera: Phaser.Cameras.Scene2D.Camera, x: number, y: number): TouchPoint {
        return {
            x: camera.scrollX + (x - camera.x) / camera.zoom,
            y: camera.scrollY + (y - camera.y) / camera.zoom,
        };
    }

    private setCameraZoomTarget(
        target: number,
        screenX: number,
        screenY: number,
        ease: number,
        focus?: TouchPoint,
        followsCenter = false,
    ) {
        const camera = this.cameras.main;
        const point = focus ?? this.worldAtScreen(camera, screenX, screenY);
        this.cameraZoomTarget = Phaser.Math.Clamp(target, 1, MAX_CAMERA_ZOOM);
        this.cameraZoomEase = ease;
        this.zoomAnchor = { screenX, screenY, worldX: point.x, worldY: point.y, followsCenter };
    }

    private zoomTowardFirstHole() {
        const hole = this.world.holes[0];
        if (!hole) return;
        const camera = this.cameras.main;
        this.setCameraZoomTarget(
            INTRO_CAMERA_ZOOM,
            camera.width / 2,
            camera.height / 2,
            320,
            {
                x: ORIGIN_X + (hole.c + 0.5) * TILE,
                y: ORIGIN_Y + (hole.r + 0.5) * TILE,
            },
            true,
        );
    }

    private beginPinchZoom() {
        const points = [...this.touchPoints.values()].slice(0, 2);
        if (points.length < 2) return;
        this.touchPan = null;
        this.pinchGesture = true;
        this.pinchActive = true;
        this.press = null;
        this.hover = null;
        this.manualCameraZoom = true;
        this.pinchStartDistance = Math.max(1, Phaser.Math.Distance.Between(
            points[0].x, points[0].y, points[1].x, points[1].y,
        ));
        this.pinchStartZoom = this.cameraZoom;
        this.pinchWorldPoint = this.worldAtScreen(
            this.cameras.main,
            (points[0].x + points[1].x) / 2,
            (points[0].y + points[1].y) / 2,
        );
        this.cameraZoomTarget = this.cameraZoom;
        this.zoomAnchor = null;
        this.updatePinchZoom();
    }

    private isHudPointer(pointer: Phaser.Input.Pointer): boolean {
        return this.input.hitTestPointer(pointer).some((object) => {
            const depth = 'depth' in object && typeof object.depth === 'number' ? object.depth : 0;
            return this.cameraLayerObjects.has(object) && depth >= GAMEPLAY_UI_DEPTH;
        });
    }

    private panCameraBy(deltaX: number, deltaY: number) {
        const camera = this.cameras.main;
        const scrollX = camera.scrollX - this.appliedCameraShakeX - deltaX / camera.zoom;
        const scrollY = camera.scrollY - this.appliedCameraShakeY - deltaY / camera.zoom;
        const maxScrollX = Math.max(0, W - camera.width / camera.zoom);
        const maxScrollY = Math.max(0, H - camera.height / camera.zoom);
        camera.setScroll(
            Phaser.Math.Clamp(scrollX, 0, maxScrollX) + this.appliedCameraShakeX,
            Phaser.Math.Clamp(scrollY, 0, maxScrollY) + this.appliedCameraShakeY,
        );
    }

    private updatePinchZoom() {
        if (!this.pinchActive || this.touchPoints.size < 2) return;
        const points = [...this.touchPoints.values()].slice(0, 2);
        const centerX = (points[0].x + points[1].x) / 2;
        const centerY = (points[0].y + points[1].y) / 2;
        const distance = Phaser.Math.Distance.Between(points[0].x, points[0].y, points[1].x, points[1].y);
        this.setCameraZoomTarget(
            this.pinchStartZoom * Math.pow(distance / this.pinchStartDistance, PINCH_ZOOM_SENSITIVITY),
            centerX,
            centerY,
            100,
            this.pinchWorldPoint ?? undefined,
        );
    }

    private updateCameras(delta: number) {
        const gameCamera = this.cameras.main;
        gameCamera.setScroll(
            gameCamera.scrollX - this.appliedCameraShakeX,
            gameCamera.scrollY - this.appliedCameraShakeY,
        );
        this.appliedCameraShakeX = 0;
        this.appliedCameraShakeY = 0;
        const baseZoom = viewZoom();
        if (this.hudCamera.width !== gameCamera.width || this.hudCamera.height !== gameCamera.height) {
            this.hudCamera.setSize(gameCamera.width, gameCamera.height);
        }
        if (this.hudCamera.zoom !== baseZoom) this.hudCamera.setZoom(baseZoom);
        if (this.hudCamera.scrollX !== 0 || this.hudCamera.scrollY !== 0) this.hudCamera.setScroll(0, 0);

        const blend = 1 - Math.exp(-delta / this.cameraZoomEase);
        this.cameraZoom += (this.cameraZoomTarget - this.cameraZoom) * blend;
        const zoomSettled = Math.abs(this.cameraZoomTarget - this.cameraZoom) < 0.001;
        if (zoomSettled) {
            this.cameraZoom = this.cameraZoomTarget;
        }
        gameCamera.setZoom(baseZoom * this.cameraZoom);

        if (this.zoomAnchor) {
            if (this.zoomAnchor.followsCenter) {
                this.zoomAnchor.screenX = gameCamera.width / 2;
                this.zoomAnchor.screenY = gameCamera.height / 2;
            }
            gameCamera.setScroll(
                this.zoomAnchor.worldX - (this.zoomAnchor.screenX - gameCamera.x) / gameCamera.zoom,
                this.zoomAnchor.worldY - (this.zoomAnchor.screenY - gameCamera.y) / gameCamera.zoom,
            );
        }

        const maxScrollX = Math.max(0, W - gameCamera.width / gameCamera.zoom);
        const maxScrollY = Math.max(0, H - gameCamera.height / gameCamera.zoom);
        gameCamera.setScroll(
            Phaser.Math.Clamp(gameCamera.scrollX, 0, maxScrollX),
            Phaser.Math.Clamp(gameCamera.scrollY, 0, maxScrollY),
        );
        this.appliedCameraShakeX = this.cinema.cameraShakeX;
        this.appliedCameraShakeY = this.cinema.cameraShakeY;
        gameCamera.setScroll(
            gameCamera.scrollX + this.appliedCameraShakeX,
            gameCamera.scrollY + this.appliedCameraShakeY,
        );
        if (zoomSettled) this.zoomAnchor = null;
    }

    private useCell(c: number, r: number, button: 'left' | 'right') {
        const had = this.world.items[r]?.[c];
        const result = handleCell(this.world, c, r, this.tool, button);
        if (result === 'placed') {
            play(placeSound(this.tool));
            if (this.tool === 'lantern') playPiece('lantern');
            this.effect('fx-place', ORIGIN_X + c * TILE + TILE / 2, ORIGIN_Y + (r + 1) * TILE, 1);
        }
        if (result === 'flipped') {
            play('flip');
            const item = this.world.items[r]?.[c];
            // The sheet turns the sign from right to left; mirrored, it turns left to right.
            if (item?.kind === 'gate') this.animatePiece(c, r, 'gate-flip', this.elapsed, true, item.dir === 1);
        }
        if (result === 'removed') {
            play('remove');
            this.pieceAnims.delete(`${c},${r}`);
            if (had) this.effect('fx-remove', ORIGIN_X + c * TILE + TILE / 2, ORIGIN_Y + r * TILE + TILE / 2, 0.5);
        }
    }

    /** Start a piece's sheet so that its touch frame falls at `at`. */
    private animatePiece(c: number, r: number, sheet: PieceSheet, at: number, scene = false, mirror?: boolean) {
        const hit = sheet === 'catapult' ? CATAPULT_RELEASE_FRAME : PIECE_SHEETS[sheet].hit;
        this.pieceAnims.set(`${c},${r}`, { sheet, start: at - hit * SHEET_FRAME_MS, scene, mirror });
    }

    /** The sheet frame a piece shows now, or undefined for its still picture. */
    private pieceFrame(c: number, r: number): { frame: string; mirror?: boolean; grow?: number } | undefined {
        const key = `${c},${r}`;
        const anim = this.pieceAnims.get(key);
        if (!anim) return this.liveFrame(c, r);
        const count = anim.sheet === 'catapult' ? CATAPULT_FRAMES : PIECE_SHEETS[anim.sheet].count;
        const index = Math.floor(((anim.scene ? this.elapsed : this.world.time) - anim.start) / SHEET_FRAME_MS);
        if (index < 0) return undefined;
        if (index >= count) {
            this.pieceAnims.delete(key);
            return undefined;
        }
        return { frame: `${anim.sheet}-${index}`, mirror: anim.mirror };
    }

    /** The umbrella, hourglass and cheese: waiting loop, or the one-off of being used (LIVE_PIECES). */
    private liveFrame(c: number, r: number): { frame: string; grow?: number } | undefined {
        const kind = this.world.items[r]?.[c]?.kind;
        if (kind !== 'umbrella' && kind !== 'hourglass' && kind !== 'cheese') return undefined;
        const live = LIVE_PIECES[kind];
        const idle = { frame: `${live.idle}-${Math.floor(this.elapsed / live.idleMs) % live.idleFrames}` };
        const used = this.world.used.get(`${c},${r}`);
        const since = used ? this.world.time - used.at : Infinity;
        if (kind === 'umbrella') {
            // Taken: the holder stands empty a moment, then a new umbrella grows up out of it.
            if (since < UMBRELLA_EMPTY_MS) return { ...idle, grow: 0 };
            return { ...idle, grow: since < UMBRELLA_EMPTY_MS + UMBRELLA_GROW_MS ? outBack((since - UMBRELLA_EMPTY_MS) / UMBRELLA_GROW_MS) : 1 };
        }
        if (kind === 'cheese') {
            // Smaller with every bite (frames 1-3 of the bite sheet); its smell stays while it lasts.
            if (!used) return idle;
            return { frame: `${live.used}-${Math.min(CHEESE_BITES, used.count)}` };
        }
        // The hourglass turns for each rat that stops at it, from the moment that rat stopped.
        let turned: number | undefined;
        for (const rat of this.world.rats) {
            if (rat.busy?.what === 'wait' && rat.c === c && rat.r === r && !rat.saved && !rat.died) turned = Math.max(turned ?? -1, rat.busy.at);
        }
        if (turned !== undefined && this.world.time - turned < HOURGLASS_MS) {
            return { frame: `${live.used}-${Math.min(live.usedFrames - 1, Math.floor((this.world.time - turned) / live.usedMs))}` };
        }
        return idle;
    }

    /** A rat's pose while it stops at a new piece: waiting at the hourglass, sniffing, nibbling. */
    private busyPose(rat: Rat): string | undefined {
        const busy = rat.busy;
        if (!busy || rat.moving || rat.saved || rat.died) return undefined;
        const since = this.world.time - busy.at;
        if (busy.what === 'wait') {
            // Every third stop or so the rat yawns instead (frame 0 and 11 are the wait's frame 0).
            const yawns = (rat.id * 7 + Math.floor(busy.at / 997)) % 3 === 0 && this.textures.get(ATLAS).has('rat-yawn-11');
            if (yawns) return `rat-yawn-${Math.min(11, Math.floor(since / YAWN_FRAME_MS))}`;
            return `rat-wait-${Math.floor(since / WAIT_FRAME_MS) % 8}`;
        }
        if (busy.what === 'sniff') return `rat-sniff-${Math.min(7, Math.floor((since / SNIFF_MS) * 8))}`;
        return `rat-nibble-${Math.floor(since / NIBBLE_FRAME_MS) % 8}`;
    }

    /** The umbrella a rat has: flying onto its back, carried there, or folding away after a glide. */
    private drawUmbrellaOn(rat: Rat, body: { x: number; y: number }) {
        if (!rat.umbrella) {
            this.umbrellaTook.delete(rat.id);
            return;
        }
        let took = this.umbrellaTook.get(rat.id);
        if (!took) {
            // The holder it came from is the umbrella used just now nearest the rat.
            let best: { at: number; c: number; r: number } | undefined;
            for (const [key, use] of this.world.used) {
                const [c, r] = key.split(',').map(Number);
                if (this.world.items[r]?.[c]?.kind !== 'umbrella' || this.world.time - use.at > 120) continue;
                if (!best || Math.abs(c - rat.c) + Math.abs(r - rat.r) < Math.abs(best.c - rat.c) + Math.abs(best.r - rat.r)) best = { at: use.at, c, r };
            }
            took = best ?? { at: -Infinity, c: rat.c, r: rat.r };
            this.umbrellaTook.set(rat.id, took);
        }
        const since = this.world.time - took.at;
        const back = { x: body.x - rat.dir * 3, y: body.y - 5 };
        this.view.drawUmbrellaFlight(took.c, took.r, back.x, back.y, rat.dir, since);
        if (since >= UMBRELLA_SETTLE.from) this.view.drawCarried(body.x, body.y, rat.dir, clamp01((since - UMBRELLA_SETTLE.from) / UMBRELLA_SETTLE.ms), ratProgress(rat).c);
    }

    /** A rat drifting down under its open umbrella: true when drawn here. */
    private drawGlide(rat: Rat): boolean {
        const gliding = rat.moving && rat.kind === 'fall' && rat.glided && !rat.saved && !rat.died;
        if (!gliding) {
            if (this.glideAt.has(rat.id) && !rat.saved && !rat.died) {
                this.glideEnd.set(rat.id, this.world.time);
                playPiece('umbrella-fold');
            }
            this.glideAt.delete(rat.id);
            return false;
        }
        if (!this.textures.get(ATLAS).has('rat-glide-0')) return false;
        const start = this.glideAt.get(rat.id) ?? this.world.time;
        if (!this.glideAt.has(rat.id)) playPiece('umbrella-open');
        this.glideAt.set(rat.id, start);
        const since = this.world.time - start;
        const step = Math.floor(since / GLIDE_FRAME_MS);
        const index = step < GLIDE_OPEN ? step : GLIDE_OPEN + ((step - GLIDE_OPEN) % GLIDE_LOOP);
        const p = ratProgress(rat);
        const x = ORIGIN_X + p.c * TILE + TILE / 2;
        const feet = ORIGIN_Y + (p.r + 1) * TILE - 1;
        // The swing builds up after the canopy opens, a slow sway with a little quicker wobble on it.
        const s = since / 1000;
        const settle = clamp01(since / 500);
        const swing = settle * (0.16 * Math.sin(s * 4.1) + 0.04 * Math.sin(s * 9.3 + 1));
        const drift = 5 * Math.sin(s * 2.3) * settle;
        const pop = 0.75 + 0.25 * outBack(since / GLIDE_POP_MS);
        const breathe = 1 + 0.02 * Math.sin(s * 5.2);
        const flip = rat.dir === -1;
        const size = 192 * 0.42;
        const hangX = x + (flip ? -1 : 1) * (GLIDE_HANG.x - 0.5) * size + drift;
        const hangY = feet - RAT_BODY - (GLIDE_PIVOT - GLIDE_HANG.y) * size;
        this.view.drawRatHung(`rat-glide-${index}`, hangX, hangY, flip, GLIDE_HANG.x, GLIDE_HANG.y, swing, pop * breathe, pop);
        return true;
    }

    /**
     * A one-off effect sheet at `x`,`y`: `oy` 1 stands it on that point (dust on a floor), 0.5
     * centres it there. `width` overrides the drawn width (a wall's dust spans the wall).
     */
    private effect(sheet: FxSheet, x: number, y: number, oy: number, width?: number) {
        if (!this.textures.get(ATLAS).has(`${sheet}-0`)) return;
        const image = this.add.image(x, y, ATLAS, `${sheet}-0`).setOrigin(0.5, oy).setDepth(FX[sheet].depth);
        image.setScale((width ?? FX[sheet].width) / image.frame.realWidth);
        this.effects.push({ sheet, start: this.elapsed, image });
    }

    private drawEffects() {
        this.effects = this.effects.filter((fx) => {
            const index = Math.floor((this.elapsed - fx.start) / SHEET_FRAME_MS);
            if (index >= FX[fx.sheet].count) {
                fx.image.destroy();
                return false;
            }
            fx.image.setFrame(`${fx.sheet}-${index}`);
            return true;
        });
    }

    /**
     * The moment a rat turns: a gate it walked into nods, a box it ran into shudders. The gate
     * sheet is drawn the way the gate points; the box is hit on the side the rat came from.
     */
    private listenTurns() {
        for (const rat of this.world.rats) {
            if (rat.saved || rat.died) continue;
            const was = this.ratDirs.get(rat.id);
            this.ratDirs.set(rat.id, rat.dir);
            if (was === undefined || was === rat.dir) continue;
            const here = this.world.items[rat.r]?.[rat.c];
            if (here?.kind === 'gate') {
                playPiece('gate');
                this.juice.kick(rat.c, rat.r, 'gate', this.world.time);
                this.animatePiece(rat.c, rat.r, 'gate-nod', this.world.time + SHEET_FRAME_MS, false, here.dir === -1);
                continue;
            }
            if (this.world.items[rat.r]?.[rat.c + was]?.kind === 'block') {
                this.juice.kick(rat.c + was, rat.r, 'box', this.world.time);
                this.animatePiece(rat.c + was, rat.r, 'block-bump', this.world.time + SHEET_FRAME_MS, false, was === -1);
            }
        }
    }

    /** A landing on a piece: hay squashes, a plank sags, a box's lid gives under the rat. */
    private onLanding(c: number, r: number) {
        const here = this.world.items[r]?.[c]?.kind;
        if (here === 'hay') {
            playPiece('hay');
            this.juice.straw(c, r);
            this.animatePiece(c, r, 'hay', this.world.time + SHEET_FRAME_MS);
        } else if (here === 'plank') {
            playPiece('plank');
            this.juice.kick(c, r, 'plank-land', this.world.time);
            this.animatePiece(c, r, 'plank', this.world.time + SHEET_FRAME_MS);
        }
        else if (this.world.items[r + 1]?.[c]?.kind === 'block') this.animatePiece(c, r + 1, 'block-land', this.world.time + SHEET_FRAME_MS);
    }

    /** A finger held still on a cell removes the piece there, without waiting for release. */
    private checkLongPress() {
        const press = this.press;
        if (!press || this.elapsed - press.at < LONG_PRESS_MS) return;
        this.press = null;
        if (this.frozen || this.overlayShown) return;
        const pointer = this.input.manager.pointers.find((item) => item.id === press.id);
        const cell = pointer ? this.pointerCell(pointer) : null;
        if (!cell || cell.c !== press.c || cell.r !== press.r) return;
        this.useCell(cell.c, cell.r, 'right');
    }

    private toolText(x: number, y: number) {
        const text = this.add.text(x, y, '', {
            fontFamily: FONT,
            fontSize: this.mobileHud ? '22px' : '18px',
            color: WHITE_HEX,
            fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(8);
        text.setResolution(2);
        return text;
    }

    private bindTool(id: Tool, x: number, y: number, w: number, h: number) {
        const zone = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).setDepth(9);
        zone.on('pointerover', () => { this.uiHover = id; });
        zone.on('pointerout', () => { if (this.uiHover === id) this.uiHover = null; });
        zone.on('pointerup', () => {
            if (this.tool !== id) play('tick');
            this.tool = id;
        });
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
        play('start');
    }

    private restartLevel() {
        play('ui-back');
        this.scene.restart();
    }

    /**
     * When a rat starts its step onto a spring, start the spring's push so that its
     * launch frame lands on the moment the rat arrives and takes off.
     */
    private listenSprings() {
        for (const rat of this.world.rats) {
            if (rat.saved || rat.died || !rat.moving) continue;
            const move = `${rat.fromC},${rat.fromR}>${rat.toC},${rat.toR}:${rat.kind}`;
            if (this.ratMoves.get(rat.id) === move) continue;
            this.ratMoves.set(rat.id, move);
            const kind = this.world.items[rat.toR]?.[rat.toC]?.kind;
            // A rat running up a ramp: its board gives as the paws reach the slope.
            if (kind === 'ramp' && rat.kind === 'walk') {
                this.animatePiece(rat.toC, rat.toR, 'ramp', this.world.time + (1 - rat.t) * WALK_MS * 0.5);
                this.juice.kick(rat.toC, rat.toR, 'ramp', this.world.time + (1 - rat.t) * WALK_MS * 0.5);
            }
            if (kind !== 'spring' && kind !== 'catapult') continue;
            const duration = rat.kind === 'fall' ? FALL_MS : rat.kind === 'hop' ? HOP_MS : WALK_MS;
            const arrival = this.world.time + (1 - rat.t) * duration;
            if (kind === 'catapult') {
                this.catapultFire.set(`${rat.toC},${rat.toR}`, arrival);
                this.animatePiece(rat.toC, rat.toR, 'catapult', arrival);
                continue;
            }
            this.springPush.set(`${rat.toC},${rat.toR}`, arrival - SPRING_LAUNCH_FRAME * SPRING_FRAME_MS);
        }
    }

    /**
     * How a spring changes a rat's look: it hops up onto the platform, lands and crouches while
     * the spring compresses under it, then is thrown off (the launch curve takes over from there).
     * `lift` raises the rat's feet; `frame` overrides its pose.
     */
    private springPose(rat: Rat): { lift: number; frame?: string } {
        const height = (c: number, r: number): number | null =>
            this.world.items[r]?.[c]?.kind === 'spring' ? springStandHeight(this.springFrame(c, r)) : null;
        if (rat.saved || rat.died) return { lift: 0 };
        const ease = (k: number) => {
            const s = Math.max(0, Math.min(1, k));
            return s * s * (3 - 2 * s);
        };
        // Ramps: the rat runs up the slope it is crossing, and its hop leaves from that height.
        const ramp = (c: number, r: number) => {
            const item = this.world.items[r]?.[c];
            return item?.kind === 'ramp' ? item.dir : null;
        };
        if (rat.moving) {
            const t = Math.max(0, Math.min(1, rat.t));
            const toRamp = ramp(rat.toC, rat.toR);
            if (toRamp !== null && rat.kind === 'walk') {
                return { lift: rampSurface(this, toRamp, (rat.fromC - rat.toC) * TILE * (1 - t)) };
            }
            const fromRamp = ramp(rat.fromC, rat.fromR);
            if (fromRamp !== null && rat.kind === 'hop' && rat.hopPath.length <= 2) {
                return { lift: rampSurface(this, fromRamp, 0) * (1 - t) };
            }
            if (fromRamp !== null && rat.kind === 'walk') {
                return { lift: rampSurface(this, fromRamp, (rat.toC - rat.fromC) * TILE * t) };
            }
        } else {
            const here = ramp(rat.c, rat.r);
            if (here !== null) return { lift: rampSurface(this, here, 0) };
        }
        if (!rat.moving) {
            const here = height(rat.c, rat.r);
            return here === null ? { lift: 0 } : { lift: here, frame: 'rat-jump-4' };
        }
        const t = Math.max(0, Math.min(1, rat.t));
        const from = height(rat.fromC, rat.fromR);
        // A multi-cell launch starts its flight curve on the platform itself (see drawRat).
        if (rat.kind === 'hop') return { lift: rat.hopPath.length > 2 || from === null ? 0 : from * (1 - t) };
        const to = height(rat.toC, rat.toR);
        if (to !== null && rat.kind === 'walk') {
            if (t < HOP_ON_START) return { lift: 0 };
            const s = (t - HOP_ON_START) / HOP_ON_LENGTH;
            if (s < 1) return { lift: to * ease(s) + HOP_ON_ARC * Math.sin(s * Math.PI), frame: s < 0.5 ? 'rat-jump-1' : 'rat-jump-3' };
            return { lift: to, frame: 'rat-jump-4' };
        }
        if (to !== null) return { lift: to * ease(t), frame: 'rat-jump-3' };
        return { lift: from === null ? 0 : from * ease((0.5 - t) / 0.35) };
    }

    /** True when the cell is right under a loose ceiling brick that is still up: a plank there holds it. */
    private propsLoose(c: number, r: number): boolean {
        return !!this.world.traps?.looses.some((loose) => loose.c === c && loose.r === r - 1 && loose.state === 'hang');
    }

    private springFrame(c: number, r: number): number {
        const fired = this.catapultFire.get(`${c},${r}`);
        if (fired !== undefined) return this.world.time >= fired && this.world.time < fired + CATAPULT_FIRE_MS ? 1 : 0;
        const start = this.springPush.get(`${c},${r}`);
        if (start === undefined) return 0;
        const frame = Math.floor((this.world.time - start) / SPRING_FRAME_MS);
        return frame >= 0 && frame < SPRING_FRAMES ? frame : 0;
    }

    /** A thud when a falling wall stops: sealing the walk, or resting on a block. */
    private listenSlabs() {
        this.world.slabs.forEach((slab, index) => {
            const seen = this.slabSeen[index] ?? { top: slab.top, movedAt: -1, landed: false, snapped: false };
            this.slabSeen[index] = seen;
            const x = ORIGIN_X + ((slab.c0 + slab.c1 + 1) / 2) * TILE;
            // The moment it drops, its chains burst (slab-chains.ts draws them).
            if (!seen.snapped && this.world.running && this.world.time - this.world.runAt >= SLAB_HANG && (slab.top !== slab.home || slab.acc > 0)) {
                seen.snapped = true;
                playPiece('chain');
                this.decor.nudge(x, 0.25);
            }
            if (slab.top !== seen.top) {
                seen.top = slab.top;
                seen.movedAt = this.elapsed;
                seen.landed = false;
                if (slab.top + slab.h - 1 >= slab.seal) {
                    seen.landed = true;
                    play('slab');
                    this.slabDust(slab);
                    this.decor.nudge(x, 1);
                }
                return;
            }
            if (!seen.landed && seen.movedAt >= 0 && this.elapsed - seen.movedAt > SLAB_REST_MS) {
                seen.landed = true;
                play('slab');
                this.slabDust(slab);
                this.decor.nudge(x, 0.8);
            }
        });
    }

    /** On a win the result waits until the last rat has dived into the burrow. */
    private updateCageDoor(): boolean {
        if (this.world.finished !== 'win') return true;
        return this.world.rats.filter((rat) => rat.saved).every((rat) => rat.exit >= CAGE_ENTRY_MS);
    }

    /** Stone dust bursting out from under a falling wall that has come down. */
    private slabDust(slab: World['slabs'][number]) {
        const width = (slab.c1 - slab.c0 + 1) * TILE;
        const x = ORIGIN_X + slab.c0 * TILE + width / 2;
        this.effect('slab-dust', x, ORIGIN_Y + (slab.top + slab.h) * TILE, 1, width + 2 * TILE);
    }

    /** A little burst of gold where each rat reaches the cage. */
    private listenSaved() {
        for (const rat of this.world.rats) {
            if (!rat.saved || this.savedSeen.has(rat.id)) continue;
            this.savedSeen.add(rat.id);
            this.burst(rat.c, rat.r);
            this.effect('fx-saved', ORIGIN_X + rat.c * TILE + TILE / 2, ORIGIN_Y + rat.r * TILE + TILE / 2, 0.5);
        }
    }

    /** One button: «Пуск» before the run, then it switches between normal and double speed. */
    private startOrSpeed() {
        if (this.frozen) return;
        if (!this.world.running) this.begin();
        else this.toggleSpeed();
    }

    private toggleSpeed() {
        if (!this.world.running || this.frozen) return;
        this.fast = !this.fast;
        this.registry.set('fast', this.fast);
        play('speed');
    }

    /** Shown hints and lost runs on this level, kept across «Заново» until the level is won. */
    private levelTry(): LevelTry {
        const all = (this.registry.get('levelTries') as Record<number, LevelTry> | undefined) ?? {};
        if (!all[this.levelId]) {
            all[this.levelId] = { hints: 0, fails: 0, known: [] };
            this.registry.set('levelTries', all);
        }
        all[this.levelId].known ??= [];
        return all[this.levelId];
    }

    private hintPlan(): SolutionStep[] | null {
        if (this.plan === undefined) this.plan = findSolution(this.source);
        return this.plan;
    }

    /** Each press reveals one more piece of a known winning build. */
    private showHint() {
        if (this.editorTest || this.world.finished || this.overlayShown) return;
        if (!this.source.tutorial && !hasHat('cap')) {
            play('ui-back');
            this.say('Подсказки даёт кепка — она в лавке');
            return;
        }
        const plan = this.hintPlan();
        if (!plan) {
            this.say('Для этого уровня подсказки нет');
            return;
        }
        if (this.hintsShown >= plan.length) {
            this.say('Показаны все детали решения');
            return;
        }
        // The tricorn is a map: the whole build at once, for the price of one hint.
        const map = !this.source.tutorial && hasHat('pirate');
        this.hintsShown = map ? plan.length : this.hintsShown + 1;
        if (!this.source.tutorial) this.levelTry().hints = this.hintsShown;
        const next = plan[map ? 0 : this.hintsShown - 1].item.kind;
        if (this.toolOrder.includes(next)) this.tool = next;
        play('hint');
        this.say(map ? 'Треуголка: вся сборка на поле' : `Подсказка ${this.hintsShown} из ${plan.length}: поставь деталь на мерцающее место`);
    }

    /**
     * Where «Дальше» goes: the next level, unless that is in a chapter still locked; then the first
     * level of this chapter not passed yet, if any.
     */
    private nextOpenLevel(): LevelDef | undefined {
        const stars = (this.registry.get('stars') as StarMap | undefined) ?? {};
        const next = nextLevel(this.levelId);
        const zone = next ? zoneById(next.zone) : undefined;
        if (next && zone) {
            const index = levelsIn(next.zone).findIndex((level) => level.id === next.id);
            if (next.zone === this.source.zone ? levelOpen(next.zone, index, stars) : zoneOpen(zone, stars)) return next;
        }
        if (zonePassed(this.source.zone, stars)) return undefined;
        const here = levelsIn(this.source.zone);
        return here.find((level, index) => stars[level.id] === undefined && levelOpen(this.source.zone, index, stars));
    }

    private say(text: string) {
        this.notice = { text, until: this.elapsed + NOTICE_MS };
    }

    private leave() {
        if (this.leaving) return;
        this.leaving = true;
        this.scene.start(this.editorTest ? 'Editor' : 'LevelSelect');
    }

    private editLevel() {
        if (this.leaving || this.editorTest) return;
        const draft = draftFromLevel(this.source);
        saveCurrent(draft);
        this.registry.set('workshopDraft', draft);
        this.leaving = true;
        this.scene.start('Editor');
    }

    /** The board cell under a pointer, in world coordinates (the canvas may be zoomed). */
    private pointerCell(pointer: Phaser.Input.Pointer): { c: number; r: number } | null {
        const p = worldPoint(this, pointer);
        return this.cellAt(p.x, p.y);
    }

    private cellAt(x: number, y: number): { c: number; r: number } | null {
        const c = Math.floor((x - ORIGIN_X) / TILE);
        const r = Math.floor((y - ORIGIN_Y) / TILE);
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
        return { c, r };
    }

    update(_time: number, delta: number) {
        this.updateCameras(delta);
        this.coach?.update(delta);
        // Fixed steps, the same as the level checker's, however fast the screen draws; a long stall
        // (a hidden tab) is not caught up all at once.
        const before = this.world.saved;
        const speed = this.fast && this.world.running ? 2 : 1;
        this.simAcc = Math.min(this.simAcc + delta * speed, SIM_STEP_MS * 8);
        while (this.simAcc >= SIM_STEP_MS) {
            tick(this.world, SIM_STEP_MS);
            this.simAcc -= SIM_STEP_MS;
        }
        this.elapsed += delta;
        this.checkLongPress();

        if (this.world.saved > before) {
            // Each rat in the cage is one note higher, so the run audibly builds toward the win.
            for (let index = before; index < this.world.saved; index++) {
                this.time.delayedCall((index - before) * 90, () => playSaved(index));
            }
        }
        this.listenSaved();
        this.listenSlabs();
        this.listenSprings();
        this.listenTurns();
        this.listenJumps();
        this.listenSteps();
        this.listenBusy();
        this.listenTraps();
        this.cinema.update(this.world, delta);
        this.decor.update(this.elapsed);

        if (this.world.finished && !this.frozen) {
            this.frozen = true;
            gameplay(false);
            this.freezeT = 0;
            if (!this.editorTest) this.recordResult();
            if (this.world.finished === 'win') {
                this.time.delayedCall(260, () => playWin());
            } else {
                play('squeak');
                this.time.delayedCall(70, () => play('fall'));
                this.time.delayedCall(380, () => play('lose'));
            }
        }
        const doorShut = this.updateCageDoor();
        if (this.frozen && !this.overlayShown) {
            this.freezeT += delta;
            if (this.freezeT > 620 && doorShut) this.openOverlay();
        }

        this.drawWorld();
        this.drawEffects();
        this.drawToolbar();
        this.drawHud();
        this.syncCameraLayers();
    }

    private drawWorld() {
        const g = this.fx;
        const level = this.world.level;
        const view = this.view;
        g.clear();
        this.hatLayer.clear();
        view.begin();
        view.drawTraps(this.world, this.elapsed);
        view.updateGlints(this.elapsed);
        this.trapView?.update(this.game.loop.delta);

        const deadly = level.traps?.cliff?.deadly;
        if (deadly && !this.world.finished) drawFallMarks(g, deadlyLips(this.world, deadly), this.elapsed);

        // No shaft outline and no "put a block here" corners under falling walls:
        // working out how to stop one is part of the puzzle.
        for (const slide of this.world.slides) {
            for (const home of slide.homes) {
                if (!slideCovers(slide, home.c, home.r)) drawSlideMark(g, ORIGIN_X, ORIGIN_Y, home.c, home.r, slide.dc, slide.dr);
            }
        }

        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed / 200);
        if (!this.world.running) {
            for (const [c, r] of level.guide) {
                if (!this.world.items[r][c]) view.drawPiece('block', 1, c, r, 0.35 + 0.35 * pulse, this.elapsed, false);
            }
        }

        if (this.plan && !this.world.finished) {
            for (const step of this.plan.slice(0, this.hintsShown)) {
                const placed = this.world.items[step.r][step.c];
                const dir = itemDir(step.item);
                if (placed && placed.kind === step.item.kind && itemDir(placed) === dir) continue;
                g.lineStyle(2, GOLD, 0.45 + 0.45 * pulse);
                g.strokeRoundedRect(ORIGIN_X + step.c * TILE + 2, ORIGIN_Y + step.r * TILE + 2, TILE - 4, TILE - 4, 6);
                view.drawPiece(step.item.kind, dir, step.c, step.r, 0.3 + 0.35 * pulse, this.elapsed, false);
            }
        }

        // Rats first, so each launcher knows which rats are flying its path right now.
        const riders = new Map<string, Array<{ x: number; y: number }>>();
        for (const rat of this.world.rats) {
            // Shaft falls and deaths on spikes or saws have their own sheets (rat-cinema.ts).
            if (this.trapView?.hides(rat)) continue;
            if (this.drawGlide(rat)) continue;
            // After a glide the umbrella folds away over the shoulder, whatever pose the landing takes.
            const end = this.glideEnd.get(rat.id);
            if (end !== undefined && !rat.saved && !rat.died) {
                const p = ratProgress(rat);
                view.drawFolding(ORIGIN_X + p.c * TILE + TILE / 2, ORIGIN_Y + (p.r + 1) * TILE - 1 - RAT_BODY, rat.dir, this.world.time - end);
            }
            if (this.cinema.drawRat(rat, this.world)) continue;
            const start = rat.hopPath[0];
            const fromSpring = start && this.world.items[start[1]]?.[start[0]]?.kind === 'spring';
            const pose = this.springPose(rat);
            const fallPose = this.cinema.poseFrame(rat, this.world);
            const squash = this.cinema.inContact(rat, this.world) ? 0 : this.landingSquash(rat);
            const trapPose = this.trapView?.pose(rat);
            const body = view.drawRat(rat, this.world, pose.lift, fromSpring ? springStandHeight(SPRING_LAUNCH_FRAME) : 0, squash, trapPose ?? this.busyPose(rat) ?? fallPose ?? pose.frame);
            // An umbrella taken from its holder hops onto the rat's back and rides there until it opens;
            // after a glide it folds away over the shoulder.
            if (body && !rat.saved && !rat.died) this.drawUmbrellaOn(rat, body);
            if (body && this.hat && !this.paintedHats) drawHat(this.hatLayer, this.hat, body.x, body.y, rat.dir);
            if (body && start && rat.moving && rat.kind === 'hop') {
                const key = `${start[0]},${start[1]}`;
                riders.set(key, [...(riders.get(key) ?? []), body]);
            }
        }

        for (const key of riders.keys()) this.lastRidden.set(key, this.world.time);

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const item = this.world.items[r][c];
                if (!item) continue;
                // Inside a mirror a piece is drawn the way it was set, though it acts the other way.
                const shown = this.world.traps?.mirror?.looks.get(`${c},${r}`) ?? itemDir(item);
                if (item.kind === 'plank' && this.propsLoose(c, r)) view.drawProp(c, r, 1);
                else view.drawPiece(item.kind, shown, c, r, 1, this.elapsed, this.world.running, this.springFrame(c, r), this.pieceFrame(c, r), this.juice.pose(item.kind, c, r, this.world.time, this.elapsed));
                // After a rat has flown the path, its lights come back gently instead of all at once.
                const key = `${c},${r}`;
                const ridden = this.lastRidden.get(key);
                const back = riders.has(key) || ridden === undefined ? 1 : Math.min(1, (this.world.time - ridden) / LIGHTS_BACK_MS);
                this.drawPreview(item, c, r, 0.9 * back, false, riders.get(key));
            }
        }

        if (this.hover && !this.frozen && !this.world.items[this.hover.r][this.hover.c]) {
            const { c, r } = this.hover;
            if (canPlace(this.world, c, r) && this.world.left[this.tool] > 0) {
                const ghost = makeItem(this.tool, 1);
                if (ghost.kind === 'plank' && this.propsLoose(c, r)) view.drawProp(c, r, 0.45);
                else view.drawPiece(ghost.kind, itemDir(ghost), c, r, 0.45, this.elapsed, false);
                this.drawPreview(ghost, c, r, 0.55, true);
            } else if (!canPlace(this.world, c, r)) {
                g.lineStyle(1, WHITE, 0.25);
                g.strokeRect(ORIGIN_X + c * TILE + 2, ORIGIN_Y + r * TILE + 2, TILE - 4, TILE - 4);
            }
        }

        this.juice.draw(this.world, this.elapsed);

        // Painted hats go on every rat drawn above, in any pose; the code-drawn ones are the fallback.
        this.paintedHats = view.drawHats(this.hat);
        view.end();
        if (this.trapView) {
            const shown = this.plan && !this.world.finished ? this.plan.slice(0, this.hintsShown) : [];
            this.trapView.ghostLights = shown
                .filter((step) => step.item.kind === 'lantern' && this.world.items[step.r][step.c]?.kind !== 'lantern')
                .map((step) => [step.c, step.r] as [number, number]);
        }
        this.trapView?.updateOver();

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

        // Dust kicked up at take-off and landing: soft puffs that spread and fade.
        for (const puff of this.dust) {
            const k = (this.world.time - puff.at) / DUST_MS;
            if (k < 0 || k >= 1) continue;
            const alpha = 0.7 * (1 - k) * (1 - k);
            // Two little clouds rolling out to either side of the feet, plus a faint low haze.
            for (const side of [-1, 1]) {
                for (const [spread, rise, size] of [[1, 1, 1], [0.6, 1.6, 0.7]] as const) {
                    const x = puff.x + side * (5 + k * 16) * spread;
                    const y = puff.y - 2 - k * 6 * rise;
                    g.fillStyle(0xa48c6a, alpha * 0.45);
                    g.fillCircle(x, y, (4 + k * 6) * size);
                    g.fillStyle(0xeadcc0, alpha * 0.8);
                    g.fillCircle(x, y - 1, (2 + k * 3.5) * size);
                }
            }
            g.fillStyle(0xd9c7a4, alpha * 0.25);
            g.fillEllipse(puff.x, puff.y - 1, 22 + k * 26, 5 + k * 3);
        }
        this.dust = this.dust.filter((puff) => this.world.time - puff.at < DUST_MS);
    }

    /**
     * Take-offs and landings of multi-cell launches: a puff of dust under the feet, and a
     * short squash when the rat touches down on solid ground.
     */
    private listenJumps() {
        for (const rat of this.world.rats) {
            // The push itself: a spring's jump or a fan's gust, once per launch.
            if (rat.moving && rat.kind === 'hop' && !rat.saved && !rat.died && this.takeoffs.get(rat.id) !== rat.hopPath) {
                this.takeoffs.set(rat.id, rat.hopPath);
                const [c, r] = rat.hopPath[0] ?? [rat.fromC, rat.fromR];
                const launcher = this.world.items[r]?.[c]?.kind;
                const at = ORIGIN_X + (c + 0.5) * TILE;
                if (launcher === 'spring') {
                    play('spring');
                    this.decor.nudge(at, 0.35);
                }
                if (launcher === 'fan') {
                    play('fan');
                    this.decor.nudge(at, 0.2);
                }
                if (launcher === 'catapult') {
                    playPiece('catapult');
                    this.juice.kick(c, r, 'catapult', this.world.time);
                    this.decor.nudge(at, 0.5);
                }
            }
            const was = this.ratKinds.get(rat.id);
            const now = rat.saved || rat.died ? 'gone' : rat.moving ? rat.kind : 'still';
            this.ratKinds.set(rat.id, now);
            if (was === undefined || was === now) continue;
            if (now === 'hop' && rat.hopPath.length > 2 && !this.airborne.has(rat.id)) {
                this.airborne.add(rat.id);
                const [c, r] = rat.hopPath[0];
                this.landDust(c, r);
            }
            if (now === 'fall' && !this.fallFrom.has(rat.id)) this.fallFrom.set(rat.id, rat.fromR);
            const grounded = now === 'walk' || now === 'still' || now === 'gone';
            // Touch-down after a launch, straight from the arc or after dropping further.
            if (this.airborne.has(rat.id) && grounded) {
                this.airborne.delete(rat.id);
                this.fallFrom.delete(rat.id);
                if (now === 'gone') continue;
                this.landDust(rat.c, rat.r);
                this.landedAt.set(rat.id, this.world.time);
                this.onLanding(rat.c, rat.r);
                continue;
            }
            // A plain drop off a ledge: a squash on landing, and dust from two cells up or more.
            const from = this.fallFrom.get(rat.id);
            if (from !== undefined && grounded) {
                this.fallFrom.delete(rat.id);
                if (now === 'gone') continue;
                this.landedAt.set(rat.id, this.world.time);
                this.onLanding(rat.c, rat.r);
                if (rat.r - from >= 2) this.landDust(rat.c, rat.r);
            }
        }
    }

    /** Dust where a rat touched down: the painted sheet, or the drawn puffs without it. */
    private landDust(c: number, r: number) {
        const x = ORIGIN_X + c * TILE + TILE / 2;
        const y = ORIGIN_Y + (r + 1) * TILE;
        if (this.textures.get(ATLAS).has('fx-land-0')) this.effect('fx-land', x, y, 1);
        else this.dust.push({ x, y, at: this.world.time });
    }

    /** Trap moments: their sounds and effects, and which traps this run found. */
    private listenTraps() {
        const traps = this.world.traps;
        if (!traps) return;
        const events: TrapEvent[] = traps.events.splice(0);
        this.trapView?.onEvents(events);
        const heard = new Set<Sfx>();
        for (const event of events) {
            const sound = TRAP_SOUND[event.kind];
            if (sound && !heard.has(sound)) {
                heard.add(sound);
                play(sound);
            }
            if (event.trap && !this.levelTry().known.includes(event.trap)) this.newTraps.add(event.trap);
            const kind = event.trap ? TRAP_OF_ID[event.trap.split('@')[0]] : undefined;
            if (kind && noteTrap(kind)) this.say('Новый подвох в книге! 🧀 +5');
        }
    }

    /** A rat stopping at a new piece: the hourglass turns with a clink and runs, the cheese is sniffed and bitten. */
    private listenBusy() {
        for (const rat of this.world.rats) {
            const busy = rat.busy;
            if (!busy || rat.saved || rat.died || this.busySeen.get(rat.id) === busy.at) continue;
            this.busySeen.set(rat.id, busy.at);
            if (busy.what === 'wait') {
                playPiece('hourglass');
                this.juice.kick(rat.c, rat.r, 'hourglass', this.world.time);
            }
            if (busy.what === 'sniff') playPiece('cheese');
            if (busy.what === 'nibble') {
                const at = [rat.c, rat.c + rat.dir, rat.c - rat.dir].find((c) => this.world.items[rat.r]?.[c]?.kind === 'cheese');
                if (at !== undefined) this.juice.kick(at, rat.r, 'cheese', this.world.time);
            }
        }
    }

    /** Two quiet paw ticks per cell walked, at a quarter and three quarters of the stride; a knock on each rung climbed. */
    private listenSteps() {
        for (const rat of this.world.rats) {
            if (rat.saved || rat.died || !rat.moving) continue;
            if (rat.kind === 'climb') {
                const key = `${rat.fromC},${rat.fromR}>${rat.toR}:climb`;
                if (rat.t < 0.2 || this.stepKeys.get(rat.id) === key) continue;
                this.stepKeys.set(rat.id, key);
                playPiece('ladder');
                const rung = this.world.items[rat.fromR]?.[rat.fromC]?.kind === 'ladder' ? rat.fromR : rat.toR;
                if (this.world.items[rung]?.[rat.fromC]?.kind === 'ladder') this.juice.kick(rat.fromC, rung, 'rung', this.world.time);
                continue;
            }
            if (rat.kind !== 'walk') continue;
            // Stepping onto a plank over a gap: one knock of wood under the paws.
            if (rat.t >= 0.5 && this.world.items[rat.toR]?.[rat.toC]?.kind === 'plank') {
                const onto = `${rat.fromC},${rat.fromR}>${rat.toC}:plank`;
                if (this.plankKeys.get(rat.id) !== onto) {
                    this.plankKeys.set(rat.id, onto);
                    playPiece('plank');
                    this.juice.kick(rat.toC, rat.toR, 'plank-step', this.world.time);
                }
            }
            const half = rat.t < 0.25 ? -1 : rat.t < 0.75 ? 0 : 1;
            if (half < 0) continue;
            const key = `${rat.fromC},${rat.fromR}>${rat.toC}:${half}`;
            if (this.stepKeys.get(rat.id) === key) continue;
            this.stepKeys.set(rat.id, key);
            playStep(((rat.fromC + 0.5) / COLS) * 1.2 - 0.6);
        }
    }

    /** 1 right after a landing, easing to 0 over a moment. */
    private landingSquash(rat: Rat): number {
        const at = this.landedAt.get(rat.id);
        if (at === undefined) return 0;
        const k = (this.world.time - at) / SQUASH_MS;
        return k >= 0 && k < 1 ? Math.sin((1 - k) * Math.PI * 0.5) : 0;
    }

    /**
     * Where a piece sends a rat: running golden lights for launchers, and for a ladder an arrow
     * only on the side rats really step off, found by playing the build through off screen.
     */
    private drawPreview(item: Item, c: number, r: number, alpha: number, ghost = false, riders: Array<{ x: number; y: number }> = []) {
        // The lights show what a piece really does: before the run, a mirror already turns it round.
        const traps = this.world.traps;
        const acts = !this.world.running && traps?.mirrored(c, r) && 'dir' in item ? { ...item, dir: (item.dir === 1 ? -1 : 1) as Dir } : item;
        const cells = previewCells(this.world, c, r, acts);
        if (cells.length === 0) return;
        if (item.kind === 'ladder') {
            const used = this.ladderExits(ghost ? { c, r, item } : null).get(`${c},${r}`);
            for (const [nx, ny] of cells) {
                const dir: Dir = nx > c ? 1 : -1;
                if (!used?.has(dir)) continue;
                // Step aside while a rat climbs this ladder or walks out through the arrow.
                const key = `${nx},${ny}`;
                const busy = this.world.rats.some((rat) => !rat.saved && !rat.died && (
                    (rat.c === nx && rat.r === ny) || (rat.moving && rat.toC === nx && rat.toR === ny) || (rat.c === c && rat.kind === 'climb' && rat.moving)
                ));
                if (busy) this.arrowBusy.set(key, this.world.time);
                const since = this.arrowBusy.get(key);
                const back = busy ? 0 : since === undefined ? 1 : Math.min(1, (this.world.time - since) / LIGHTS_BACK_MS);
                if (back > 0.01) this.view.drawExitArrow(nx, ny, dir, this.elapsed, alpha * back);
            }
            return;
        }
        const lift = item.kind === 'spring' && cells.length > 1 ? springStandHeight(SPRING_LAUNCH_FRAME) : 0;
        drawGlowPath(this.fx, c, r, cells, ORIGIN_X, ORIGIN_Y, this.elapsed, alpha, lift, riders);
    }

    /** Ladder exits for the current build (plus a piece being hovered), cached per build. */
    private ladderExits(extra: { c: number; r: number; item: Item } | null): Map<string, Set<Dir>> {
        let key = '';
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const it = this.world.items[r][c];
                key += it ? `${it.kind[0]}${itemDir(it)}` : '.';
            }
        }
        if (extra) key += `|${extra.c},${extra.r}`;
        const cached = this.exitCache.get(key);
        if (cached) return cached;
        const items = this.world.items.map((row) => row.slice());
        if (extra) items[extra.r][extra.c] = extra.item;
        const exits = traceLadderExits(this.world.level, items);
        if (this.exitCache.size > 16) this.exitCache.clear();
        this.exitCache.set(key, exits);
        return exits;
    }

    private drawToolbar() {
        this.toolOrder.forEach((tool) => {
            const slot = this.slots.get(tool);
            if (!slot) return;
            const chosen = this.tool === tool;
            const empty = this.world.left[tool] <= 0 && !chosen;
            slot.active.setVisible(chosen || this.uiHover === tool);
            slot.normal.setVisible(!slot.active.visible);
            for (const image of slot.icon) image.setAlpha(empty ? 0.35 : 1);
        });
        const startLabel = !this.world.running ? 'Пуск' : this.fast ? 'Обычно ×1' : 'Быстрее ×2';
        this.paintAction('reset');
        this.paintAction('start');
        const ready = !this.world.running && !this.world.finished;
        this.startLabel.setText(startLabel).setColor(ready ? '#2a1a08' : this.fast || this.uiHover === 'start' ? GOLD_HEX : WHITE_HEX);
        this.resetLabel.setColor(this.uiHover === 'reset' ? GOLD_HEX : WHITE_HEX);
    }

    /** «Пуск» glows gold until the run starts; after that both buttons are plain until hovered. */
    private paintAction(id: 'reset' | 'start') {
        const action = this.actions.get(id);
        if (!action) return;
        const ready = id === 'start' && !this.world.running && !this.world.finished;
        const hot = this.uiHover === id || (id === 'start' && this.fast && this.world.running);
        action.primary?.setVisible(ready).setAlpha(0.85 + 0.15 * Math.sin(this.elapsed / 160));
        action.hover.setVisible(!ready && hot);
        action.normal.setVisible(!ready && !hot).setAlpha(id === 'start' && this.world.finished ? 0.5 : 1);
    }
    private drawHud() {
        const level = this.world.level;
        this.counter.setText(`${this.world.saved} / ${level.quota}`);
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
        const notice = this.notice && this.elapsed < this.notice.until ? this.notice.text : null;
        const text = notice ?? (stuck ? 'Не выходит — поправь маршрут или нажми «Заново»' : level.hint);
        this.fitHint(text);
        this.hint.setColor(notice || stuck ? GOLD_HEX : WHITE_HEX);
    }

    /** The bar's line under the board: a long text takes a smaller size so it stays inside the bar. */
    private fitHint(text: string, force = false) {
        if (!force && this.hint.text === text) return;
        this.hint.setText(text);
        const sizes = this.mobileHud ? [20, 18, 16, 14, 12] : [15, 14, 13, 12];
        const maxHeight = this.mobileHud ? 36 : HINT_MAX_H;
        for (const size of sizes) {
            this.hint.setFontSize(size);
            if (this.hint.height <= maxHeight) break;
        }
    }

    /** Sparks out of the cage the rat at `c`,`r` has just reached. */
    private burst(c: number, r: number) {
        const cages = goalCages(this.world.level);
        const goal = cages.find((item) => c >= item.c0 && c <= item.c1 && r >= item.r0 && r <= item.r1) ?? cages[0];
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

    /** A loss costs the «с первой попытки» star; a win stores the best stars and starts a fresh try. */
    private recordResult() {
        const attempt = this.levelTry();
        if (this.world.finished !== 'win') {
            // A run that uncovered a trap for the first time is not held against the player.
            if (this.newTraps.size > 0) {
                attempt.known.push(...this.newTraps);
                this.say('Подвох найден! Эта попытка не считается');
                return;
            }
            attempt.fails++;
            if (attempt.fails === 1 && hasHat('bow')) this.say('Бантик: первая неудача не в счёт');
            return;
        }
        // Progress outside the stars: rats saved, the trap this level teaches, achievements.
        const starsBefore = { ...((this.registry.get('stars') as StarMap | undefined) ?? {}) };
        const walletBefore = cheese(starCheese(starsBefore));
        addSaved(this.world.saved);
        // Every trap on a level won goes in the book, met or cleverly avoided.
        for (const key of trapKeysOf(this.source.rows, this.source.traps)) noteTrap(key);
        // The bow forgives the first failed run on a level.
        const fails = hasHat('bow') ? Math.max(0, attempt.fails - 1) : attempt.fails;
        const stars = starsFor(attempt.hints, fails);
        this.earned = { stars, hints: attempt.hints, fails, cheese: 0 };
        const all = { ...((this.registry.get('stars') as StarMap | undefined) ?? {}) };
        const before = all[this.levelId] ?? 0;
        all[this.levelId] = Math.max(before, stars);
        this.registry.set('stars', all);
        saveStars(all);
        const notes: string[] = [];
        const extra = chefBonus((all[this.levelId] - before) * starValue(this.levelId));
        if (extra > 0) notes.push(`Колпак повара: 🧀 +${extra}`);
        const fresh = checkAchievements(all, (zone) => zonePassed(zone, all));
        if (fresh.length > 0) notes.push(`Достижение: «${fresh.map((a) => a.name).join('», «')}» · 🧀 +${fresh.reduce((s, a) => s + a.reward, 0)}`);
        if (notes.length > 0) this.say(notes.join(' · '));
        this.earned.cheese = cheese(starCheese(all)) - walletBefore;
        const tries = (this.registry.get('levelTries') as Record<number, LevelTry> | undefined) ?? {};
        delete tries[this.levelId];
    }

    private openOverlay() {
        if (this.overlayShown) return;
        this.overlayShown = true;
        const win = this.world.finished === 'win';
        const depth = 30;
        this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.72).setDepth(depth);

        // The panel's ornaments sit mid-edge, so it is scaled whole rather than stretched.
        const frame = this.add.image(W / 2, H / 2, ATLAS, 'panel').setDepth(depth + 1);
        frame.setScale(PANEL_W / frame.frame.realWidth);
        const panel = this.add.graphics().setDepth(depth + 1.5);
        panel.lineStyle(1.5, GOLD, 0.8);
        panel.lineBetween(W / 2 - 70, H / 2 - 12, W / 2 + 70, H / 2 - 12);

        const title = this.add.text(W / 2, H / 2 - 38, win ? 'МАРШРУТ ПРОЙДЕН' : this.world.lostBy === 'loop' ? 'КРЫСЫ ЗАБЛУДИЛИСЬ' : 'КРЫСА СОРВАЛАСЬ', {
            fontFamily: DISPLAY,
            fontSize: '32px',
            color: GOLD_HEX,
        }).setOrigin(0.5).setDepth(depth + 2);
        title.setResolution(2);
        title.setLetterSpacing(1);

        this.add.text(W / 2, H / 2 + 12, win
            ? this.world.level.win
            : this.world.lostBy === 'loop'
                ? 'Крысы ходят по кругу и до норы не доберутся. Поправь маршрут'
                : 'Этот путь крысу не уберёг. Поправь маршрут и попробуй ещё раз', {
            fontFamily: FONT,
            fontSize: '18px',
            color: WHITE_HEX,
            align: 'center',
            wordWrap: { width: 520 },
        }).setOrigin(0.5).setDepth(depth + 2);

        if (win && this.earned) {
            const earned = this.earned;
            const painted = this.textures.get(ATLAS).has('fx-star-0');
            for (let i = 0; i < 3; i++) {
                const x = W / 2 + (i - 1) * 40;
                if (!painted) {
                    drawStar(panel, x, H / 2 - 84, 15, i < earned.stars);
                    continue;
                }
                // Each star won fills with gold and flashes, one after another; the rest stay dark.
                const star = this.add.image(x, H / 2 - 84, ATLAS, 'fx-star-0').setDepth(depth + 2);
                const ref = animRef(this, 'fx-star-0');
                star.setScale(STAR_SIZE / (ref?.w ?? star.frame.realWidth));
                if (i >= earned.stars) continue;
                this.tweens.addCounter({
                    from: 0,
                    to: STAR_FRAMES - 1,
                    duration: STAR_FRAMES * SHEET_FRAME_MS,
                    delay: STAR_DELAY_MS + i * STAR_STAGGER_MS,
                    onUpdate: (tween) => star.setFrame(`fx-star-${Math.round(tween.getValue() ?? 0)}`),
                });
            }
            const mark = (ok: boolean) => (ok ? '✓' : '✗');
            const noHints = earned.hints === 0;
            const firstTry = noHints && earned.fails === 0;
            const terms = this.add.text(W / 2, H / 2 + 36, `${mark(noHints)} без подсказок     ${mark(firstTry)} с первой попытки`, {
                fontFamily: FONT,
                fontSize: '14px',
                color: MUTED_HEX,
            }).setOrigin(0.5).setDepth(depth + 2);
            terms.setResolution(2);
            // What the win brought, and how far the next hat or colour is: a reason to play on.
            const wallet = cheese(starCheese((this.registry.get('stars') as StarMap | undefined) ?? {}));
            const goal = nextGoal();
            const gain = earned.cheese > 0 ? `🧀 +${earned.cheese}` : '';
            const toGoal = !goal ? '' : wallet >= goal.price ? `хватает на «${goal.name}»` : `до «${goal.name}» ещё ${goal.price - wallet}`;
            const line = [gain, toGoal].filter(Boolean).join('   ·   ');
            if (line) {
                this.add.text(W / 2, H / 2 + 55, line, { fontFamily: FONT, fontSize: '14px', color: GOLD_HEX }).setOrigin(0.5).setDepth(depth + 2).setResolution(2);
            }
        }

        const next = this.editorTest ? undefined : this.nextOpenLevel();
        const buttons: Array<{ label: string; fn: () => void; fill?: boolean }> = [];
        if (win && next) {
            buttons.push({
                label: 'Дальше',
                fill: true,
                fn: () => betweenLevels(() => {
                    this.registry.set('levelId', next.id);
                    this.registry.set('zoneId', next.zone);
                    this.scene.start('Game');
                }),
            });
        }
        // Leaving a result is a pause between levels: the platform may show its ad there.
        buttons.push({ label: 'Ещё раз', fn: () => betweenLevels(() => this.scene.restart()) });
        buttons.push({
            label: this.editorTest ? 'В конструктор' : 'К уровням',
            fn: () => betweenLevels(() => this.scene.start(this.editorTest ? 'Editor' : 'LevelSelect')),
        });

        const gap = 14;
        const bw = 150;
        const total = buttons.length * bw + (buttons.length - 1) * gap;
        let x = W / 2 - total / 2 + bw / 2;
        for (const button of buttons) {
            createButton(this, x, H / 2 + 88, bw, 48, button.label, button.fn, {
                fontSize: 18,
                depth: depth + 3,
                fill: button.fill,
                font: DISPLAY,
            });
            x += bw + gap;
        }
    }
}
