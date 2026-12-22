import { BALL } from './settings.js';

// Soft-body Plinko. Each ball is a ring of points kept round by skin, pressure and
// shape-matching constraints (position-based dynamics), so it squishes against pegs.
export const DT = 1 / 240;
const ITER = 8;
const POINTS = 24;
const POINT_R = 2;
const SKIN = 4;
const MERGE_LIMIT = 0.6;
const SLOT_MARGIN = 24;
const MAX_SLOT_BOUNCES = 2;
// A ball that lands on a settled ball is sent on toward a free slot every time, up to this
// safety cap, rather than left to pile up on it.
const MAX_SETTLED_BOUNCES = 8;
// A ball coming down onto one resting in a slot shoves it the other way: up to SHOVE upward and
// SHOVE_SIDE of that sideways, in proportion to how fast the newcomer was falling (from
// SHOVE_FROM up). Hard enough, it knocks the resting ball over the divider and out of its slot. A
// ball already flung off another one shoves at FLUNG_SHOVE of that, so knock-outs can chain a
// little without setting one another off for good.
const SHOVE = 1100;
const SHOVE_SIDE = 0.8;
const SHOVE_FROM = 150;
const SHOVE_FULL = 800;
const FLUNG_SHOVE = 1;
// A ball flung off a settled one is aimed at the nearest free slot, however far: its sideways
// speed is what carries it there in about this long in the air, within HOP_SPEED.
const HOP_FLIGHT = 0.7;
const HOP_SPEED = [430, 950];
// The spring under the slots: how hard it throws every ball in them back up, and how far to the
// side at most. 1800 lifts a ball about 680, halfway up the pegs, so it is thrown back among the
// pegs and bumpers, scatters across the board and lands all over again.
const SPRING_SPEED = 1800;
const SPRING_SIDE = 700;
// On the way up from the springs a ball flies through the pegs and bumpers, for up to this long:
// otherwise the bottom rows stop it dead and it barely rises. It meets them again on the way down.
const SPRING_FLIGHT = 0.8;
// The spikes of a ball dropped again: they go off against the first ball within BLAST_REACH of its
// edge and throw everyone that close up and away, about this hard, out of a slot or off a vine
// alike. The ball that wore them only kicks up a little, so it can drop into the place it cleared.
const BLAST_REACH = 12;
const BLAST_UP = 1000;
const BLAST_SIDE = 800;
const BLAST_RECOIL = 260;
// Bumper kicks and peg scatter set how wild a path looks. Tuned on single drops: about five
// sharp left-right reversals per drop and 1.3 board widths of sideways travel, while the landing
// slot stays unrelated to where the ball was dropped.
const BUMPER_KICK = 2400;
const PEG_SCATTER = 300;
const AIR_DRAG = 0.9995;
const PEG_RESTITUTION = 0.7;
// The slot floor is springy, and the dividers are about half as high as a ball is tall, so more
// than half the balls bounce out of the slot they land in first (measured over single drops: 62%
// at the default size 56, 65% at 54, 71% at 48). Landings slower
// than FLOOR_MIN_SPEED (a ball already resting and jiggling) get no bounce, so a settled ball
// stays put.
const FLOOR_RESTITUTION = 0.7;
const FLOOR_MIN_SPEED = 150;
const DIVIDER_PER_RADIUS = 0.55;
// Each slot's floor is a shallow bowl, this deep at the dividers in proportion to the ball: a ball
// that comes to rest in a slot rolls to its middle and sits there, clear of the dividers.
const CUP_PER_RADIUS = 0.3;
// A lid tilts toward the nearest open slot: a ball resting on it slides off at this sideways
// acceleration instead of rolling to and fro between the divider tops.
const LID_TILT = 1400;
const HOMING = 1200;
const HOMING_END = 3000;
// The floor grips a ball; a lid is slick, or the grip would hold a ball against the tilt.
const FLOOR_FRICTION = 0.35;
const LID_FRICTION = 0.02;

// Vines, the 계곡 map's own feature. That map has no pegs or bumpers. Instead each round draws a
// field of vines (randomVineField): short branches across the board with one to three vines draped
// over each, a vine tip near each peg place below the top row, up to VINE_JITTER off it. The top
// row stays clear, or every ball would catch a vine the moment it drops. Every vine is its own:
// - length, within VINE_LENGTH, so the branches hang at different heights;
// - sway: how far it swings either way in the wind (within VINE_SWAY), at its own pace (VINE_RATE);
// - spring: how stiff it is (within VINE_SPRING): past its length it pulls back this hard per unit
//   stretched, so a soft vine lets a ball sink and bob on it and a stiff one holds it almost like a
//   rope. The bobbing dies down fast (VINE_DAMP of the stretching speed is lost each step), and it
//   never stretches past VINE_STRETCH of its length;
// - kick: how hard it throws (within VINE_KICK), scaling the push and the leap below.
// A falling ball whose middle comes within VINE_CATCH of its radius to a tip catches it and swings
// on it like Tarzan, pushed VINE_PUSH across toward the far side. Held at least VINE_GRIP, it lets
// go once it has swung VINE_RELEASE radians past straight down, at the top of its swing or after
// VINE_HOLD, and leaps off: VINE_FLING times its speed plus VINE_LEAP onward and upward, at most
// VINE_LEAP_MOST fast and VINE_LEAP_UP upward, or a hard swing would throw it off the board. Then it
// catches no vine for VINE_REST, and not the same one again for VINE_REGRAB, and none while rising.
// A ball that runs into another swinging on a vine, held at least VINE_GRIP, knocks it off sideways
// (VINE_BUMP) and takes the vine over, if it may catch it and the vine reaches it.
// In the endgame nobody catches a vine, so the last balls head straight for the slots. Nor does
// anyone while every winning slot is taken (world.decided, set by the round): the result waits for
// the rest to come down, and swinging on would only hold it up.
const VINE_LENGTH = [130, 270];
const VINE_JITTER = { x: 40, y: 50 };
const VINE_SWAY = [0.12, 0.42];
const VINE_RATE = [0.6, 1.7];
const VINE_SPRING = [400, 1500];
const VINE_DAMP = 0.04;
const VINE_STRETCH = 1.3;
const VINE_KICK = [0.7, 1.35];
// Wide enough that few balls fall past every tip: nothing else on that map slows them.
const VINE_CATCH = 0.75;
const VINE_PUSH = 350;
const VINE_GRIP = 0.2;
const VINE_RELEASE = 0.9;
const VINE_HOLD = 1.6;
const VINE_FLING = 1.15;
const VINE_LEAP = { side: 300, up: 200 };
const VINE_LEAP_MOST = 1100;
const VINE_LEAP_UP = 700;
const VINE_REST = 0.35;
const VINE_REGRAB = 1.5;
const VINE_BUMP = 350;

// Geysers, the 계곡 map's other feature: up to so many a round, water shoots up from the pool under a
// stretch of the board GEYSER.half to each side of its middle and throws every ball it catches, one
// resting in a slot too, up at about GEYSER.speed. The round says when and where (see geysers in
// round.js).
export const GEYSER = { half: 130, height: 700, speed: 1500, side: 350 };

// The 공장 map's conveyor belts: half as thick as this, carrying what lies on them along at
// world.beltSpeed (negative while they run backwards), gripping it this much each step.
export const BELT_HALF = 10;
const BELT_GRIP = 0.3;
const WHEEL_HUB = 18;

const SETTLE_RADIUS = 5;
const SETTLE_TIME = 0.35;
const SHAKE_RADIUS = 10;
const SHAKE_TIME = 0.8;
// Once a ball has stopped bouncing in a slot, its jiggle and sloshing die down fast and it counts
// as settled sooner, instead of waiting out every tremor of the jelly.
const SLOT_WOBBLE_DAMPING = 0.98;
const SLOT_DRAG = 0.985;
const CALM_SPEED = 80;
const CALM_TIME = 0.15;

export const GEOMETRY = {
  // The widest board, used from six slots up. Fewer slots get a narrower one: see boardWidth.
  // Like every board it is a whole number of peg gaps plus a margin each side (2 x 129 + 5 x 190),
  // or the lattice comes up short on the right.
  width: 1208,
  gravity: 2400,
  // The band above the drop line holds the team's speech bubbles while they wait to drop.
  dropY: 170,
  pegTop: 300,
  pegRows: 8,
  rowGap: 125,
  colGap: 190,
  // Pegs big enough that a falling ball meets plenty of them.
  pegRadius: 13,
  bumperRadius: 18,
  wallBumpRadius: 45,
  dividerHalfWidth: 4,
  // Space from the bottom peg row down to the slot floor. A ball bouncing out of its slot needs
  // headroom under the bottom pegs to carry over into the next one, and a ball coming off the
  // bottom wall bump would otherwise drop straight into the edge slot.
  slotRoom: 250,
};
const BUMPER_COUNT = 8;
// The outermost pegs of the even rows stand this far in from the walls: a full-size ball (56) still
// fits past the peg with a few pixels to spare.
const PEG_MARGIN = 129;

export function physicsFrom(settings) {
  const soft = settings.softness / 100;
  const bounce = settings.bounce / 100;
  // Jelly changes shape easily but keeps its volume: softness lowers shape and skin
  // stiffness only, while pressure stays high so crowded balls can't squash into each other.
  return {
    radius: settings.size,
    shape: 0.2 * (1 - soft) + 0.006,
    edge: 0.85 - soft * 0.6,
    pressure: 0.7 + bounce * 0.25,
    damping: 0.992 + bounce * 0.0075,
  };
}

export function minSlotWidth(radius) {
  return 2 * radius + SLOT_MARGIN;
}

// The trigger slot: one extra slot, among the places' slots, with a button for a floor. It is
// exactly as wide as the biggest ball, narrower than theirs. With the whole team dropping and any
// ball reaching its mouth pressing it, that set it off in 100% (2 places), 88% (4) and 95% (6) of
// 40 rounds each. Narrower slots press less, but a big ball can then lodge across the mouth and
// the round never ends.
export function triggerWidth(radius) {
  return 2 * radius;
}

// The board for n places has room for one slot more (a peg gap wider, up to the full width);
// the trigger slot takes its width at `at` and the places share the rest equally.
export function slotWidthsWithTrigger(n, radius, at) {
  const width = boardWidth(n + 1);
  const place = (width - triggerWidth(radius)) / n;
  const widths = Array.from({ length: n }, () => place);
  widths.splice(at, 0, triggerWidth(radius));
  return widths;
}

// How many places fit beside the trigger slot at the full width.
export function maxSlots(radius) {
  return Math.min(12, Math.floor((GEOMETRY.width - triggerWidth(radius)) / minSlotWidth(radius)));
}

export function equalWidths(n) {
  return Array.from({ length: n }, () => GEOMETRY.width / n);
}

// A board for few slots is narrower, so each slot stays about as wide as on the full board
// (220px for two, 200px for six): picking from two should feel as tight as picking from six.
// The width is always a whole number of peg gaps, so the lattice and its wall clearances are
// the same at every size.
export function boardWidth(slotCount) {
  const g = GEOMETRY;
  return Math.min(g.width, 2 * PEG_MARGIN + g.colGap * Math.max(1, slotCount - 1));
}

// Even rows leave 116px to the wall, wider than a ball. Odd rows stop well short of the
// wall and get a half-round bump centred on it, which always pushes balls inward:
// any gap narrower than a ball between a peg and the wall becomes a pocket.
export function pegColumns(width, row) {
  const first = row % 2 === 1 ? PEG_MARGIN + GEOMETRY.colGap / 2 : PEG_MARGIN;
  const xs = [];
  for (let x = first; x <= width - first + 1; x += GEOMETRY.colGap) xs.push(x);
  return xs;
}

// Each round gets its own bumper layout: as many bumpers as the board is wide for, plus one, so
// even the narrowest board has four. Bumpers skip the top row (straight under the drop) and an
// even row's outermost peg: a bumper there narrows the wall gap below a big ball. The bottom row
// may have them, kicking balls about just over the slots. No two bumpers touch, so their kicks
// never stack.
// rows: how many peg rows the board has; a taller board gets proportionally more bumpers.
export function randomBumpers(rng, width = GEOMETRY.width, rows = GEOMETRY.pegRows) {
  const g = GEOMETRY;
  const spots = [];
  for (let row = 1; row < rows; row++) {
    for (const x of pegColumns(width, row)) {
      if (row % 2 === 1 || (x > PEG_MARGIN && x < width - PEG_MARGIN)) spots.push({ row, x });
    }
  }
  const count = Math.round((BUMPER_COUNT * width * rows) / (g.width * g.pegRows)) + 1;
  // Random picks that may not touch can box themselves in short of the count, so a few fresh
  // tries are made and the fullest kept.
  let best = [];
  for (let attempt = 0; attempt < 12 && best.length < count; attempt++) {
    const left = [...spots];
    const picked = [];
    while (picked.length < count && left.length > 0) {
      const [spot] = left.splice(Math.floor(rng() * left.length), 1);
      if (picked.some((p) => Math.abs(p.row - spot.row) <= 1 && Math.abs(p.x - spot.x) <= g.colGap)) continue;
      picked.push(spot);
    }
    if (picked.length > best.length) best = picked;
  }
  return best;
}

const within = (rng, [lo, hi]) => lo + rng() * (hi - lo);

// This round's vines, for the 계곡 map: { branches, vines }. Along each peg row below the top one,
// the peg places are split into runs of one to three, each run a branch tilted a little at a height
// of its own (branchTop says where its top is) with a vine draped over it for each place, hanging
// to near the place. A branch never comes up into the drop line.
export function randomVineField(rng, width = GEOMETRY.width, rows = GEOMETRY.pegRows) {
  const g = GEOMETRY;
  const branches = [];
  const vines = [];
  for (let row = 1; row < rows; row++) {
    const y = g.pegTop + row * g.rowGap;
    const places = pegColumns(width, row);
    for (let i = 0; i < places.length; ) {
      const xs = places.slice(i, i + 1 + Math.floor(rng() * 3)).map((x) => x + (rng() - 0.5) * VINE_JITTER.x);
      i += xs.length;
      const branch = { x0: xs[0] - 55, x1: xs.at(-1) + 55, mid: (xs[0] + xs.at(-1)) / 2, y: Math.max(g.dropY + 50, y - within(rng, VINE_LENGTH)), tilt: (rng() - 0.5) * 0.08 };
      branches.push(branch);
      for (const x of xs) {
        const top = branchTop(branch, x);
        vines.push({
          x,
          y: top,
          length: y + (rng() - 0.5) * VINE_JITTER.y - top,
          sway: within(rng, VINE_SWAY),
          rate: within(rng, VINE_RATE),
          phase: rng() * 2 * Math.PI,
          spring: within(rng, VINE_SPRING),
          kick: within(rng, VINE_KICK),
        });
      }
    }
  }
  return { branches, vines };
}

// Where a branch's top is at x.
export function branchTop(branch, x) {
  return branch.y + branch.tilt * (x - branch.mid);
}

// How far a free vine hangs from straight down at time t, swaying in the wind, in radians.
export function vineAngle(vine, t) {
  return vine.sway * Math.sin(vine.rate * t + vine.phase);
}

function vineTip(vine, t) {
  const a = vineAngle(vine, t);
  return { x: vine.x + Math.sin(a) * vine.length, y: vine.y + Math.cos(a) * vine.length };
}

// plain: whether the pegs and bumpers are there; the wall bumps always are.
function buildPegs(g, width, bumpers, plain) {
  const pegs = [];
  for (let row = 0; row < g.pegRows; row++) {
    const y = g.pegTop + row * g.rowGap;
    for (const x of plain ? pegColumns(width, row) : []) {
      const bumper = bumpers.some((b) => b.row === row && b.x === x);
      pegs.push({ x, y, r: bumper ? g.bumperRadius : g.pegRadius, kind: bumper ? 'bumper' : 'peg' });
    }
    if (row % 2 === 1) {
      pegs.push({ x: 0, y, r: g.wallBumpRadius, kind: 'wall' });
      pegs.push({ x: width, y, r: g.wallBumpRadius, kind: 'wall' });
    }
  }
  return pegs;
}

// The layout the simulation tests run on. On a narrower board the spots past its edge drop out.
export const FIXED_BUMPERS = [
  { row: 1, x: 410 }, { row: 1, x: 790 }, { row: 3, x: 600 }, { row: 5, x: 220 }, { row: 5, x: 980 }, { row: 6, x: 505 },
];

// triggerSlot: which slot is the spring trigger's, or none. See slotWidthsWithTrigger. rows: how
// many peg rows; more make the drop longer, the slots lower down and the board taller. field: what
// the map adds to the board this round, or nothing (see randomField in gimmicks.js):
// - vines, branches: the 계곡 map's, from randomVineField, in place of the pegs and bumpers;
// - devices: things a ball sets off by touching them, { kind, x, y, r, solid }. A solid one is an
//   obstacle, the others let balls through;
// - belts: conveyor belts, { x0, x1, y, dir };
// - wheel: the big wheel, { x, y }, whose hub is an obstacle;
// - cleared(x, y): whether a peg or bumper there has to make room for these.
export function createBoard(slotWidths, radius = BALL.size, bumpers = FIXED_BUMPERS, triggerSlot = null, rows = GEOMETRY.pegRows, field = null) {
  const g = { ...GEOMETRY, pegRows: rows };
  const width = boardWidth(slotWidths.length);
  const total = slotWidths.reduce((a, b) => a + b, 0);
  const slotEdges = [0];
  for (const w of slotWidths) slotEdges.push(slotEdges.at(-1) + (w / total) * width);
  slotEdges[slotEdges.length - 1] = width;
  const dividers = slotEdges.slice(1, -1);
  const pegBottom = g.pegTop + (g.pegRows - 1) * g.rowGap;
  const floorY = pegBottom + g.slotRoom;
  // Dividers are lower than a ball is tall, in proportion to it, so balls of every size can
  // bounce over them about as often.
  const dividerTop = floorY - radius * DIVIDER_PER_RADIUS;
  const pegs = buildPegs(g, width, bumpers, !field?.vines?.length).filter((p) => p.kind === 'wall' || !field?.cleared?.(p.x, p.y));
  const devices = field?.devices ?? [];
  const belts = field?.belts ?? [];
  const wheel = field?.wheel ?? null;
  const solid = [
    ...devices.filter((d) => d.solid),
    ...(wheel ? [{ x: wheel.x, y: wheel.y, r: WHEEL_HUB, kind: 'hub' }] : []),
    // The rounded ends of a belt; its flat top and bottom are dealt with in collideStatic.
    ...belts.flatMap((b) => [b.x0, b.x1].map((x) => ({ x, y: b.y, r: BELT_HALF, kind: 'belt' }))),
  ];
  const caps = dividers.map((x) => ({ x, y: dividerTop, r: g.dividerHalfWidth, kind: 'divider' }));
  return {
    ...g,
    width,
    ballRadius: radius,
    pegs,
    obstacles: pegs.concat(solid, caps),
    pegBottom,
    dividerTop,
    // Lids sit just above the divider caps, so a ball sliding along one does not snag on a cap.
    lidY: dividerTop - g.dividerHalfWidth - 2,
    floorY,
    cupDepth: radius * CUP_PER_RADIUS,
    height: floorY + 90,
    slotEdges,
    dividers,
    triggerSlot,
    vines: field?.vines ?? [],
    branches: field?.branches ?? [],
    devices,
    belts,
    wheel,
  };
}

// The spring under every slot throws each ball in them back up, a little sideways, so even a
// ball that had settled goes round again, along with any balls in `also`. Returns the balls
// thrown.
export function springSlots(world, also = []) {
  const { rng } = world;
  const thrown = world.balls.filter((b) => b.zone !== null || also.includes(b));
  for (const b of thrown) {
    fling(world, b, (rng() * 2 - 1) * SPRING_SIDE, -(SPRING_SPEED + rng() * 300), SPRING_FLIGHT);
  }
  return thrown;
}

// Sets off ball's spikes if another ball is within their reach: each one there is thrown up and
// away from it. Returns the balls thrown, none while nobody is that close. A snowball goes off the
// same way, reaching farther and throwing harder the more snow is on it.
export function blast(world, ball, reach = BLAST_REACH, power = 1) {
  const { rng } = world;
  if (ball.held) return [];
  const thrown = world.balls.filter((b) => b !== ball && !b.held && Math.hypot(b.cx - ball.cx, b.cy - ball.cy) < b.R + ball.R + reach);
  for (const b of thrown) {
    const side = Math.sign(b.cx - ball.cx) || (rng() < 0.5 ? -1 : 1);
    fling(world, b, side * BLAST_SIDE * power * (0.85 + rng() * 0.3), -BLAST_UP * power * (0.9 + rng() * 0.2));
  }
  if (thrown.length > 0) {
    setVelocity(ball, ball.vx * 0.3, -BLAST_RECOIL);
    ball.bounceAt = world.time;
  }
  return thrown;
}

// A geyser at x throws up every ball in its water, except those in `hit`, which it has thrown
// already. Returns the balls thrown.
export function gush(world, x, hit) {
  const { rng, board } = world;
  const thrown = world.balls.filter((b) => !hit.has(b) && !b.held && Math.abs(b.cx - x) < GEYSER.half && b.cy > board.floorY - GEYSER.height);
  for (const b of thrown) {
    fling(world, b, b.vx * 0.3 + (rng() * 2 - 1) * GEYSER.side, -(GEYSER.speed + rng() * 400), SPRING_FLIGHT);
  }
  return thrown;
}

// Takes a ball off the vine it is swinging on, if any.
function offVine(world, ball) {
  const v = ball.vine;
  if (!v) return;
  v.ball = null;
  ball.vine = null;
  ball.lastVine = v.vine;
  ball.vineAt = world.time;
}

// The slot floor under x: lowest in a slot's middle and rising toward its dividers. The trigger
// slot's floor is its button, flat. slope is dy/dx there.
export function floorAt(board, x) {
  const { cup, u } = bowl(board, x);
  return board.floorY - cup * u * u;
}

function bowl(board, x) {
  const i = slotAt(board, x);
  if (i === board.triggerSlot) return { cup: 0, u: 0, half: 1 };
  const x0 = board.slotEdges[i];
  const x1 = board.slotEdges[i + 1];
  const half = (x1 - x0) / 2;
  return { cup: board.cupDepth, u: Math.min(1, Math.max(-1, (x - x0 - half) / half)), half };
}

function slopeAt(board, x) {
  const { cup, u, half } = bowl(board, x);
  return (-2 * cup * u) / half;
}

export function slotAt(board, x) {
  const e = board.slotEdges;
  for (let i = 0; i < e.length - 1; i++) if (x < e[i + 1]) return i;
  return e.length - 2;
}

export function createWorld(board, rng, physics = physicsFrom(BALL)) {
  // closed: empty slots with a lid over them. The round decides which. vines: one per board vine,
  // with the ball swinging on it, if any (see swingVines).
  const vines = board.vines.map((vine) => ({ vine, ball: null, dir: 0, since: 0, taut: false }));
  return { board, rng, physics, time: 0, gravity: board.gravity, beltSpeed: 0, balls: [], nextId: 1, touching: new Set(), closed: new Set(), endgame: false, decided: false, vines };
}

// A closed slot has a lid just above the divider tops: a ball coming down onto it lands there as
// on the floor, bounces and slides off toward a free slot (see lidTilt). A ball already below
// the lid when it closes stays under it.
function floorUnder(world, b) {
  const { board } = world;
  return b.cy < board.lidY && world.closed.has(slotAt(board, b.cx)) ? board.lidY : board.floorY;
}

// The middle of the nearest free slot to x: one with no lid and no other ball down in it (a ball
// knocked about in its slot still has it). null when there is none.
function nearestFree(world, x, self = null) {
  const e = world.board.slotEdges;
  const taken = new Set(world.balls.filter((b) => b !== self && b.zone !== null && !b.stacked).map((b) => b.zone));
  let best = null;
  for (let i = 0; i < e.length - 1; i++) {
    if (world.closed.has(i) || taken.has(i)) continue;
    const mid = (e[i] + e[i + 1]) / 2;
    if (best === null || Math.abs(mid - x) < Math.abs(best - x)) best = mid;
  }
  return best;
}

// Which way (-1 or 1) the nearest free slot is from x, or 0 when there is none.
function towardFree(world, x, self = null) {
  const best = nearestFree(world, x, self);
  return best === null ? 0 : Math.sign(best - x);
}

// Sideways acceleration on a ball resting on a lid, as if the lid sloped toward a free slot,
// and on a ball flung off another one, below the pegs and not yet at rest, drawing it on toward
// the nearest free slot instead of onto the next ball. In the endgame (world.endgame, set by the
// round) every ball below the pegs not yet at rest is drawn in, harder.
function drift(world, b) {
  if (b.onLid) return towardFree(world, b.cx) * LID_TILT;
  if (b.settled || b.cy <= world.board.pegBottom) return 0;
  if (world.endgame) return towardFree(world, b.cx, b) * HOMING_END;
  return b.slotBounces > 0 ? towardFree(world, b.cx, b) * HOMING : 0;
}

// Each ball carries its own physics (size, softness, bounce), so team members can differ.
export function dropBall(world, x, vx = 0, phys = world.physics, y = world.board.dropY) {
  const R = phys.radius;
  const pts = [];
  const rest = [];
  for (let i = 0; i < POINTS; i++) {
    const a = (i / POINTS) * Math.PI * 2;
    const px = x + Math.cos(a) * R;
    const py = y + Math.sin(a) * R;
    pts.push({ x: px, y: py, px: px - vx * DT, py });
    rest.push({ x: Math.cos(a) * R, y: Math.sin(a) * R });
  }
  const ball = {
    id: world.nextId++,
    phys,
    pts,
    rest,
    R,
    area0: Math.PI * R * R * 0.98,
    edge0: 2 * R * Math.sin(Math.PI / POINTS),
    cx: x,
    cy: y,
    vx,
    vy: 0,
    angle: 0,
    squeeze: 0,
    bottom: y + R,
    bumpAt: -9,
    bounceAt: -9,
    calmSince: 0,
    settledAt: 0,
    slotBounces: 0,
    shake: { x, y, since: world.time, count: 0 },
    still: { x, y, since: world.time },
    zone: null,
    enteredAt: 0,
    settled: false,
    slot: null,
    onFloor: false,
    touching: new Set(),
  };
  world.balls.push(ball);
  return ball;
}

// Takes hold of a ball: from now on it hangs exactly at (x, y), feeling no gravity and passing
// through everything, until it is let go. Move it by holding it somewhere else each step.
export function hold(world, ball, x, y) {
  offVine(world, ball);
  ball.held = { x, y };
}

// Lets go of a held ball, sending it off at this velocity.
export function letGo(world, ball, vx, vy) {
  ball.held = null;
  fling(world, ball, vx, vy);
}

// Sends a ball off at this velocity, wherever it is: off its vine, and in the air at once, with no
// slot drag and its slot bounces starting afresh. free: how long it flies through the pegs while it
// is rising.
export function fling(world, ball, vx, vy, free = 0) {
  offVine(world, ball);
  setVelocity(ball, vx, vy);
  ball.bounceAt = world.time;
  ball.slotBounces = 0;
  if (free > 0) ball.flyingUntil = world.time + free;
}

// Pushes a ball along for one step at this acceleration.
export function push(ball, ax, ay) {
  for (const p of ball.pts) {
    p.px -= ax * DT * DT;
    p.py -= ay * DT * DT;
  }
}

// Two balls trade places, and with them how fast they were going.
export function swapPlaces(world, a, b) {
  const was = [a, b].map((o) => ({ x: o.cx, y: o.cy, vx: o.vx, vy: o.vy }));
  for (const [ball, to] of [[a, was[1]], [b, was[0]]]) {
    offVine(world, ball);
    translate(ball, to.x - ball.cx, to.y - ball.cy);
    // Or the jump would count as speed.
    ball.prevCx = ball.cx;
    ball.prevCy = ball.cy;
    // At rest or not, it has to settle anew where it now is.
    ball.settled = false;
    ball.slot = null;
    ball.calmSince = world.time;
    ball.still = { x: ball.cx, y: ball.cy, since: world.time };
    fling(world, ball, to.vx, to.vy);
  }
}

export function removeBall(world, ball) {
  world.balls = world.balls.filter((b) => b !== ball);
}

function centroid(b) {
  let x = 0;
  let y = 0;
  for (const p of b.pts) {
    x += p.x;
    y += p.y;
  }
  b.cx = x / POINTS;
  b.cy = y / POINTS;
}

function area(b) {
  let a = 0;
  for (let i = 0; i < POINTS; i++) {
    const p = b.pts[i];
    const q = b.pts[(i + 1) % POINTS];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

function setVelocity(b, vx, vy) {
  for (const p of b.pts) {
    p.px = p.x - vx * DT;
    p.py = p.y - vy * DT;
  }
}

function translate(b, x, y) {
  for (const p of b.pts) {
    p.x += x;
    p.y += y;
    p.px += x;
    p.py += y;
  }
  b.cx += x;
  b.cy += y;
}

function inside(pts, x, y) {
  let hit = false;
  for (let i = 0, j = POINTS - 1; i < POINTS; j = i++) {
    const a = pts[i];
    const c = pts[j];
    if (a.y > y !== c.y > y && x < ((c.x - a.x) * (y - a.y)) / (c.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

function nearestEdge(pts, x, y) {
  let best = null;
  for (let i = 0; i < POINTS; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % POINTS];
    const ex = q.x - p.x;
    const ey = q.y - p.y;
    const t = Math.min(1, Math.max(0, ((x - p.x) * ex + (y - p.y) * ey) / (ex * ex + ey * ey || 1e-6)));
    const cx = p.x + ex * t;
    const cy = p.y + ey * t;
    const d = Math.hypot(cx - x, cy - y);
    if (!best || d < best.d) best = { p, q, t, cx, cy, d };
  }
  return best;
}

function constrain(b, phys) {
  for (let i = 0; i < POINTS; i++) {
    const p = b.pts[i];
    const q = b.pts[(i + 1) % POINTS];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy) || 1e-6;
    const c = ((d - b.edge0) / d) * 0.5 * phys.edge;
    p.x += dx * c;
    p.y += dy * c;
    q.x -= dx * c;
    q.y -= dy * c;
  }
  let perimeter = 0;
  for (let i = 0; i < POINTS; i++) {
    const p = b.pts[i];
    const q = b.pts[(i + 1) % POINTS];
    perimeter += Math.hypot(q.x - p.x, q.y - p.y);
  }
  const push = ((b.area0 - area(b)) / perimeter) * phys.pressure;
  const moves = b.pts.map((p, i) => {
    const prev = b.pts[(i + POINTS - 1) % POINTS];
    const next = b.pts[(i + 1) % POINTS];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const l = Math.hypot(tx, ty) || 1e-6;
    return { x: (ty / l) * push, y: (-tx / l) * push };
  });
  b.pts.forEach((p, i) => {
    p.x += moves[i].x;
    p.y += moves[i].y;
  });

  centroid(b);
  let s = 0;
  let c = 0;
  b.pts.forEach((p, i) => {
    const q = b.rest[i];
    const dx = p.x - b.cx;
    const dy = p.y - b.cy;
    s += q.x * dy - q.y * dx;
    c += q.x * dx + q.y * dy;
  });
  b.angle = Math.atan2(s, c);
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  b.pts.forEach((p, i) => {
    const q = b.rest[i];
    p.x += (b.cx + q.x * cos - q.y * sin - p.x) * phys.shape;
    p.y += (b.cy + q.x * sin + q.y * cos - p.y) * phys.shape;
  });
}

function pushPointOut(p, cx, cy, minDist, friction) {
  const dx = p.x - cx;
  const dy = p.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist) return false;
  const d = Math.sqrt(d2) || 1e-6;
  const nx = dx / d;
  const ny = dy / d;
  p.x = cx + nx * minDist;
  p.y = cy + ny * minDist;
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  p.px += (vx - vn * nx) * friction;
  p.py += (vy - vn * ny) * friction;
  return true;
}

// Obstacles are tested against the skin's edges, not only its points: when the jelly
// stretches, a peg slips between two points, ends up inside the body and the ball hangs on it.
function collideEdge(p, q, ob) {
  const ex = q.x - p.x;
  const ey = q.y - p.y;
  const t = Math.min(1, Math.max(0, ((ob.x - p.x) * ex + (ob.y - p.y) * ey) / (ex * ex + ey * ey || 1e-6)));
  const dx = p.x + ex * t - ob.x;
  const dy = p.y + ey * t - ob.y;
  const min = ob.r + POINT_R;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return null;
  const d = Math.sqrt(d2) || 1e-6;
  const nx = dx / d;
  const ny = dy / d;
  const w1 = 1 - t;
  const w2 = t;
  const s = (min - d) / (w1 * w1 + w2 * w2);
  for (const [pt, w] of [[p, w1], [q, w2]]) {
    pt.x += nx * s * w;
    pt.y += ny * s * w;
    const vx = pt.x - pt.px;
    const vy = pt.y - pt.py;
    const vn = vx * nx + vy * ny;
    pt.px += (vx - vn * nx) * 0.2 * w;
    pt.py += (vy - vn * ny) * 0.2 * w;
  }
  return { nx, ny };
}

// A peg that ends up inside the body (a ball crushed onto it by others) is expelled by moving
// the whole ball off it, using the body's actual outline: a stretched ball moved by its rest
// radius alone still has the peg inside, and folding only the nearest skin gets pushed back in.
function expel(b, ob) {
  const dx = b.cx - ob.x;
  const dy = b.cy - ob.y;
  const d = Math.hypot(dx, dy) || 1e-6;
  const ux = dx / d;
  const uy = dy / d;
  let back = Infinity;
  for (const p of b.pts) back = Math.min(back, (p.x - ob.x) * ux + (p.y - ob.y) * uy);
  const shift = Math.max(0, ob.r + POINT_R - back);
  translate(b, ux * shift, uy * shift);
}

const PASSED_FLYING = new Set(['peg', 'bumper', 'hub', 'belt']);

function collideStatic(world, b) {
  if (b.held) return;
  const { board } = world;
  const floor = floorUnder(world, b);
  const friction = floor === board.lidY ? LID_FRICTION : FLOOR_FRICTION;
  const reach = b.R * 1.6;
  // Sprung and still rising: through the pegs and bumpers.
  const flying = b.flyingUntil > world.time && b.vy < 0;
  for (const ob of board.obstacles) {
    if (flying && (ob.solid || PASSED_FLYING.has(ob.kind))) continue;
    if (Math.abs(b.cx - ob.x) > reach + ob.r || Math.abs(b.cy - ob.y) > reach + ob.r) continue;
    if (inside(b.pts, ob.x, ob.y)) {
      expel(b, ob);
      b.touching.add(ob);
      continue;
    }
    for (let i = 0; i < POINTS; i++) {
      const hit = collideEdge(b.pts[i], b.pts[(i + 1) % POINTS], ob);
      if (!hit) continue;
      b.touching.add(ob);
      if (ob.kind === 'bumper' && world.time - b.bumpAt > 0.2) {
        b.bumpAt = world.time;
        const kick = BUMPER_KICK * DT;
        for (const q of b.pts) {
          q.px -= hit.nx * kick;
          q.py -= hit.ny * kick;
        }
      }
    }
  }
  if (!flying) for (const belt of board.belts) rideBelt(world, b, belt);
  for (const p of b.pts) {
    if (p.y > board.dividerTop - 4) {
      for (const x of board.dividers) {
        if (Math.abs(p.x - x) > board.dividerHalfWidth + 4) continue;
        const cy = Math.min(Math.max(p.y, board.dividerTop), board.floorY);
        pushPointOut(p, x, cy, board.dividerHalfWidth + POINT_R, 0.2);
      }
    }
    if (p.x < POINT_R) {
      p.x = POINT_R;
      p.py += (p.y - p.py) * 0.3;
    } else if (p.x > board.width - POINT_R) {
      p.x = board.width - POINT_R;
      p.py += (p.y - p.py) * 0.3;
    }
    if (floor === board.lidY) {
      if (p.y > floor - POINT_R) {
        p.y = floor - POINT_R;
        p.px += (p.x - p.px) * friction;
      }
      continue;
    }
    // Out along the bowl's normal, so a ball on its slope is eased toward the middle.
    const depth = p.y - (floorAt(board, p.x) - POINT_R);
    if (depth > 0) {
      const s = slopeAt(board, p.x);
      const k = depth / (1 + s * s);
      p.x += s * k;
      p.y -= k;
      p.px += (p.x - p.px) * friction;
    }
  }
}

// A belt's flat run: skin is kept off it, and what lies on top is drawn along with it.
function rideBelt(world, b, belt) {
  if (b.cx < belt.x0 - b.R * 1.6 || b.cx > belt.x1 + b.R * 1.6 || Math.abs(b.cy - belt.y) > b.R * 1.6 + BELT_HALF) return;
  // A ball crushed or thrown onto it hard enough can end up with the belt inside it: out as one,
  // back to the side most of it is on.
  const nearest = { x: Math.min(Math.max(b.cx, belt.x0), belt.x1), y: belt.y, r: BELT_HALF };
  if (inside(b.pts, nearest.x, nearest.y)) expel(b, nearest);
  const step = belt.dir * world.beltSpeed * DT;
  for (const p of b.pts) {
    const x = Math.min(Math.max(p.x, belt.x0), belt.x1);
    if (!pushPointOut(p, x, belt.y, BELT_HALF + POINT_R, 0) || p.y > belt.y) continue;
    p.px += (p.x - p.px - step) * BELT_GRIP;
  }
}

function collideBalls(world) {
  const balls = world.balls.filter((b) => !b.held);
  // Solver fallback: once two bodies are this deep in each other, edge-by-edge pushes can no
  // longer tell which way is out, so the whole balls are pulled apart first.
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i];
      const b = balls[j];
      const min = (a.R + b.R) * MERGE_LIMIT;
      const dx = b.cx - a.cx;
      const dy = b.cy - a.cy;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const ux = d > 1e-3 ? dx / d : 1;
      const uy = d > 1e-3 ? dy / d : 0;
      const half = (min - d) / 2;
      translate(a, -ux * half, -uy * half);
      translate(b, ux * half, uy * half);
    }
  }
  // Balls keep a thin skin gap. Contact is resolved before a point gets inside: once a point is
  // deep in, the nearest edge can be the far side and the fix pushes it straight through.
  for (const a of balls) {
    for (const b of balls) {
      if (a === b || Math.hypot(a.cx - b.cx, a.cy - b.cy) > (a.R + b.R) * 1.4) continue;
      for (const p of a.pts) {
        const ins = inside(b.pts, p.x, p.y);
        const e = nearestEdge(b.pts, p.x, p.y);
        if (!ins && e.d >= SKIN) continue;
        const d = e.d || 1e-6;
        const k = ins ? (d + SKIN) / d : -(SKIN - d) / d;
        const dx = ((e.cx - p.x) * k) / 2;
        const dy = ((e.cy - p.y) * k) / 2;
        p.x += dx;
        p.y += dy;
        const w1 = 1 - e.t;
        const w2 = e.t;
        const s = 1 / (w1 * w1 + w2 * w2);
        e.p.x -= dx * s * w1;
        e.p.y -= dy * s * w1;
        e.q.x -= dx * s * w2;
        e.q.y -= dy * s * w2;
        world.touching.add(a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`);
      }
    }
  }
}

function touches(a, b) {
  return Math.hypot(a.cx - b.cx, a.cy - b.cy) < a.R + b.R + SKIN + 6;
}

// A ball counts as in a slot once its underside is below the divider tops, or when it rests on
// a ball that is already in that slot: a pile in one slot is a duplicate to re-drop, not a stall.
function assignZones(world) {
  const { board, balls } = world;
  for (const b of balls) {
    b.zone = !b.held && b.bottom > board.dividerTop + 8 ? slotAt(board, b.cx) : null;
    b.stacked = false;
  }
  for (let pass = 0; pass < 2; pass++) {
    for (const b of balls) {
      if (b.zone !== null || b.held) continue;
      const base = balls.find((o) => o.zone !== null && o.cy > b.cy && slotAt(board, b.cx) === o.zone && touches(b, o));
      if (base) {
        b.zone = base.zone;
        b.stacked = true;
      }
    }
  }
}

// Time a ball has stayed within `radius` of an anchor point; jelly jitters in place, so
// "still" means not drifting, not zero velocity.
function stillFor(tracker, b, radius, now) {
  if (Math.hypot(b.cx - tracker.x, b.cy - tracker.y) > radius) {
    tracker.x = b.cx;
    tracker.y = b.cy;
    tracker.since = now;
    tracker.count = 0;
  }
  return now - tracker.since;
}

// A ball that lands on one already sitting in a slot is flung up and sideways, usually over the
// divider into the next slot. Capped per ball: crowded slots otherwise ping-pong for many seconds.
function slotBounces(world, emit) {
  const { board, balls, rng } = world;
  for (const a of balls) {
    const landedOnBall = a.zone === null || a.stacked;
    if (!landedOnBall || a.held || world.time - a.bounceAt < 0.35) continue;
    const base = balls.find((b) => b !== a && b.zone !== null && !b.stacked && b.cy > a.cy && Math.hypot(b.vx, b.vy) < 80 && touches(a, b));
    if (!base || a.slotBounces >= (base.settled ? MAX_SETTLED_BOUNCES : MAX_SLOT_BOUNCES)) continue;
    const dx = a.cx - base.cx;
    const free = base.settled ? nearestFree(world, a.cx, a) : null;
    let side = (free !== null && Math.sign(free - a.cx)) || (Math.abs(dx) > 6 ? Math.sign(dx) : rng() < 0.5 ? -1 : 1);
    const hop = board.width / (board.slotEdges.length - 1);
    if (a.cx + side * hop < 0 || a.cx + side * hop > board.width) side = -side;
    const fall = a.inVy ?? a.vy;
    const reach = free === null ? 0 : Math.abs(free - a.cx) / HOP_FLIGHT;
    const speed = Math.min(HOP_SPEED[1], Math.max(HOP_SPEED[0], reach)) * (0.95 + rng() * 0.1) + (reach ? 0 : rng() * 120);
    setVelocity(a, side * speed, -(760 + rng() * 120));
    const shove = world.endgame ? 0 : (a.slotBounces > 0 ? FLUNG_SHOVE : 1) * SHOVE * Math.min(1, Math.max(0, (fall - SHOVE_FROM) / (SHOVE_FULL - SHOVE_FROM)));
    if (shove > 0) setVelocity(base, -side * shove * SHOVE_SIDE, -shove);
    else for (const p of base.pts) if (p.y < base.cy) p.py -= 5;
    a.bounceAt = world.time;
    a.slotBounces += 1;
    emit({ type: 'hit', kind: 'slotBounce', ball: a, target: base, speed: 900 });
  }
}

// A vine stretched past its length pulls the ball on it back toward where it is tied, as hard as
// the vine is stiff and as far as it is stretched, and soaks up part of the stretching speed.
function pullOnVines(world) {
  for (const v of world.vines) {
    const b = v.ball;
    if (!b) continue;
    const dx = b.cx - v.vine.x;
    const dy = b.cy - v.vine.y;
    const d = Math.hypot(dx, dy);
    if (d <= v.vine.length) continue;
    const outward = (b.vx * dx + b.vy * dy) / d;
    const k = (v.vine.spring * (d - v.vine.length) * DT * DT + VINE_DAMP * outward * DT) / d;
    for (const p of b.pts) {
      p.x -= dx * k;
      p.y -= dy * k;
    }
  }
}

// The vine's last stretch: a ball on it never gets farther than VINE_STRETCH of its length from
// where it is tied. Only the positions move, so the pull turns its velocity into the swing.
function holdOnVines(world) {
  for (const v of world.vines) {
    const b = v.ball;
    if (!b) continue;
    centroid(b);
    const dx = b.cx - v.vine.x;
    const dy = b.cy - v.vine.y;
    const d = Math.hypot(dx, dy);
    const most = v.vine.length * VINE_STRETCH;
    if (d <= most) continue;
    const k = (d - most) / d;
    for (const p of b.pts) {
      p.x -= dx * k;
      p.y -= dy * k;
    }
    b.cx -= dx * k;
    b.cy -= dy * k;
  }
}

// A free vine is caught by a falling ball that reaches its tip, which is pushed across to swing
// over to the side it did not come from. Once the vine is taut under it, a swinging ball lets go
// on the far upswing or at the top of its swing, or when it has held on long enough, and leaps on.
function swingVines(world, emit) {
  const now = world.time;
  const noCatch = world.endgame || world.decided;
  const free = (o, vine) => !o.vine && !o.held && o.zone === null && !(now - o.vineAt < (o.lastVine === vine ? VINE_REGRAB : VINE_REST));
  for (const v of world.vines) {
    const { vine } = v;
    if (v.ball && !world.balls.includes(v.ball)) v.ball = null;
    const b = v.ball;
    if (b) {
      const dx = b.cx - vine.x;
      const dy = b.cy - vine.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      if (d > vine.length * 0.95) v.taut = true;
      const swung = v.dir * Math.atan2(dx, dy);
      const along = (v.dir * (b.vx * dy - b.vy * dx)) / d;
      const held = now - v.since;
      const thief = held < VINE_GRIP || noCatch ? null : world.balls.find((o) => free(o, vine) && touches(o, b) && Math.hypot(o.cx - vine.x, o.cy - vine.y) < vine.length * VINE_STRETCH);
      if (thief) {
        offVine(world, b);
        setVelocity(b, b.vx * 0.5 + (Math.sign(b.cx - thief.cx) || 1) * VINE_BUMP, b.vy);
        grab(world, v, thief, -Math.sign(thief.cx - vine.x) || 1);
        emit({ type: 'vine', action: 'steal', ball: thief, from: b, vine });
        continue;
      }
      const far = v.taut && swung > VINE_RELEASE && along > 0;
      const top = v.taut && along < 0;
      if (held < VINE_GRIP || (!far && !top && held < VINE_HOLD)) continue;
      const vx = b.vx * VINE_FLING + v.dir * VINE_LEAP.side * vine.kick;
      const vy = Math.max(-VINE_LEAP_UP, b.vy * VINE_FLING - VINE_LEAP.up * vine.kick);
      const slow = Math.min(1, VINE_LEAP_MOST / Math.hypot(vx, vy));
      setVelocity(b, vx * slow, vy * slow);
      offVine(world, b);
      emit({ type: 'vine', action: 'release', ball: b, vine, angle: Math.atan2(dx, dy) });
      continue;
    }
    if (noCatch) continue;
    const tip = vineTip(vine, now);
    const caught = world.balls.find((o) => free(o, vine) && o.vy > 0 && Math.hypot(o.cx - tip.x, o.cy - tip.y) < o.R * VINE_CATCH);
    if (!caught) continue;
    grab(world, v, caught, -Math.sign(caught.cx - tip.x) || Math.sign(caught.vx) || (world.rng() < 0.5 ? -1 : 1));
    emit({ type: 'vine', action: 'grab', ball: caught, vine });
  }
}

// Puts a ball on a vine, pushed off toward dir.
function grab(world, v, ball, dir) {
  setVelocity(ball, ball.vx + dir * VINE_PUSH * v.vine.kick, ball.vy);
  Object.assign(v, { ball, dir, since: world.time, taut: false });
  ball.vine = v;
}

function updateBall(world, b, emit) {
  const { board, rng } = world;
  const now = world.time;
  if (b.zone !== b.lastZone) {
    b.lastZone = b.zone;
    b.enteredAt = now;
  }
  if (b.zone === null || Math.hypot(b.vx, b.vy) > CALM_SPEED) b.calmSince = now;
  const still = stillFor(b.still, b, SETTLE_RADIUS, now) >= SETTLE_TIME;
  const settled = b.zone !== null && (still || now - b.calmSince >= CALM_TIME);
  if (settled && !b.settled) {
    b.settled = true;
    b.settledAt = now;
    b.slot = b.zone;
    emit({ type: 'settle', ball: b });
  } else if (!settled && b.settled) {
    b.settled = false;
    b.slot = null;
  }
  // A ball making no progress outside the slots (balanced or wedged on a peg) gets a shake,
  // like tapping a real board: toward the middle near a wall, harder each time it repeats.
  if (b.held) b.shake.since = now;
  else if (b.zone === null && stillFor(b.shake, b, SHAKE_RADIUS, now) > SHAKE_TIME) {
    const nearWall = b.cx < 220 || b.cx > board.width - 220;
    const side = nearWall ? Math.sign(board.width / 2 - b.cx) : rng() < 0.5 ? -1 : 1;
    const power = 1 + 0.5 * Math.min(b.shake.count, 4);
    setVelocity(b, side * 300 * power, -240 * power);
    b.shake.count += 1;
    b.shake.since = now;
  }
}

// A soft ball soaks up most of an impact, so on its own it barely scatters sideways and its
// landing slot follows its starting x too closely. Each fresh peg contact gets a random sideways
// nudge, like the spin a real ball picks up, to keep the outcome well mixed.
function scatter(world, b) {
  const kick = (world.rng() * 2 - 1) * PEG_SCATTER * DT;
  for (const p of b.pts) p.px -= kick;
}

// Position projection stops a ball dead against a peg, so it slides around pegs instead of
// bouncing off them and the path follows the peg layout. On a fresh contact, part of the
// incoming speed is handed back outward along the contact normal.
function rebound(b, nx, ny, restitution) {
  const vn = b.inVx * nx + b.inVy * ny;
  if (vn >= 0) return;
  const push = -vn * restitution * DT;
  for (const p of b.pts) {
    p.px -= nx * push;
    p.py -= ny * push;
  }
}

// When the floor is first touched only the skin's underside has stopped; the rest of the body
// is still falling. The whole ball leaves upward at the restitution share of its landing speed
// and keeps its sideways speed, like a rubber ball.
function bounceOffFloor(b) {
  const dvx = b.inVx - b.vx;
  const dvy = -FLOOR_RESTITUTION * b.inVy - b.vy;
  for (const p of b.pts) {
    p.px -= dvx * DT;
    p.py -= dvy * DT;
  }
}

function emitContacts(world, emit, before) {
  const { board } = world;
  for (const b of world.balls) {
    if (b.held) {
      b.onFloor = false;
      b.onLid = false;
      continue;
    }
    const speed = Math.hypot(b.vx, b.vy);
    for (const ob of b.touching) {
      if (before.get(b)?.has(ob)) continue;
      if (ob.kind === 'peg' || ob.kind === 'wall' || ob.solid) {
        const d = Math.hypot(b.cx - ob.x, b.cy - ob.y) || 1e-6;
        rebound(b, (b.cx - ob.x) / d, (b.cy - ob.y) / d, PEG_RESTITUTION);
        scatter(world, b);
      }
      if (speed > 60) {
        emit({ type: 'hit', kind: ob.kind, ball: b, target: ob, speed, nx: (b.cx - ob.x) / b.R, ny: (b.cy - ob.y) / b.R });
      }
    }
    const floor = floorUnder(world, b);
    const onFloor = floor === board.lidY ? b.bottom >= floor - POINT_R - 0.5 : b.pts.some((p) => p.y >= floorAt(board, p.x) - POINT_R - 0.5);
    b.onLid = onFloor && floor === board.lidY;
    if (onFloor && !b.onFloor && b.inVy > FLOOR_MIN_SPEED) {
      bounceOffFloor(b);
      scatter(world, b);
      // The jelly squashes and springs back over the next moments; slot damping would eat that.
      b.bounceAt = world.time;
    }
    if (onFloor && !b.onFloor && speed > 60) emit({ type: 'hit', kind: b.onLid ? 'lid' : 'floor', ball: b, speed, nx: 0, ny: -1 });
    b.onFloor = onFloor;
  }
}

export function stepWorld(world, emit = () => {}) {
  const before = new Map(world.balls.map((b) => [b, b.touching]));
  const pairsBefore = world.touching;
  world.touching = new Set();
  for (const b of world.balls) {
    b.touching = new Set();
    if (b.held) {
      translate(b, b.held.x - b.cx, b.held.y - b.cy);
      for (const p of b.pts) {
        p.px = p.x;
        p.py = p.y;
      }
      continue;
    }
    // Damping applies to the wobble only (each point's motion relative to the whole ball).
    // Damping whole-ball motion acts like thick air: it ate sideways bounces and made the
    // landing slot follow the starting x.
    let mx = 0;
    let my = 0;
    for (const p of b.pts) {
      mx += p.x - p.px;
      my += p.y - p.py;
    }
    const inSlot = b.zone !== null && world.time - b.bounceAt > 0.35;
    const tilt = drift(world, b) * DT * DT;
    const drag = inSlot ? SLOT_DRAG : AIR_DRAG;
    const damping = inSlot ? b.phys.damping * SLOT_WOBBLE_DAMPING : b.phys.damping;
    mx = (mx / POINTS) * drag;
    my = (my / POINTS) * drag;
    for (const p of b.pts) {
      const vx = mx + (p.x - p.px - mx) * damping;
      const vy = my + (p.y - p.py - my) * damping;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + tilt;
      p.y += vy + world.gravity * DT * DT;
    }
  }
  pullOnVines(world);
  for (let k = 0; k < ITER; k++) {
    for (const b of world.balls) constrain(b, b.phys);
    for (const b of world.balls) centroid(b);
    collideBalls(world);
    holdOnVines(world);
    // Static obstacles get the last word: a neighbour shoving skin into a peg must not stick.
    for (const b of world.balls) collideStatic(world, b);
  }
  world.time += DT;
  for (const b of world.balls) {
    b.inVx = b.vx;
    b.inVy = b.vy + world.gravity * DT;
    centroid(b);
    b.vx = (b.cx - (b.prevCx ?? b.cx)) / DT;
    b.vy = (b.cy - (b.prevCy ?? b.cy)) / DT;
    b.prevCx = b.cx;
    b.prevCy = b.cy;
    let min = Infinity;
    let max = 0;
    let bottom = -Infinity;
    for (const p of b.pts) {
      const d = Math.hypot(p.x - b.cx, p.y - b.cy);
      min = Math.min(min, d);
      max = Math.max(max, d);
      bottom = Math.max(bottom, p.y);
    }
    b.squeeze = 1 - min / max;
    b.bottom = bottom;
  }
  emitContacts(world, emit, before);
  for (const key of world.touching) {
    if (pairsBefore.has(key)) continue;
    const [a, b] = key.split(':').map((id) => world.balls.find((x) => x.id === Number(id)));
    const speed = Math.hypot(a.vx - b.vx, a.vy - b.vy);
    if (speed > 60) emit({ type: 'hit', kind: 'ball', ball: a, target: b, speed, nx: 0, ny: 0 });
  }
  assignZones(world);
  slotBounces(world, emit);
  for (const b of world.balls) updateBall(world, b, emit);
  swingVines(world, emit);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
