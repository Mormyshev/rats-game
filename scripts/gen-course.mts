import { writeFileSync } from 'node:fs';
import { board, cage, kit, put, span, type Kit } from '../src/game/board.ts';
import { createWorld, placeItem, startRun, tick, type Dir, type Item, type Tool } from '../src/game/logic.ts';
import type { LevelDef } from '../src/game/levels.ts';
import { LEVELS } from '../src/game/levels.ts';
import { COLS, ROWS } from '../src/game/theme.ts';

const WORD: Record<Tool, string> = {
    block: 'плита',
    spring: 'дуга',
    ladder: 'лестница',
    ramp: 'ступень',
    fan: 'толчок',
    gate: 'стрелка',
};

interface Step {
    c: number;
    r: number;
    item: Item;
}

interface Spec {
    name: string;
    card: string;
    hint: string;
    tools: Tool[];
    split: number | null;
    walk: number;
    drop: number;
    approach: number;
    decoys: Tool[];
    quota: number;
}

interface Built {
    spec: Spec;
    rows: string[];
    solution: Step[];
    baits: Step[][];
}

function piece(kind: Tool, c: number, r: number, dir: Dir = 1): Step {
    if (kind === 'block' || kind === 'ladder') return { c, r, item: { kind } };
    return { c, r, item: { kind, dir } };
}

function scheme(steps: Step[]): string {
    return steps.map((step) => step.item.kind).join('>');
}

class BuildError extends Error {}

class Course {
    rows = board();
    walk: number;
    cursor: number;
    dir: Dir = 1;
    solution: Step[] = [];
    uturned = false;
    private safe = new Set<string>();

    constructor(walk: number, drop: number, approach: number) {
        this.walk = walk;
        this.cursor = 4 + approach;
        for (let r = walk + 1; r < ROWS; r++) span(this.rows, r, 0, 21, '#');
        const holeR = walk - drop;
        if (holeR < 1) throw new BuildError('shaft hits the ceiling');
        put(this.rows, holeR, 0, '#');
        put(this.rows, holeR, 1, 'X');
        put(this.rows, holeR, 2, 'H');
        for (let r = holeR + 1; r <= walk; r++) put(this.rows, r, 2, '.');
        put(this.rows, walk, 0, '#');
        put(this.rows, walk, 1, 'X');
    }

    private cell(c: number, r: number): string {
        if (c < 0 || c >= COLS || r < 0 || r >= ROWS) throw new BuildError(`off map ${c},${r}`);
        return this.rows[r][c];
    }

    tool(kind: Tool) {
        const c = this.cursor;
        const r = this.walk;
        const d = this.dir;
        if (kind === 'block') {
            const floor = this.cell(c, r + 1);
            if (floor !== '#' && floor !== '.') throw new BuildError(`block floor ${floor} at ${c},${r + 1}`);
            put(this.rows, r + 1, c, '.');
            put(this.rows, r + 2, c, 'X');
            this.solution.push(piece('block', c, r + 1));
            this.cursor = c + d;
            return;
        }
        if (kind === 'gate' || kind === 'fan' || kind === 'spring' || kind === 'ramp') {
            this.open(c, r);
        }
        if (kind === 'gate') {
            this.solution.push(piece('gate', c, r, d));
            this.cursor = c + d;
            return;
        }
        if (kind === 'fan' || kind === 'spring') {
            const reach = kind === 'fan' ? 3 : 5;
            const gaps = kind === 'fan' ? [1, 2] : [1, 2, 3, 4];
            for (const gap of gaps) {
                const gc = c + gap * d;
                this.open(gc, r);
                put(this.rows, r + 1, gc, 'X');
            }
            const land = c + reach * d;
            this.open(land, r);
            if (this.cell(land, r + 1) === 'X') throw new BuildError(`${kind} lands on spikes`);
            if (kind === 'spring') this.arc(c, r, d);
            this.markFlight(c, r, d, kind === 'fan' ? 3 : 5);
            this.solution.push(piece(kind, c, r, d));
            this.cursor = land;
            return;
        }
        const landC = c + d;
        const landR = r - 1;
        this.open(landC, landR);
        put(this.rows, r, landC, '#');
        for (let col = landC + d; col >= 0 && col < COLS; col += d) {
            if (this.rows[r][col] === '.') put(this.rows, r, col, '#');
        }
        const badC = c - d;
        if (badC >= 0 && badC < COLS && this.rows[landR][badC] === '.' && !this.safe.has(`${badC},${landR}`)) {
            put(this.rows, landR, badC, 'X');
        }
        this.solution.push(piece('ramp', c, r, d));
        this.walk = landR;
        this.cursor = landC;
    }

    ladder() {
        const c = this.cursor;
        const r = this.walk;
        const d = this.dir;
        const up = r - 1;
        this.open(c, r);
        this.open(c, up);
        const landC = c + d;
        this.open(landC, up);
        put(this.rows, r, landC, '#');
        for (let col = landC + d; col >= 0 && col < COLS; col += d) {
            if (this.rows[r][col] === '.') put(this.rows, r, col, '#');
        }
        const back = c - d;
        if (back >= 0 && back < COLS && this.rows[up][back] === '.' && !this.safe.has(`${back},${up}`)) {
            put(this.rows, up, back, 'X');
        }
        this.solution.push(piece('ladder', c, r));
        this.solution.push(piece('ladder', c, up));
        this.walk = up;
        this.cursor = landC;
    }

    uturn() {
        if (this.dir !== 1) throw new BuildError('already turned');
        const c = this.cursor;
        const r = this.walk;
        if (r + 4 >= ROWS) throw new BuildError('no basement');
        put(this.rows, r, c + 1, '#');
        put(this.rows, r + 1, c, '.');
        put(this.rows, r + 2, c, '.');
        put(this.rows, r + 3, c, '.');
        const lower = r + 4;
        for (let row = lower + 1; row < ROWS; row++) span(this.rows, row, 0, 21, '#');
        span(this.rows, lower + 1, 0, 21, '#');
        put(this.rows, lower, c + 1, '#');
        put(this.rows, lower, 0, '#');
        for (let row = r; row <= lower; row++) this.safe.add(`${c},${row}`);
        this.walk = lower;
        this.cursor = c - 1;
        this.dir = -1;
        this.uturned = true;
    }

    finish() {
        const r = this.walk;
        const c = this.cursor;
        if (this.dir === 1) {
            this.open(c, r);
            this.open(c + 1, r);
            this.open(c + 2, r);
            if (c + 2 > 19) throw new BuildError('cage past the wall');
            cage(this.rows, r, c + 1, 1);
            put(this.rows, r, Math.min(21, c + 4), '#');
        } else {
            this.open(c, r);
            this.open(c - 1, r);
            this.open(c - 2, r);
            if (c - 2 < 1) throw new BuildError('cage past the wall');
            cage(this.rows, r, c - 2, -1);
            put(this.rows, r, Math.max(0, c - 4), '#');
        }
        for (let row = 0; row < ROWS; row++) {
            if (this.rows[row][0] === '.') put(this.rows, row, 0, '#');
            if (this.rows[row][21] === '.') put(this.rows, row, 21, '#');
        }
    }

    private open(c: number, r: number) {
        const ch = this.cell(c, r);
        if (ch !== '.') throw new BuildError(`blocked ${c},${r} (${ch})`);
    }

    private arc(c: number, r: number, d: Dir) {
        let x = c;
        let y = r;
        const hops: Array<[number, number]> = [
            [1, -1],
            [1, -1],
            [1, 0],
            [1, 1],
            [1, 1],
        ];
        for (const [dx, dy] of hops) {
            x += dx * d;
            y += dy;
            const ch = this.cell(x, y);
            if (ch === '#' || ch === 'X') throw new BuildError(`arc hits ${ch} at ${x},${y}`);
            this.safe.add(`${x},${y}`);
        }
    }

    private markFlight(c: number, r: number, d: Dir, reach: number) {
        for (let step = 1; step <= reach; step++) this.safe.add(`${c + step * d},${r}`);
    }
}

function play(rows: string[], stock: Kit, quota: number, steps: Step[]) {
    const level = {
        id: 0,
        zone: 1,
        no: 1,
        name: 'probe',
        card: '',
        hint: '',
        win: '',
        quota,
        kit: stock,
        spawnEvery: 880,
        guide: [],
        rows,
    } as LevelDef;
    const world = createWorld(level);
    for (const step of steps) {
        if (!placeItem(world, step.c, step.r, step.item)) return { world, refused: true };
    }
    startRun(world);
    for (let frame = 0; frame < 30000 && !world.finished; frame++) tick(world, 16);
    return { world, refused: false };
}

function audit(rows: string[], stock: Kit, quota: number, steps: Step[], name: string) {
    const level = {
        id: 0,
        zone: 1,
        no: 1,
        name,
        card: '',
        hint: '',
        win: '',
        quota,
        kit: stock,
        spawnEvery: 880,
        guide: [],
        rows,
    } as LevelDef;
    const world = createWorld(level);
    for (const step of steps) {
        if (!placeItem(world, step.c, step.r, step.item)) throw new BuildError(`${name}: refused ${step.item.kind}`);
    }
    startRun(world);
    const prev = new Map<number, { c: number; r: number; dir: Dir }>();
    for (let frame = 0; frame < 30000 && !world.finished; frame++) {
        for (const rat of world.rats) prev.set(rat.id, { c: rat.c, r: rat.r, dir: rat.dir });
        tick(world, 16);
        for (const rat of world.rats) {
            const was = prev.get(rat.id);
            if (!was || rat.saved || rat.died) continue;
            if (rat.c === was.c && rat.r === was.r && rat.dir !== was.dir) {
                const item = world.items[rat.r][rat.c];
                if (item && item.kind !== 'block' && item.kind !== 'ladder') continue;
                const wallC = rat.c + was.dir;
                if (wallC < 0 || wallC >= COLS) throw new BuildError(`${name}: edge turn ${rat.c},${rat.r}`);
                const blocked = rows[rat.r][wallC] === '#' || world.items[rat.r][wallC]?.kind === 'block';
                if (!blocked) throw new BuildError(`${name}: turn without a wall at ${rat.c},${rat.r}`);
            }
        }
    }
    if (world.finished !== 'win' || world.saved !== quota || world.dead !== 0) {
        throw new BuildError(`${name}: finished=${world.finished} saved=${world.saved} dead=${world.dead}`);
    }
    for (const rat of world.rats) {
        if (!rat.saved) continue;
        const ch = rows[rat.r][rat.c];
        if (ch === 'G' && rat.dir !== 1) throw new BuildError(`${name}: cage faces the wrong way`);
        if (ch === 'g' && rat.dir !== -1) throw new BuildError(`${name}: cage faces the wrong way`);
    }
}

function stockOf(spec: Spec): Kit {
    const counts: Partial<Kit> = {};
    for (const tool of spec.tools) counts[tool] = (counts[tool] ?? 0) + 1;
    for (const tool of spec.decoys) counts[tool] = (counts[tool] ?? 0) + 1;
    return kit(counts);
}

function build(spec: Spec): Course {
    const course = new Course(spec.walk, spec.drop, spec.approach);
    if (spec.split !== null) {
        for (let row = spec.walk + 2; row <= spec.walk + 4; row++) {
            for (let c = 0; c < COLS; c++) put(course.rows, row, c, '.');
        }
    }
    let used = 0;
    let index = 0;
    while (index < spec.tools.length) {
        const tool = spec.tools[index];
        if (tool === 'ladder') {
            if (spec.tools[index + 1] !== 'ladder') throw new BuildError(`${spec.name}: lone ladder`);
            course.ladder();
            index += 2;
            used += 2;
        } else {
            course.tool(tool);
            index += 1;
            used += 1;
        }
        if (spec.split !== null && used === spec.split) course.uturn();
    }
    if (spec.split !== null && !course.uturned) throw new BuildError(`${spec.name}: missed the turn`);
    course.finish();
    const seed = spec.name.length + spec.tools.length;
    const decoCol = 18 + (seed % 3);
    for (let r = 0; r < 2 + (seed % 2); r++) {
        if (course.rows[r][decoCol] === '.') put(course.rows, r, decoCol, '#');
    }
    return course;
}

function kills(rows: string[], stock: Kit, quota: number, steps: Step[]): boolean {
    const { world, refused } = play(rows, stock, quota, steps);
    return !refused && world.finished === 'lose' && world.dead > 0;
}

function baitsFor(spec: Spec, course: Course): Step[][] {
    const stock = stockOf(spec);
    const found: Step[][] = [];
    const seen = new Set<string>();
    const keep = (steps: Step[]) => {
        const key = steps.map((step) => `${step.item.kind}@${step.c},${step.r},${'dir' in step.item ? step.item.dir : 0}`).join('|');
        if (seen.has(key)) return;
        seen.add(key);
        if (kills(course.rows, stock, spec.quota, steps)) found.push(steps);
    };
    course.solution.forEach((step, index) => {
        if (step.item.kind === 'block' || step.item.kind === 'ladder') return;
        const flipped = course.solution.map((other, otherIndex) => {
            if (otherIndex !== index || other.item.kind === 'block' || other.item.kind === 'ladder') return other;
            return piece(other.item.kind, other.c, other.r, other.item.dir === 1 ? -1 : 1);
        });
        keep(flipped);
    });
    for (const step of course.solution) {
        if (step.item.kind !== 'fan' && step.item.kind !== 'spring') continue;
        for (const shift of [-step.item.dir, step.item.dir]) {
            const moved = course.solution.map((other) => {
                if (other !== step) return other;
                return piece(step.item.kind, step.c + shift, step.r, step.item.dir);
            });
            keep(moved);
        }
    }
    for (const step of course.solution) {
        if (step.item.kind !== 'block') continue;
        const walkR = step.r - 1;
        const alts: Array<[number, number]> = [];
        for (const dir of [1, -1] as const) {
            const front = step.c + dir;
            if (front > 0 && front < 21 && course.rows[walkR][front] === '.') alts.push([front, walkR]);
        }
        const air = step.r - 2;
        if (air >= 0 && course.rows[air][step.c] === '.') alts.push([step.c, air]);
        for (const [c, r] of alts) {
            const moved = course.solution.map((other) => (other === step ? piece('block', c, r) : other));
            keep(moved);
        }
    }
    return found;
}

function rate(rows: string[], stock: Kit, quota: number, steps: Step[]): number {
    const level = {
        id: 0,
        zone: 1,
        no: 1,
        name: 'rate',
        card: '',
        hint: '',
        win: '',
        quota,
        kit: stock,
        spawnEvery: 880,
        guide: [],
        rows,
    } as LevelDef;
    const world = createWorld(level);
    for (const step of steps) placeItem(world, step.c, step.r, step.item);
    startRun(world);
    const rowsSeen = new Set<number>();
    let reversals = 0;
    for (const step of steps) {
        if (step.item.kind !== 'block' && step.item.kind !== 'ladder' && step.item.dir === -1) reversals++;
    }
    const used = new Set(steps.map((step) => step.item.kind));
    let decoys = 0;
    for (const [kind, count] of Object.entries(stock)) {
        if (count > 0 && !used.has(kind as Tool)) decoys++;
    }
    const first = () => world.rats.find((rat) => rat.id === 1);
    for (let frame = 0; frame < 30000 && !world.finished; frame++) {
        const rat = first();
        if (rat && !rat.died) rowsSeen.add(rat.r);
        tick(world, 16);
    }
    return 5 * steps.length + 6 * used.size + 4 * reversals + 3 * decoys + 2 * (Math.max(1, rowsSeen.size) - 1);
}

function pathCells(rows: string[], stock: Kit, quota: number, steps: Step[]): number {
    const level = {
        id: 0,
        zone: 1,
        no: 1,
        name: 'cells',
        card: '',
        hint: '',
        win: '',
        quota,
        kit: stock,
        spawnEvery: 880,
        guide: [],
        rows,
    } as LevelDef;
    const world = createWorld(level);
    for (const step of steps) placeItem(world, step.c, step.r, step.item);
    startRun(world);
    const seen = new Set<string>();
    const first = () => world.rats.find((rat) => rat.id === 1);
    for (let frame = 0; frame < 30000 && !world.finished; frame++) {
        const rat = first();
        if (rat && !rat.died) seen.add(`${rat.c},${rat.r}`);
        tick(world, 16);
    }
    return seen.size;
}

function hintLine(tools: Tool[], split: number | null): string {
    const parts: string[] = [];
    for (let i = 0; i < tools.length; i++) {
        if (tools[i] === 'ladder' && tools[i + 1] === 'ladder') {
            parts.push('лестница');
            i++;
        } else {
            parts.push(WORD[tools[i]]);
        }
    }
    const line = split === null ? parts.join(', ') : `Сначала ${WORD[tools[0]]}. Потом назад`;
    return line.charAt(0).toUpperCase() + line.slice(1);
}

const YARD: Array<Omit<Spec, 'drop' | 'decoys' | 'quota' | 'hint'>> = [
    { name: 'Прогон', card: 'Толчок, плита, дуга', hint: '', tools: ['fan', 'block', 'spring', 'gate'], split: null, walk: 8 },
    { name: 'Дуга', card: 'Сначала дуга', hint: '', tools: ['spring', 'fan', 'block', 'gate'], split: null, walk: 7 },
    { name: 'Обход', card: 'Стрелка до дуги', hint: '', tools: ['gate', 'spring', 'fan', 'block'], split: null, walk: 9 },
    { name: 'Щель', card: 'Плита раньше толчка', hint: '', tools: ['block', 'gate', 'fan', 'spring'], split: null, walk: 8 },
    { name: 'Марш', card: 'Ступень, потом толчок', hint: '', tools: ['ramp', 'fan', 'block', 'spring'], split: null, walk: 8 },
    { name: 'Уступ', card: 'Толчок на ступень', hint: '', tools: ['fan', 'ramp', 'spring', 'block'], split: null, walk: 7 },
    { name: 'Просвет', card: 'Дуга на ступень', hint: '', tools: ['spring', 'ramp', 'fan', 'gate'], split: null, walk: 8 },
    { name: 'Клапан', card: 'Стрелка и ступень', hint: '', tools: ['gate', 'fan', 'ramp', 'block'], split: null, walk: 9 },
    { name: 'Вышка', card: 'Столб, потом толчок', hint: '', tools: ['ladder', 'ladder', 'fan', 'block'], split: null, walk: 8 },
    { name: 'Полка', card: 'Толчок, потом столб', hint: '', tools: ['fan', 'ladder', 'ladder', 'spring'], split: null, walk: 7 },
    { name: 'Гнездо', card: 'Дуга, потом столб', hint: '', tools: ['spring', 'gate', 'ladder', 'ladder'], split: null, walk: 8 },
    { name: 'Связка', card: 'Плита, дуга, ступень', hint: '', tools: ['block', 'spring', 'ramp', 'fan'], split: null, walk: 8 },
    { name: 'Кромка', card: 'Ступень и стрелка', hint: '', tools: ['ramp', 'block', 'gate', 'fan'], split: null, walk: 7 },
    { name: 'Ниша', card: 'Стрелка на ступень', hint: '', tools: ['gate', 'ramp', 'fan', 'spring'], split: null, walk: 8 },
    { name: 'Фонарь', card: 'Толчок, дуга, ступень', hint: '', tools: ['fan', 'spring', 'gate', 'ramp'], split: null, walk: 8 },
];

const BASEMENT: Array<Omit<Spec, 'drop' | 'decoys' | 'quota' | 'hint'>> = [
    { name: 'Подкоп', card: 'Дуга и толчок до стены', tools: ['spring', 'fan', 'block', 'ramp', 'ladder', 'ladder'], split: 2, walk: 4 },
    { name: 'Своды', card: 'Толчок и дуга до стены', tools: ['fan', 'spring', 'block', 'ramp', 'ladder', 'ladder'], split: 2, walk: 4 },
    { name: 'Решётка', card: 'Дуга, потом стрелка', tools: ['spring', 'gate', 'ramp', 'block', 'ladder', 'ladder'], split: 2, walk: 4 },
    { name: 'Жёлоб', card: 'Стрелка, потом дуга', tools: ['gate', 'spring', 'ramp', 'block', 'ladder', 'ladder'], split: 2, walk: 4 },
    { name: 'Капкан', card: 'Толчок и стрелка', tools: ['fan', 'gate', 'block', 'ladder', 'ladder', 'ramp'], split: 2, walk: 4 },
    { name: 'Западня', card: 'Стрелка и толчок', tools: ['gate', 'fan', 'ramp', 'ladder', 'ladder', 'block'], split: 2, walk: 4 },
    { name: 'Лаз', card: 'Назад сразу столб', tools: ['spring', 'fan', 'ladder', 'ladder', 'block', 'ramp'], split: 2, walk: 4 },
    { name: 'Чердак', card: 'Столб внизу первым', tools: ['fan', 'spring', 'ladder', 'ladder', 'ramp', 'block'], split: 2, walk: 4 },
    { name: 'Погреб', card: 'Плита, потом столб', tools: ['spring', 'gate', 'block', 'ladder', 'ladder', 'ramp'], split: 2, walk: 4 },
    { name: 'Клеть', card: 'Столб, потом плита', tools: ['gate', 'spring', 'block', 'ladder', 'ladder', 'ramp'], split: 2, walk: 4 },
    { name: 'Балка', card: 'Столб раньше плиты', tools: ['fan', 'gate', 'ladder', 'ladder', 'block', 'ramp'], split: 2, walk: 4 },
    { name: 'Коса', card: 'Ступень у столба', tools: ['gate', 'fan', 'ladder', 'ladder', 'ramp', 'block'], split: 2, walk: 4 },
    { name: 'Излом', card: 'Плита до столба', tools: ['spring', 'fan', 'block', 'ladder', 'ladder', 'ramp'], split: 2, walk: 4 },
    { name: 'Отвес', card: 'Ступень до столба', tools: ['fan', 'spring', 'ramp', 'block', 'ladder', 'ladder'], split: 2, walk: 4 },
    { name: 'Перевал', card: 'Стрелка и ступень', tools: ['spring', 'gate', 'ladder', 'ladder', 'ramp', 'block'], split: 2, walk: 4 },
    { name: 'Тяга', card: 'Толчок, потом ступень', tools: ['fan', 'gate', 'ramp', 'block', 'ladder', 'ladder'], split: 2, walk: 4 },
    { name: 'Узел', card: 'Столб и ступень', tools: ['gate', 'spring', 'ladder', 'ladder', 'block', 'ramp'], split: 2, walk: 4 },
    { name: 'Срез', card: 'Плита и ступень', tools: ['gate', 'fan', 'block', 'ramp', 'ladder', 'ladder'], split: 2, walk: 4 },
    { name: 'Воронка', card: 'Ступень после дуги', tools: ['spring', 'fan', 'ramp', 'ladder', 'ladder', 'block'], split: 2, walk: 4 },
    { name: 'Сердце', card: 'Столб после плиты', tools: ['fan', 'spring', 'block', 'ladder', 'ladder', 'ramp'], split: 2, walk: 4 },
];

function materialize(partial: Omit<Spec, 'drop' | 'decoys' | 'quota' | 'hint'> & { walk?: number }, quota: number): Spec {
    return {
        name: partial.name,
        card: partial.card,
        hint: hintLine(partial.tools, partial.split),
        tools: partial.tools,
        split: partial.split,
        walk: partial.walk ?? 4,
        drop: 0,
        approach: 0,
        decoys: [],
        quota,
    };
}

function realize(spec: Spec): Built {
    const course = build(spec);
    const stock = stockOf(spec);
    audit(course.rows, stock, spec.quota, course.solution, spec.name);
    const found = baitsFor(spec, course);
    const need = spec.quota > 4 ? 2 : 1;
    if (found.length < need) throw new BuildError(`${spec.name}: only ${found.length} lethal builds`);
    return { spec, rows: course.rows, solution: course.solution, baits: found.slice(0, 3) };
}

function total(built: Built): number {
    const stock = stockOf(built.spec);
    const spikes = built.rows.join('').split('').filter((cell) => cell === 'X').length;
    return rate(built.rows, stock, built.spec.quota, built.solution) + pathCells(built.rows, stock, built.spec.quota, built.solution) + spikes;
}

function bump(spec: Spec): Spec {
    const options: Spec[] = [
        { ...spec, approach: spec.approach + 1 },
        { ...spec, drop: spec.drop + 1 },
    ];
    const unused = (['block', 'spring', 'ladder', 'ramp', 'fan', 'gate'] as Tool[]).filter(
        (tool) => !spec.tools.includes(tool) && !spec.decoys.includes(tool),
    );
    if (unused.length > 0) options.push({ ...spec, decoys: [...spec.decoys, unused[0]] });
    for (const option of options) {
        try {
            realize(option);
            return option;
        } catch {
            continue;
        }
    }
    throw new BuildError(`${spec.name} cannot be made harder (approach ${spec.approach}, drop ${spec.drop})`);
}

function rank(specs: Spec[], floor: number, ceiling: number | null): Built[] {
    const items = specs.map((spec) => ({ spec, built: realize(spec) }));
    for (let guard = 0; guard < 100; guard++) {
        items.sort((a, b) => total(a.built) - total(b.built));
        let prev = floor;
        let moved = false;
        for (const item of items) {
            const score = total(item.built);
            if (score > prev) {
                prev = score;
                continue;
            }
            item.spec = bump(item.spec);
            item.built = realize(item.spec);
            moved = true;
            break;
        }
        if (!moved) {
            const last = total(items[items.length - 1].built);
            if (ceiling !== null && last >= ceiling) {
                throw new Error(`course climbs to ${last}, ceiling is ${ceiling}`);
            }
            return items.map((item) => item.built);
        }
    }
    throw new Error('could not separate the scores');
}

function emitSteps(steps: Step[]): string {
    return `[${steps
        .map((step) => {
            if (step.item.kind === 'block' || step.item.kind === 'ladder') return `piece('${step.item.kind}', ${step.c}, ${step.r})`;
            return step.item.dir === 1
                ? `piece('${step.item.kind}', ${step.c}, ${step.r})`
                : `piece('${step.item.kind}', ${step.c}, ${step.r}, -1)`;
        })
        .join(', ')}]`;
}

function emitKit(spec: Spec): string {
    const stock = stockOf(spec);
    const parts = (Object.keys(stock) as Tool[]).filter((tool) => stock[tool] > 0).map((tool) => `${tool}: ${stock[tool]}`);
    return `kit({ ${parts.join(', ')} })`;
}

function emitRows(rows: string[]): string {
    return `[\n${rows.map((row) => `        '${row}',`).join('\n')}\n    ]`;
}

function emitDraft(built: Built, indent: string): string {
    const spec = built.spec;
    return `${indent}{
${indent}    name: '${spec.name}',
${indent}    card: '${spec.card}',
${indent}    hint: '${spec.hint}',
${indent}    quota: ${spec.quota},
${indent}    kit: ${emitKit(spec)},
${indent}    rows: ${emitRows(built.rows)},
${indent}},`;
}

function oneApart(a: string[], b: string[]): boolean {
    if (Math.abs(a.length - b.length) !== 1) return false;
    const [short, long] = a.length < b.length ? [a, b] : [b, a];
    let i = 0;
    let skips = 0;
    for (const token of long) {
        if (i < short.length && short[i] === token) i++;
        else skips++;
    }
    return i === short.length && skips === 1;
}

const yardSpecs = YARD.map((spec) => materialize(spec, 4));
const basementSpecs = BASEMENT.map((spec) => materialize({ ...spec, walk: 4 }, 5));

const fixed = [
    ['block', 'block'],
    ['ladder', 'ladder'],
    ['ramp', 'block'],
    ['fan', 'block'],
    ['fan', 'gate', 'block', 'ramp', 'ladder', 'ladder'],
];

const own = [...yardSpecs, ...basementSpecs].map((spec) => spec.tools);
for (let i = 0; i < own.length; i++) {
    for (let j = 0; j < i; j++) {
        if (own[i].join('>') === own[j].join('>')) throw new Error(`duplicate ${own[i].join('>')}`);
        if (oneApart(own[i], own[j])) throw new Error(`one step ${own[i].join('>')} ~ ${own[j].join('>')}`);
    }
    for (const prev of fixed) {
        if (own[i].join('>') === prev.join('>')) throw new Error(`matches a kept level ${own[i].join('>')}`);
        if (oneApart(own[i], prev)) throw new Error(`one step from a kept level ${own[i].join('>')}`);
    }
}

let dumps = 0;

function report(label: string, specs: Spec[]) {
    console.log(label);
    for (const spec of specs) {
        try {
            const built = realize(spec);
            const score = rate(built.rows, stockOf(spec), spec.quota, built.solution);
            const cells = pathCells(built.rows, stockOf(spec), spec.quota, built.solution);
            const spikes = built.rows.join('').split('').filter((ch) => ch === 'X').length;
            console.log(`ok ${spec.name} [${scheme(built.solution)}] ${score}+${cells}c+${spikes}x baits ${built.baits.length}`);
        } catch (error) {
            console.log(`BAD ${spec.name} [${spec.tools.join('>')}] ${error instanceof Error ? error.message : error}`);
            if (spec.split === null || dumps >= 1) continue;
            dumps++;
            try {
                const course = build(spec);
                const { world } = play(course.rows, stockOf(spec), spec.quota, course.solution);
                console.log(course.rows.map((row, r) => `${String(r).padStart(2, ' ')} ${row}`).join('\n'));
                console.log(world.rats.map((rat) => `${rat.id}:${rat.c},${rat.r}${rat.died ? ' dead' : ''}${rat.saved ? ' saved' : ''}`).join(' | '));
                console.log(course.solution.map((step) => {
                    const dir = step.item.kind === 'block' || step.item.kind === 'ladder' ? '' : String(step.item.dir);
                    return `${step.item.kind}${dir}@${step.c},${step.r}`;
                }).join(' '));
            } catch (inner) {
                console.log(`  build ${inner instanceof Error ? inner.message : inner}`);
            }
        }
    }
}

if (process.argv.includes('--probe')) {
    const legacy: Step[][] = [
        [piece('block', 12, 8), piece('block', 13, 8)],
        [piece('ladder', 5, 7), piece('ladder', 5, 6)],
        [piece('ramp', 9, 7), piece('block', 12, 7)],
        [piece('fan', 6, 5), piece('block', 13, 9)],
        [piece('fan', 5, 8), piece('gate', 10, 8), piece('block', 12, 9), piece('ramp', 13, 8), piece('ladder', 16, 7), piece('ladder', 16, 6)],
    ];
    [0, 1, 2, 3, 19].forEach((index, slot) => {
        const level = LEVELS[index];
        const steps = legacy[slot];
        const score = rate(level.rows, level.kit, level.quota, steps);
        const cells = pathCells(level.rows, level.kit, level.quota, steps);
        const spikes = level.rows.join('').split('').filter((ch) => ch === 'X').length;
        console.log(`legacy ${level.no} ${level.name} ${score}+${cells}c+${spikes}x = ${score + cells + spikes}`);
    });
    report('yard', yardSpecs);
    report('basement', basementSpecs);
    process.exit(0);
}

let yard: Built[] = [];
let basement: Built[] = [];
try {
    yard = rank(yardSpecs, 50, 89);
    basement = rank(basementSpecs, 89, null);
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
}

console.log('yard');
yard.forEach((built) => {
    console.log(`${built.spec.name} [${scheme(built.solution)}] ${total(built)} baits ${built.baits.length} approach ${built.spec.approach}`);
});
console.log('basement');
basement.forEach((built) => {
    console.log(`${built.spec.name} [${scheme(built.solution)}] ${total(built)} baits ${built.baits.length} approach ${built.spec.approach}`);
});

if (!process.argv.includes('--write')) process.exit(0);

const yardFile = `import { kit, type Kit } from './board';

export interface LateDraft {
    name: string;
    card: string;
    hint: string;
    quota: number;
    kit: Kit;
    rows: string[];
}

export const yardLate: LateDraft[] = [
${yard.map((built) => emitDraft(built, '    ')).join('\n')}
];
`;

const zoneFile = `import { kit, type Kit } from './board';

export interface Stage {
    name: string;
    card: string;
    hint: string;
    quota: number;
    kit: Kit;
    spawnEvery?: number;
    rows: string[];
}

export function zone2Stages(): Stage[] {
    return [
${basement.map((built) => emitDraft(built, '        ')).join('\n')}
    ];
}
`;

const dataFile = `import type { Dir, Item, Tool } from '../src/game/logic.ts';

export interface CourseStep {
    c: number;
    r: number;
    item: Item;
}

function piece(kind: Tool, c: number, r: number, dir: Dir = 1): CourseStep {
    if (kind === 'block' || kind === 'ladder') return { c, r, item: { kind } };
    return { c, r, item: { kind, dir } };
}

export const YARD_LATE_SOLUTIONS: CourseStep[][] = [
${yard.map((built) => `    ${emitSteps(built.solution)},`).join('\n')}
];

export const YARD_LATE_BAITS: CourseStep[][] = [
${yard.map((built) => `    ${emitSteps(built.baits[0])},`).join('\n')}
];

export const ZONE2_SOLUTIONS: CourseStep[][] = [
${basement.map((built) => `    ${emitSteps(built.solution)},`).join('\n')}
];

export const ZONE2_WRONG: CourseStep[][][] = [
${basement.map((built) => `    [\n${built.baits.map((bait) => `        ${emitSteps(bait)},`).join('\n')}\n    ],`).join('\n')}
];
`;

writeFileSync(new URL('../src/game/yard-late.ts', import.meta.url), yardFile);
writeFileSync(new URL('../src/game/zone2.ts', import.meta.url), zoneFile);
writeFileSync(new URL('./course-data.ts', import.meta.url), dataFile);
console.log('wrote maps');
