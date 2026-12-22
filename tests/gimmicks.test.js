import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL } from '../src/domain/settings.js';
import { DEVICES, FLOAT, randomField, stepGimmicks } from '../src/domain/gimmicks.js';
import { DT, GEOMETRY, boardWidth, createBoard, createWorld, dropBall, equalWidths, fling, mulberry32, physicsFrom, randomBumpers, stepWorld } from '../src/domain/physics.js';
import { createRound, stepRound } from '../src/domain/round.js';

const physics = physicsFrom(BALL);
const g = GEOMETRY;
const N = 6;
// The features of each map beside the mushroom, as in ui/plinko/themes.
const MAPS = { meadow: [], beach: ['nest'], snow: ['drift'], night: ['moon'], canyon: ['vines'], kitchen: ['wok', 'bell'], park: ['cannon', 'wheel'], factory: ['belts', 'lever'] };

const boardWith = (field) => createBoard(equalWidths(N), BALL.size, [], null, g.pegRows, field);
const device = (kind, x = 604, y = 700) => ({ kind, x, y, r: DEVICES[kind].r, solid: DEVICES[kind].solid });

// A round with one thing on an otherwise empty board, the balls set down where a test wants them:
// `at` lists [x, y] for each player, the first straight over the thing.
function stage(field, at, seed = 1, wins) {
  const board = boardWith({ cleared: () => true, ...field });
  const round = createRound(board, at.map(([x]) => ({ physics, x })), mulberry32(seed), wins);
  const { world } = round;
  world.balls.length = 0;
  at.forEach(([x, y], player) => (dropBall(world, x, 0, physics, y).player = player));
  const events = [];
  const run = (seconds, until) => {
    for (let i = 0; i < seconds / DT && !round.done; i++) {
      stepRound(round, (e) => e.type !== 'hit' && events.push({ ...e, time: world.time }));
      if (until?.()) return true;
    }
    return false;
  };
  return { round, world, events, run, of: (type) => events.filter((e) => e.type === type), ball: (player) => world.balls.find((b) => b.player === player) };
}
const over = [604, 560];

test('every map lays out its things clear of pegs and of each other, anew each round', () => {
  for (const [map, features] of Object.entries(MAPS)) {
    for (const rows of [8, 16]) {
      for (let seed = 1; seed <= 25; seed++) {
        const width = boardWidth(seed % 2 ? 7 : 3);
        const field = randomField(['swap', ...features], mulberry32(seed), width, rows);
        const board = createBoard(equalWidths(seed % 2 ? 7 : 3), BALL.size, randomBumpers(mulberry32(seed), width, rows), null, rows, field);
        const kinds = new Set(field.devices.map((d) => d.kind));
        for (const f of ['swap', ...features]) if (DEVICES[f]) assert.ok(kinds.has(f), `${map} seed ${seed} rows ${rows} has a ${f}`);
        for (const d of field.devices) {
          assert.ok(d.x > 60 && d.x < width - 60 && d.y > g.pegTop, `${d.kind} on the board`);
          for (const p of board.pegs) if (p.kind !== 'wall') assert.ok(Math.hypot(p.x - d.x, p.y - d.y) > d.r + p.r, `${d.kind} clear of pegs`);
          for (const o of field.devices) if (o !== d) assert.ok(Math.hypot(o.x - d.x, o.y - d.y) > 170, 'apart');
        }
      }
    }
  }
  const lay = (seed) => JSON.stringify(randomField(['swap', 'nest'], mulberry32(seed)));
  assert.equal(lay(3), lay(3));
  assert.notEqual(lay(3), lay(4));
  assert.throws(() => randomField(['volcano'], mulberry32(1)), /volcano/);
});

test('touching the nest sends the gull after someone else, who is dropped up top', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = stage({ devices: [device('nest')] }, [over, [200, 900], [1000, 900]], seed);
    assert.ok(s.run(4, () => s.of('letgo').length > 0), 'carried off and let go');
    const [touch] = s.of('touch');
    const [grab] = s.of('grab');
    assert.equal(touch.ball.player, 0);
    assert.notEqual(grab.ball.player, 0, 'not the one who touched it');
    assert.ok(grab.time - touch.time > 1, 'after a warning');
    const { cx, cy } = s.of('letgo')[0].ball;
    assert.ok(cx > 50 && cx < g.width - 50 && cy > g.dropY && cy < g.pegTop + 3 * g.rowGap, `let go up top: ${cx.toFixed(0)}, ${cy.toFixed(0)}`);
    s.run(0.3);
    assert.ok(!s.world.balls.some((b) => b.held), 'falling again');
  }
});

test('a thing on the board knocks a falling ball about like a peg, and lets one flying up through', () => {
  const speeds = (ob) => {
    const board = boardWith({ cleared: () => true });
    board.obstacles.push({ x: 604, y: 700, r: 20, ...ob });
    const world = createWorld(board, mulberry32(1), physics);
    const ball = dropBall(world, 600, 0, physics, 560);
    return Array.from({ length: 0.5 / DT }, () => (stepWorld(world), ball.vy));
  };
  assert.deepEqual(speeds(device('nest')), speeds({ kind: 'peg' }));
  const t = stage({ devices: [device('nest')] }, [[604, 850], [200, 900]]);
  fling(t.world, t.ball(0), 0, -1300, 0.6);
  t.run(0.5);
  assert.ok(t.ball(0).cy < 600, 'flew past it');
  assert.equal(t.of('touch').length, 0);
});

test('the gull takes a ball out of its slot too, and picks everyone else about as often', () => {
  const taken = new Map();
  let seated = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = stage({ devices: [device('nest')] }, [over, [100, 1330], [300, 1330], [1000, 1330]], seed);
    s.run(3, () => s.of('grab').length > 0);
    // Out of its slot the moment it is off the floor.
    s.run(0.1);
    const { player } = s.of('grab')[0].ball;
    taken.set(player, (taken.get(player) ?? 0) + 1);
    seated += s.of('unclaim').some((e) => e.ball.player === player);
  }
  assert.deepEqual([...taken.keys()].sort(), [1, 2, 3]);
  assert.ok(Math.min(...taken.values()) >= 4, `${[...taken]}`);
  assert.ok(seated > 0, 'some were in a slot of their own');
});

test('chopsticks do the same for the kitchen bell', () => {
  const s = stage({ devices: [device('bell')] }, [over, [200, 900]]);
  s.run(4, () => s.of('letgo').length > 0);
  assert.equal(s.of('grab')[0]?.skin, 'sticks');
  assert.equal(s.of('grab')[0].ball.player, 1);
});

test('the mushroom makes two members trade places and speeds', () => {
  const s = stage({ devices: [device('swap')] }, [over, [150, 1330]]);
  s.run(3, () => s.of('swap').length > 0);
  const [e] = s.of('swap');
  assert.ok(e.time - s.of('touch')[0].time > 0.8, 'after a warning');
  const [a, b] = e.balls;
  assert.notEqual(a, b);
  assert.ok(Math.hypot(a.cx - e.from[1].x, a.cy - e.from[1].y) < 1 && Math.hypot(b.cx - e.from[0].x, b.cy - e.from[0].y) < 1);
  s.run(2 * DT);
  for (const o of [a, b]) assert.ok(Math.hypot(o.vx, o.vy) < 2500, 'the jump is no speed');
});

test('the moon switch floats everyone up, out of a slot too, then lets them fall', () => {
  const s = stage({ devices: [device('moon')] }, [over, [150, 1330], [1000, 800]]);
  s.run(3, () => s.of('float').length > 0);
  const from = s.world.balls.map((b) => b.cy);
  s.run(FLOAT.time - 0.1);
  s.world.balls.forEach((b, i) => assert.ok(b.cy < from[i] - 200, `player ${b.player} rose ${(from[i] - b.cy).toFixed(0)}`));
  s.run(0.8);
  assert.equal(s.of('float').at(-1).on, false);
  assert.ok(s.world.balls.every((b) => b.vy > 0), 'falling again');
});

test('a ball that hits the snow heap grows with the pegs and blows up on the first one it meets', () => {
  const s = stage({ devices: [device('drift')], cleared: (x, y) => Math.hypot(x - 604, y - 700) < 160 }, [over, [150, 1330]]);
  assert.ok(s.run(2, () => s.of('snow').length > 0));
  const ball = s.ball(0);
  const small = ball.snow;
  assert.ok(s.run(2, () => ball.snow > small), 'grew');
  const other = dropBall(s.world, ball.cx - 2 * ball.R - 10, 0, physics, ball.cy);
  other.player = 2;
  s.run(0.3, () => s.of('snowburst').length > 0);
  assert.equal(s.of('snowburst')[0]?.targets[0], other);
  assert.equal(ball.snow, 0);
  s.run(2 * DT);
  assert.ok(other.vx < -300 && other.vy < -500, `thrown: ${other.vx.toFixed(0)}, ${other.vy.toFixed(0)}`);
});

test('a ball landing in the wok is tossed up, with whoever is beside it', () => {
  const s = stage({ devices: [device('wok')] }, [over, [150, 1330]]);
  assert.ok(s.run(2, () => s.of('toss').length > 0));
  assert.equal(s.of('toss')[0].balls[0].player, 0);
  s.run(2 * DT);
  assert.ok(s.ball(0).vy < -1000);
  assert.ok(s.ball(1).vy > -900, 'not one far off');
});

test('the cannon swallows a ball, waits, and shoots it upward some way or other', () => {
  const ways = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const s = stage({ devices: [device('cannon')] }, [over, [150, 1330]], seed);
    assert.ok(s.run(3, () => s.of('fire').length > 0));
    assert.ok(s.of('fire')[0].time - s.of('load')[0].time > 0.7);
    s.run(2 * DT);
    const b = s.ball(0);
    assert.ok(b.vy < -500 && Math.hypot(b.vx, b.vy) > 1200, `${b.vx.toFixed(0)}, ${b.vy.toFixed(0)}`);
    ways.add(Math.sign(b.vx));
  }
  assert.equal(ways.size, 2, 'to either side');
});

test('the wheel stands still until someone gets in, carries them round, and lets them off', () => {
  const s = stage({ wheel: { x: 604, y: 760 } }, [[604, 480], [100, 1330]]);
  s.run(0.05);
  assert.equal(s.world.wheel.angle, 0);
  assert.ok(s.run(2, () => s.of('aboard').length > 0));
  assert.ok(s.run(3, () => s.of('alight').length > 0));
  assert.ok(Math.abs(s.world.wheel.angle) > 0.5, 'it turned');
  assert.ok(!s.ball(0).held);
});

test('a belt carries what lands on it, and the lever turns the belts round', () => {
  const belt = { x0: 400, x1: 800, y: 900, dir: 1 };
  const s = stage({ belts: [belt], devices: [device('lever', 1000, 700)] }, [[500, 800], [150, 1330]]);
  s.run(0.7);
  assert.ok(s.ball(0).vx > 100, `carried right at ${s.ball(0).vx.toFixed(0)}`);
  const t = stage({ belts: [belt], devices: [device('lever', 1000, 700)] }, [[1000, 560], [700, 800]]);
  assert.ok(t.run(2, () => t.of('reverse').length > 0));
  assert.ok(t.world.beltSpeed < 0);
});

test('nothing goes off in the endgame', () => {
  const { world } = stage({ devices: [device('nest')] }, [over, [200, 900]]);
  const events = [];
  const touch = (endgame) => {
    world.endgame = endgame;
    world.balls[0].touching = new Set([world.devices[0].device]);
    stepGimmicks(world, (e) => events.push(e.type));
  };
  touch(true);
  assert.deepEqual(events, []);
  touch(false);
  assert.deepEqual(events, ['touch']);
});

test('a ball all alone still sets things off without trouble', () => {
  for (const kind of ['nest', 'swap', 'moon', 'drift']) {
    const s = stage({ devices: [device(kind)] }, [over]);
    s.run(4);
    assert.ok(Number.isFinite(s.world.balls[0].cx), kind);
  }
});

// What happens before anyone is in a slot is the same whichever slots win: nothing looks at them.
test('which slots win changes nothing about who is carried off, swapped or thrown', () => {
  const play = (features, wins) => {
    const rng = mulberry32(5);
    const board = createBoard(equalWidths(N), BALL.size, [], null, g.pegRows, randomField(features, rng, boardWidth(N)));
    const round = createRound(board, Array.from({ length: N }, () => ({ physics })), rng, wins);
    const seen = [];
    while (round.world.time < 8 && !seen.includes('claim')) {
      stepRound(round, (e) => {
        if (e.type === 'claim') seen.push('claim');
        else if (['touch', 'grab', 'swap', 'fire', 'aboard'].includes(e.type)) seen.push(`${e.type} ${(e.balls ?? [e.ball]).map((b) => b.player)} ${round.world.time.toFixed(3)}`);
      });
    }
    return seen;
  };
  for (const features of [['swap', 'nest'], ['swap', 'cannon', 'wheel']]) {
    const one = play(features, [0]);
    assert.ok(one.length > 1, 'something went off');
    assert.deepEqual(one, play(features, [N - 1]));
  }
});

test('a ball fits between the end of a belt and whatever stands beside it', () => {
  for (const players of [2, 3, 6, 8]) {
    const width = boardWidth(players + 1);
    for (let seed = 1; seed <= 300; seed++) {
      const rng = mulberry32(seed);
      const board = createBoard(equalWidths(players + 1), BALL.size, randomBumpers(rng, width), null, g.pegRows, randomField(['swap', 'belts', 'lever'], rng, width));
      const beside = [...board.devices.filter((d) => d.solid), ...board.pegs];
      for (const belt of board.belts) {
        for (const o of beside) {
          if (o.x >= belt.x0 && o.x <= belt.x1) continue;
          const gap = Math.hypot(o.x - (o.x < belt.x0 ? belt.x0 : belt.x1), o.y - belt.y) - o.r;
          assert.ok(gap > 2 * BALL.size, `${players} players, seed ${seed}: ${gap.toFixed(0)} left beside a ${o.kind}`);
        }
      }
    }
  }
});
