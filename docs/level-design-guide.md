# Level design guide — «Хвостатый маршрут»

How a level works, how to write one, and how to prove it. Every chapter level lives in
`src/game/chapters/chN.ts` as a `Designed` entry (see `src/game/chapters/designed.ts`).

## The board

22 columns × 12 rows, written as 12 strings of 22 characters, row 0 at the top.

| Char | Cell |
|---|---|
| `.` | air |
| `#` | brick (solid) |
| `H` / `h` | burrow; rats come out facing right / left |
| `G G` / `g g` | cage, two cells side by side, facing right / left; a rat in it is saved |
| `X` | spikes: a rat in the cell dies. The bottom row of a pit is usually `X` |
| `Z` | saw in the floor: it rises when a rat is within 3 cells, then kills the cell |
| `W` … `w` | falling wall: the `W` block hangs, falls down its `w` shaft 480 ms after «Пуск», a cell per 220 ms, crushes rats, seals the walk it reaches. A block under it stops it |
| `>` `<` `v` `^` | bricks that lunge at a rat coming toward them (they move against its step) |
| `F` | brick that flees ahead of a rat (4 cells ahead) |
| trap letters | see «Traps» below |

## Rats

- A rat walks in its direction, a cell per 220 ms.
- It turns at a wall or a board edge and falls into air: a fall cell takes 90 ms. Falling is safe unless `cliff` is set.
- It dies in spikes or a saw, under a falling wall, off the bottom of the board, and in traps.
- It is saved in the cage.
- `quota` rats come out, one every `spawnEvery` ms (880 ms by default).
- **The level is won when every rat is saved. One death loses it.** Clones and sneak rats add to the count.
- Stars: ★★★ for a first-try win without hints, ★★ after a failed run, ★ with a hint. A run that finds a new trap is not a failure.

## Pieces (the kit)

Pieces can be put in any open cell: they need no floor under them.

| Piece | What it does |
|---|---|
| block | a solid cell: floor, wall, bridge |
| spring | throws the rat 5 cells ahead (up 2 at the peak). Needs 2 rows of air above it, or it refuses and the rat turns |
| ladder | a stack of ladders: the rat climbs up and steps off sideways at the top. A falling rat that enters a ladder cell stops there. A rat with walls on both sides at the top climbs back down, steps off the first free side, and drops off the foot if there is air below |
| ramp | hops the rat up one cell, forward |
| fan | pushes the rat 3 cells straight ahead; works under a low ceiling |
| gate | sets the rat's direction |
| hay | a soft landing (for `cliff` falls) |
| plank | a floor in its own cell: walk over a pit cell or a belt, or stop a fall |
| catapult | throws the rat 8 cells: up 3, along 2, down 3 |
| lantern | light in a dark level |

Directed pieces (spring, ramp, fan, gate, catapult) face right or left.

## Traps

Some traps are letters on the map; the settings go in `traps`.

| Letter | Trap |
|---|---|
| `C` | false floor: holds the first rat, breaks under the second |
| `I` | invisible wall |
| `N` | invisible bridge |
| `P` | pressure plate |
| `B` | bars that the plate opens for good |
| `D` | bars that the plate opens for 1.5 s |
| `T` + `Q` | trapdoor, with the fake cage over it (`Q`) |
| `L` | loose ceiling brick: falls after the first rat passes under it, unless something holds it up from below |
| `M` | mousetrap in hay: kills; a block on it springs it harmlessly |
| `V` | turnstile: sends every second rat back |
| `K` | oil: the rat slides 2 cells, ignoring pieces in them |
| `Y` | cobweb: holds a rat for 1.3 s |
| `A` | draught vent: blows like a fan, on and off |
| `J` | cloner: a copy runs back the other way, and the quota grows |
| `O` | rhythm platform: solid only part of the time |
| `%` | domino: a tall slab that a rat bumping it from the left knocks over into a bridge |
| `!` | hidden burrow: a rat comes out toward the others once one passes column `sneakAfter` |
| `E` | belt: walking against it, a rat runs on the spot; a plank covers it |
| `&` + `=` | scale pan: while something is loaded on top of the pan, the `=` bridge is up |
| `*` | rocks: noise drops them (see `noise`) |

The settings that do not fit in a cell:
- `pipes`: a mouth cell and an exit, `rusty` for the one that goes the wrong way;
- `dark`: the board is black; it is lit only by lanterns, a faint glow round the rats, and the burrow;
- `water`: rises in a basin;
- `cat`: watches a cone to its left for 1.5 s in every 3.6 s; a block in its line of sight hides the rats;
- `rhythm` and `draft` timings;
- `belt` direction;
- `scales` pan cell;
- `magnet`: drags springs, fans, gates and catapults toward its column; any piece in the next cell stops it;
- `noise`: springs and catapults are loud, and the ceiling falls at `limit` bangs;
- `bait`: cheese that turns rats on the same row within 4 cells;
- `crow`: carries off the piece nearest its perch about 0.9 s after «Пуск»;
- `cliff`: a fall this many cells or more kills, unless it lands on hay;
- `rusty`: a ready spring that lasts `uses` jumps;
- `mirror`: pieces inside the zone act the other way;
- `cageTimer`: the cage shuts this many ms after «Пуск».

## Writing a level

```ts
{
    name: 'Сенокос', card: 'Сено уже постелено?', hint: 'В сене блестит мышеловка…',
    rows: map([ '…22 chars…', /* 12 rows */ ]),
    kit: kit({ block: 1, hay: 2, plank: 1 }),     // with decoys
    traps: { cliff: { deadly: 4 } },
    quota: 3,
    fix: [at('block', 5, 8), at('hay', 5, 7), at('plank', 10, 8)],   // the intended build
    baits: [[at('hay', 5, 8), at('plank', 10, 8)], …],               // tempting builds that must lose
}
```

- **Text.** `name` is short, two words at most. `card` is a line the player reads before the run. `hint` explains the trick only in a fair, not spoon-feeding way. Russian, warm and a little cheeky. No explanatory captions anywhere else.
- **Fairness.** Every trap has a tell (a crack, dust, a glint). Nothing kills the player for something they could not see or infer.

## Proving a level

Run `node <bundle of scripts/chapter-report.mts> <zone> [level no] [max pieces]`. A level is in only when:

1. the fix wins;
2. every bait loses;
3. **no shorter build wins** — the brute force finds nothing with fewer pieces than the fix. Check every size below the fix up to 2; at fix size 3, the report's 2-piece line must read 0;
4. no win with no pieces;
5. the kit holds at least one decoy piece type;
6. the count of wins at the fix's size is small, and falls as the chapter goes on. That count is the difficulty: fewer wins means harder.

`node <bundle of scripts/trace.mts> <level id> spring>@7,6 hay@6,6 …` prints a run's trap events and where each rat ended.

### Loopholes the solver has found before — design against them

- A block or plank in the middle of a long fall splits it into two safe drops (`cliff`).
- A spring over a pit jumps a whole mechanism. A low vault over it fixes this: a spring needs two rows of air.
- A spring at the top of a pit catches falling rats. Put the spikes level with the floor (`X` in the walk row's floor).
- A block makes a wall that turns rats (clones) back.
- A spring that is refused acts as a wall too.
- Bunched rats get through things meant for one at a time (watch `quota` and `spawnEvery`).
- Pieces work in mid-air: a floating block is a floor, a floating plank catches a falling rat.
- A spring in the wrong place (or a pit cell) throws rats past a whole hole; a closed ceiling or spikes under the far side stop it.
- A trigger row the rats can avoid (a hidden burrow's) lets a shorter build skip the extra rat: put the trigger where every route passes.

### Rules fixed during the rebuild (2026-12-02)

- A belt doubles a rat's pace, and traps that wait for a rat to arrive (turnstile, web, oil, pipe, draught) now count that pace; before, a rat on a forward belt slipped through a turnstile unseen.
- A lunging brick now lunges at a rat standing on a plank beside it; before, the rat waited there forever.
- A rat boxed in at the top of a ladder (walls on both sides) climbs back down instead of waiting there forever; it steps off at the first free side or drops off the foot.
- The flight curve (the golden lights and the rat in the air) passes through the middle of every cell of the launch. It used to be one parabola through the top cell, which bulged into a low roof or a box beside the flight.
- A run that cannot end (rats walking in a loop) is not a loss by itself: the game shows its «Не выходит» line after 16 s. Prefer baits that end in a death, so the player sees what went wrong.
