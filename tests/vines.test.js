import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL } from '../src/domain/settings.js';
import {
  DT,
  FIXED_BUMPERS,
  GEOMETRY,
  GEYSER,
  blast,
  boardWidth,
  branchTop,
  createBoard,
  createWorld,
  dropBall,
  equalWidths,
  gush,
  mulberry32,
  physicsFrom,
  randomVineField,
  stepWorld,
  vineAngle,
} from '../src/domain/physics.js';
import { createRound, stepRound } from '../src/domain/round.js';

const physics = physicsFrom(BALL);
const g = GEOMETRY;
const fieldFor = (seed, rows = g.pegRows) => randomVineField(mulberry32(seed), boardWidth(6), rows);
const vineBoard = (field) => createBoard(equalWidths(6), BALL.size, FIXED_BUMPERS, null, field.rows ?? g.pegRows, field);

test('a vine hangs near each peg place below the top row, on a branch, and there are no pegs or bumpers', () => {
  for (const rows of [8, 12]) {
    for (let seed = 1; seed <= 20; seed++) {
      const field = randomVineField(mulberry32(seed), boardWidth(6), rows);
      const plain = createBoard(equalWidths(6), BALL.size, FIXED_BUMPERS, null, rows);
      const board = createBoard(equalWidths(6), BALL.size, FIXED_BUMPERS, null, rows, field);
      assert.deepEqual(board.pegs, plain.pegs.filter((p) => p.kind === 'wall'), 'only the wall bumps stay');
      const places = plain.pegs.filter((p) => p.kind !== 'wall' && p.y > g.pegTop);
      assert.equal(board.vines.length, places.length);
      for (const p of places) {
        assert.ok(board.vines.some((v) => Math.abs(v.x - p.x) <= 20 && Math.abs(v.y + v.length - p.y) <= 25), `a tip near ${p.x},${p.y}`);
      }
      for (const v of board.vines) {
        assert.ok(board.branches.some((b) => v.x >= b.x0 && v.x <= b.x1 && Math.abs(branchTop(b, v.x) - v.y) < 1e-9), 'tied on a branch');
        assert.ok(v.y > g.dropY, 'tied below the drop line');
      }
    }
  }
  assert.deepEqual(createBoard(equalWidths(6)).vines, [], 'other maps have none');
});

test('every vine is its own: length, stiffness, sway and kick vary, and the field differs between rounds', () => {
  const { vines } = fieldFor(1);
  for (const key of ['length', 'spring', 'sway', 'rate', 'kick']) {
    const values = vines.map((v) => v[key]);
    assert.ok(Math.max(...values) - Math.min(...values) > 0.3 * Math.max(...values), `${key} varies: ${Math.min(...values).toFixed(2)}..${Math.max(...values).toFixed(2)}`);
  }
  assert.ok(vines.every((v) => v.spring > 0 && v.length > 90));
  assert.notDeepEqual(fieldFor(1).branches, fieldFor(2).branches);
  assert.deepEqual(fieldFor(1), fieldFor(1), 'the same seed, the same field');
});

test('the vines sway in the wind, each as far and as fast as its own', () => {
  const [a, b] = fieldFor(3).vines;
  const angles = Array.from({ length: 80 }, (_, i) => vineAngle(a, i * 0.2));
  assert.ok(Math.max(...angles) > a.sway * 0.8 && Math.min(...angles) < -a.sway * 0.8, 'swings both ways');
  assert.ok(angles.every((x) => Math.abs(x) <= a.sway + 1e-9), 'within its reach');
  assert.notEqual(vineAngle(a, 3).toFixed(3), vineAngle(b, 3).toFixed(3), 'neighbours out of step');
});

// A ball dropped just left of a vine's tip at a moment it hangs straight down.
function swingOn(vine, steps = 2 / DT) {
  const board = vineBoard({ branches: [], vines: [vine] });
  const world = createWorld(board, mulberry32(1), physics);
  world.time = (2 * Math.PI - vine.phase) / vine.rate;
  const ball = dropBall(world, vine.x - 20, 0, physics, vine.y + vine.length - 15);
  const events = [];
  let leapt = null;
  let sank = 0;
  for (let i = 0; i < steps && !leapt; i++) {
    stepWorld(world, (e) => {
      if (e.type === 'vine') events.push({ ...e, x: ball.cx, t: world.time });
    });
    if (ball.vine) sank = Math.max(sank, Math.hypot(ball.cx - vine.x, ball.cy - vine.y) - vine.length);
    if (events.at(-1)?.action !== 'release') continue;
    // The leap shows in the ball's speed over the next step.
    stepWorld(world);
    leapt = { vx: ball.vx, vy: ball.vy };
  }
  return { events, leapt, sank };
}

const vine = { x: 509, y: g.pegTop + 2 * g.rowGap - 200, length: 200, sway: 0.3, rate: 1, phase: 1, spring: 1500, kick: 1 };

test('a ball falling onto a vine tip swings across to the other side and leaps off', () => {
  const { events, leapt } = swingOn(vine);
  const [grab, release] = events;
  assert.equal(grab?.action, 'grab', 'caught the tip');
  assert.equal(release?.action, 'release', 'let go of it');
  assert.ok(release.x > vine.x + 30, `caught on the left, let go on the right: ${release.x.toFixed(0)}`);
  assert.ok(release.t - grab.t >= 0.2 && release.t - grab.t < 1.7, `held on a while: ${(release.t - grab.t).toFixed(2)}s`);
  assert.ok(leapt.vx > 200 && leapt.vy < 0, `leapt onward and up: ${leapt.vx.toFixed(0)}, ${leapt.vy.toFixed(0)}`);
});

test('a stretchier vine gives under the ball, and a springier one throws it harder', () => {
  const stiff = swingOn(vine);
  const soft = swingOn({ ...vine, spring: 400 });
  assert.ok(soft.sank > stiff.sank + 3, `sinks past its length: ${soft.sank.toFixed(1)} vs ${stiff.sank.toFixed(1)}`);
  const strong = swingOn({ ...vine, kick: 1.35 });
  assert.ok(Math.hypot(strong.leapt.vx, strong.leapt.vy) > Math.hypot(stiff.leapt.vx, stiff.leapt.vy), 'leaps off faster');
});

// A world with one vine and a ball that has just caught it.
function riding(on = vine) {
  const world = createWorld(vineBoard({ branches: [], vines: [on] }), mulberry32(1), physics);
  world.time = (2 * Math.PI - on.phase) / on.rate;
  const rider = dropBall(world, on.x - 20, 0, physics, on.y + on.length - 15);
  for (let i = 0; i < 0.5 / DT && !rider.vine; i++) stepWorld(world);
  assert.ok(rider.vine, 'on the vine');
  return { world, rider };
}

test('spikes going off knock a ball off the vine it is swinging on', () => {
  const { world, rider } = riding();
  const spiked = dropBall(world, rider.cx - 2 * rider.R - 4, 0, physics, rider.cy);
  assert.deepEqual(blast(world, spiked), [rider]);
  assert.equal(rider.vine, null);
  assert.equal(world.vines[0].ball, null, 'the vine is free again');
  stepWorld(world);
  assert.ok(rider.vx > 400 && rider.vy < -400, `thrown up and away: ${rider.vx.toFixed(0)}, ${rider.vy.toFixed(0)}`);
});

test('a ball running into one on a vine knocks it off and takes the vine, and is not robbed straight back', () => {
  const { world, rider } = riding();
  while (world.time - world.vines[0].since < 0.21) stepWorld(world);
  const thief = dropBall(world, rider.cx - 2 * rider.R - 6, 0, physics, rider.cy);
  const events = [];
  for (let i = 0; i < 0.3 / DT; i++) stepWorld(world, (e) => e.type === 'vine' && events.push(e));
  assert.equal(events[0]?.action, 'steal');
  assert.equal(events[0].ball, thief);
  assert.equal(events[0].from, rider);
  assert.equal(events.filter((e) => e.action === 'steal').length, 1, 'once');
  assert.ok(!rider.vine, 'the rider fell off');
});

test('a ball the vine does not reach cannot take it', () => {
  const { world, rider } = riding();
  while (world.time - world.vines[0].since < 0.21) stepWorld(world);
  dropBall(world, rider.cx, 0, physics, rider.cy + 2 * rider.R + 6);
  const events = [];
  stepWorld(world, (e) => e.type === 'vine' && events.push(e));
  assert.ok(!events.some((e) => e.action === 'steal'));
});

test('a geyser throws up the balls in its water, once each, off a vine too, and no other', () => {
  const { world, rider } = riding({ ...vine, y: vine.y + 300 });
  const { floorY } = world.board;
  const low = dropBall(world, vine.x + 60, 0, physics, floorY - 60);
  const beside = dropBall(world, vine.x + GEYSER.half + 200, 0, physics, floorY - 60);
  const above = dropBall(world, vine.x, 0, physics, floorY - GEYSER.height - 100);
  stepWorld(world);
  const thrown = gush(world, vine.x, new Set());
  assert.deepEqual(new Set(thrown), new Set([low, rider]));
  assert.ok(!rider.vine && !world.vines[0].ball, 'off the vine');
  assert.deepEqual(gush(world, vine.x, new Set(thrown)), [], 'not twice');
  stepWorld(world);
  for (const b of thrown) assert.ok(b.vy < -1200, `shot up: ${b.vy.toFixed(0)}`);
  for (const b of [beside, above]) assert.ok(b.vy > -100, 'the others stay');
});

test('the vine map has up to three geysers a round, each a second after its bubbles, and the result waits for them', () => {
  let seen = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const board = createBoard(equalWidths(4), BALL.size, [], null, g.pegRows, randomVineField(mulberry32(seed), boardWidth(4)));
    const round = createRound(board, Array.from({ length: 4 }, () => ({ physics })), mulberry32(seed));
    let bubbled = null;
    let count = 0;
    for (let i = 0; i < 90 / DT && !round.done; i++) {
      stepRound(round, (e) => {
        if (e.type === 'bubble') bubbled = { x: e.x, at: round.world.time };
        if (e.type === 'geyser') {
          assert.equal(e.x, bubbled.x, 'where it bubbled');
          assert.ok(Math.abs(round.world.time - bubbled.at - 1) < 0.02);
          bubbled = null;
          count++;
        }
        if (e.type === 'done') assert.equal(bubbled, null, 'not called over bubbling water');
      });
    }
    assert.ok(round.done && count <= 3, `${count} geysers`);
    seen += count;
  }
  assert.ok(seen > 0, 'some came up');
});

test('there are no geysers on the other maps', () => {
  const round = createRound(createBoard(equalWidths(4)), Array.from({ length: 4 }, () => ({ physics })), mulberry32(1));
  for (let i = 0; i < 12 / DT && !round.done; i++) stepRound(round, (e) => assert.ok(!['bubble', 'geyser'].includes(e.type)));
});

test('rounds on the vine map still end with distinct winners, and balls do swing', () => {
  let caught = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const board = createBoard(equalWidths(6), BALL.size, [], null, g.pegRows, fieldFor(seed * 7));
    const round = createRound(board, Array.from({ length: 6 }, () => ({ physics })), mulberry32(seed));
    for (let i = 0; i < 90 / DT && !round.done; i++) stepRound(round, (e) => (caught += e.type === 'vine' && e.action === 'grab'));
    assert.ok(round.done, `round ${seed} finished`);
    assert.equal(new Set(round.winners.map((w) => w.slot)).size, 6);
  }
  assert.ok(caught >= 60, `vines caught ${caught} times in 10 rounds`);
});

test('nobody catches a vine while every winning slot is taken, so the last ones come straight down', () => {
  let before = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const board = createBoard(equalWidths(6), BALL.size, [], null, g.pegRows, fieldFor(seed * 7));
    const round = createRound(board, Array.from({ length: 6 }, () => ({ physics })), mulberry32(seed), [seed % 6]);
    for (let i = 0; i < 90 / DT && !round.done; i++) {
      const taken = round.owners.has(seed % 6);
      stepRound(round, (e) => {
        if (e.type !== 'vine' || e.action === 'release') return;
        assert.ok(!taken, `seed ${seed}: a ${e.action} at ${round.world.time.toFixed(1)}s, with the winner in its slot`);
        before++;
      });
    }
    assert.ok(round.done, `round ${seed} finished`);
  }
  assert.ok(before > 0, 'they do swing until then');
});
