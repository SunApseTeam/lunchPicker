import { DT, GEOMETRY, blast, fling, hold, letGo, pegColumns, push, randomVineField, swapPlaces } from './physics.js';

// What each map does that the others do not. Somebody sets a thing off by touching it, and mostly
// somebody else pays for it: a member picked at random, whoever holds which slot. Nothing here ever
// looks at which slots win, so no one is steered toward or away from one.
//
// A map lists its features (see FEATURES); randomField lays them out on a round's board, and
// stepGimmicks runs them. All of them stop in the endgame, and each has only so many goes in it, so
// a round always ends.
//
// On a touch:
//   swap    요술 버섯, on every map: after a moment two members trade places
//   nest    바닷가: the gull whose nest it is snatches someone else and drops them anywhere up top
//   drift   눈밭: whoever hits the snow heap rolls on as a growing snowball, which blows up on the
//           first one it meets
//   moon    밤하늘: gravity goes off for a while and everyone floats up
//   wok     주방: a ball landing in it is tossed, with everyone near
//   bell    주방: giant chopsticks pick someone else up and drop them anywhere up top
//   cannon  놀이공원: a ball that rolls into it is shot out, nobody knows which way
//   wheel   놀이공원: the big wheel stands still until someone gets in a cabin, and lets them off
//           when it likes
//   belts   공장: conveyor belts in place of some pegs, always running
//   lever   공장: the belts turn round and run fast for a while

// count: how many on a full-width board (a narrow one gets fewer). uses: goes in each. rest: seconds
// before it can go off again. r: its size. solid: a ball bounces off it instead of falling through.
// low: kept out of the top rows, for it throws balls up.
export const DEVICES = {
  swap: { count: 1, uses: 2, rest: 4, r: 20, solid: true },
  nest: { count: 2, uses: 2, rest: 3, r: 20, solid: true },
  drift: { count: 3, uses: 1, rest: 0, r: 20, solid: true },
  moon: { count: 1, uses: 1, rest: 0, r: 20, solid: true },
  bell: { count: 2, uses: 2, rest: 3, r: 20, solid: true },
  lever: { count: 2, uses: 2, rest: 4, r: 20, solid: true },
  wok: { count: 2, uses: 4, rest: 1, r: 62, solid: false, low: true },
  cannon: { count: 2, uses: 3, rest: 1, r: 34, solid: false, low: true },
};
const FEATURES = [...Object.keys(DEVICES), 'vines', 'belts', 'wheel'];
// Two devices never stand closer than this, nor does one stand this close to the wheel's rim.
const APART = 180;

// How long the warning lasts before each thing happens.
export const SWAP_WARN = 0.9;
export const FLOAT = { warn: 0.6, time: 1.9, speed: 280, side: 170 };
export const REVERSE = { warn: 0.7, boost: 3 };
export const BELT = { speed: 300, fast: 620 };
// The gull and the chopsticks: they get ready (warn), come for their target (reach) and carry it off
// (carry) to anywhere across the board above the third row, where they let it fall.
export const CARRY = { gull: { warn: 0.7, reach: 0.5, carry: 1.3 }, sticks: { warn: 0.6, reach: 0.45, carry: 1.3 } };
const CARRY_LIFT = 110;
const DROP_SIDE = 150;
// A snowball starts this big (1 is full), grows this much with every peg it hits, and reaches SHELL
// farther than its ball at full size.
const SNOW = { start: 0.45, grow: 0.09, power: [0.8, 1.25] };
export const SNOW_SHELL = 22;
const WOK = { half: 78, reach: 150, up: [1250, 1600], side: 620, free: 0.6 };
const CANNON = { fuse: 0.75, speed: [1400, 1700], aim: 1.05, free: 0.8 };
// The wheel: cabins on a rim this far out, turning this fast (radians a second) with someone aboard.
export const WHEEL = { radius: 125, cabins: 6, turn: 2.1 };
const WHEEL_CATCH = 48;
const WHEEL_RIDE = [0.8, 2.6];
const WHEEL_REST = 2.5;
const WHEEL_LEAP = { onward: 1.5, up: 280 };

const within = (rng, [lo, hi]) => lo + rng() * (hi - lo);
const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const TAU = Math.PI * 2;

// This round's layout of a map's features, as createBoard takes it. Everything stands where a peg
// or bumper would, which makes room for it.
export function randomField(features, rng, width = GEOMETRY.width, rows = GEOMETRY.pegRows) {
  for (const f of features) if (!FEATURES.includes(f)) throw new Error(`unknown map feature: ${f}`);
  const g = GEOMETRY;
  const rowY = (row) => g.pegTop + row * g.rowGap;
  const field = features.includes('vines') ? randomVineField(rng, width, rows) : { branches: [], vines: [] };
  // Stretches of the board where no peg may stand: (x, y) => whether it is in one.
  const taken = [];
  field.wheel = null;
  if (features.includes('wheel')) {
    const edge = WHEEL.radius + 65;
    const row = 2 + Math.floor(rng() * Math.max(1, rows - 5));
    const wheel = { x: edge + rng() * (width - 2 * edge), y: rowY(row) };
    field.wheel = wheel;
    taken.push((x, y) => Math.hypot(x - wheel.x, y - wheel.y) < WHEEL.radius + 85);
  }
  field.belts = features.includes('belts') ? randomBelts(rng, width, rows, rowY) : [];
  for (const b of field.belts) {
    // Room for a ball to ride along on top and to fall off the ends, past what stands in the row
    // above too: a ball wedged between a belt's end and a mushroom stays there for good.
    taken.push((x, y) => y > b.y - 150 && y < b.y + 50 && x > b.x0 - (y > b.y ? 145 : 110) && x < b.x1 + (y > b.y ? 145 : 110));
  }
  const devices = [];
  field.devices = devices;
  const places = [];
  for (let row = 1; row < rows - 1; row++) for (const x of pegColumns(width, row)) places.push({ x, y: rowY(row), row });
  // The big ones first: they are the hardest to place.
  const kinds = features.filter((f) => DEVICES[f]).sort((a, b) => DEVICES[b].r - DEVICES[a].r);
  for (const kind of kinds) {
    const { count, r, solid, low } = DEVICES[kind];
    const many = width < 800 ? Math.max(1, count - 1) : count;
    for (let i = 0; i < many; i++) {
      const open = places.filter((p) => (!low || p.row >= 3) && !taken.some((t) => t(p.x, p.y)) && devices.every((d) => Math.hypot(d.x - p.x, d.y - p.y) > APART));
      if (open.length === 0) break;
      const { x, y } = pick(rng, open);
      devices.push({ kind, x, y, r, solid });
    }
  }
  for (const d of devices) taken.push((x, y) => Math.hypot(x - d.x, y - d.y) < Math.max(40, d.r + 45));
  field.cleared = (x, y) => taken.some((t) => t(x, y));
  return field;
}

// Belts just above every third peg row, so a ball fits between a belt and the pegs under it, with room for a ball to fall past at the walls, where the odd rows
// have a bump, and between them.
function randomBelts(rng, width, rows, rowY) {
  const belts = [];
  for (let row = 2; row < rows - 1; row += 3) {
    const edge = row % 2 === 1 ? 190 : 150;
    let x = edge + rng() * 60;
    while (x + 170 <= width - edge) {
      const x1 = Math.min(width - edge, x + 190 + rng() * 100);
      belts.push({ x0: x, x1, y: rowY(row) - 25, dir: rng() < 0.5 ? -1 : 1 });
      x = x1 + 170 + rng() * 60;
    }
  }
  return belts;
}

// What the gimmicks keep while a round runs, on its world, where the drawing finds it too:
// - devices: { device, left, readyAt, at, ball }: goes left, when it can go off again, when it last
//   did, and the ball in the cannon;
// - actions: what is about to happen or happening, each with a `kind` (carry, swap, float, reverse);
// - wheel: { angle, speed, cabins: [{ ball, until }] }.
export function startGimmicks(world) {
  const { board } = world;
  world.devices = board.devices.map((device) => ({ device, left: DEVICES[device.kind].uses, readyAt: 0, at: -9, ball: null }));
  world.actions = [];
  world.beltSpeed = board.belts.length > 0 ? BELT.speed : 0;
  world.beltFastUntil = 0;
  world.wheel = board.wheel ? { angle: 0, speed: 0, dir: 1, cabins: Array.from({ length: WHEEL.cabins }, () => ({ ball: null, until: 0 })) } : null;
}

// Whether something is still under way that the result has to wait for.
export const gimmicksBusy = (world) => world.actions.length > 0 || world.balls.some((b) => b.held);

export function stepGimmicks(world, emit) {
  for (const spot of world.devices) runDevice(world, spot, emit);
  for (const act of [...world.actions]) ACTIONS[act.kind](world, act, emit);
  world.actions = world.actions.filter((a) => !a.over);
  if (world.wheel) turnWheel(world, emit);
  rollSnow(world, emit);
  if (world.board.belts.length > 0) world.beltSpeed = Math.sign(world.beltSpeed) * (world.time < world.beltFastUntil ? BELT.fast : BELT.speed);
}

function runDevice(world, spot, emit) {
  const { device } = spot;
  const { time, rng } = world;
  if (device.kind === 'cannon' && spot.ball) return fireCannon(world, spot, emit);
  if (world.endgame || spot.left === 0 || time < spot.readyAt) return;
  const ball = world.balls.find((b) => !b.held && b.zone === null && touching(device, b));
  if (!ball || !TOUCHED[device.kind](world, spot, ball, emit)) return;
  spot.left -= 1;
  spot.readyAt = time + DEVICES[device.kind].rest;
  spot.at = time;
  emit({ type: 'touch', device, ball });
}

function touching(device, b) {
  if (device.solid) return b.touching.has(device);
  // Into the wok from above; into the cannon from anywhere.
  if (device.kind === 'wok') return b.vy > 0 && Math.abs(b.cx - device.x) < WOK.half && Math.abs(b.bottom - device.y) < 26;
  return Math.hypot(b.cx - device.x, b.cy - device.y) < b.R + 12;
}

// Someone other than `ball` to pay for it, or `ball` itself when it is alone. Not one already in
// the middle of something.
function victim(world, ball) {
  const busy = new Set(world.actions.flatMap((a) => a.players ?? []));
  const open = world.balls.filter((b) => !b.held && !busy.has(b.player));
  const others = open.filter((b) => b !== ball);
  return others.length > 0 ? pick(world.rng, others) : (open.includes(ball) && world.balls.length === 1 ? ball : null);
}

// What a touch does, by kind. False when there is nobody it could happen to: it keeps its go.
const TOUCHED = {
  nest: (world, { device }, ball) => startCarry(world, 'gull', device, victim(world, ball)),
  bell: (world, { device }, ball) => startCarry(world, 'sticks', device, victim(world, ball)),
  swap(world, { device }, ball) {
    const a = victim(world, null);
    const b = a && victim(world, a);
    if (!b || a === b) return false;
    world.actions.push({ kind: 'swap', from: world.time, at: world.time + SWAP_WARN, players: [a.player, b.player], device, by: ball.player });
    return true;
  },
  moon(world, { device }) {
    if (world.actions.some((a) => a.kind === 'float')) return false;
    const { time } = world;
    world.actions.push({ kind: 'float', from: time, at: time + FLOAT.warn, until: time + FLOAT.warn + FLOAT.time, device, sway: null });
    return true;
  },
  lever(world, { device }) {
    if (world.actions.some((a) => a.kind === 'reverse')) return false;
    world.actions.push({ kind: 'reverse', from: world.time, at: world.time + REVERSE.warn, device });
    return true;
  },
  drift(world, spot, ball, emit) {
    ball.snow = SNOW.start;
    ball.snowPegs = new Set();
    emit({ type: 'snow', ball });
    return true;
  },
  wok(world, { device }, ball, emit) {
    const { rng } = world;
    const balls = world.balls.filter((b) => b === ball || (!b.held && Math.hypot(b.cx - device.x, b.cy - device.y) < WOK.reach));
    for (const b of balls) fling(world, b, (rng() * 2 - 1) * WOK.side, -within(rng, WOK.up), WOK.free);
    emit({ type: 'toss', device, balls });
    return true;
  },
  cannon(world, spot, ball, emit) {
    spot.ball = ball;
    spot.aim = (world.rng() * 2 - 1) * CANNON.aim;
    spot.fireAt = world.time + CANNON.fuse;
    spot.start = { x: ball.cx, y: ball.cy };
    hold(world, ball, ball.cx, ball.cy);
    emit({ type: 'load', device: spot.device, ball });
    return true;
  },
};

function fireCannon(world, spot, emit) {
  const { device, ball, start, aim } = spot;
  const { time, rng } = world;
  if (time < spot.fireAt) {
    const k = Math.min(1, (time - spot.at) / 0.18);
    ball.held.x = start.x + (device.x - start.x) * k;
    ball.held.y = start.y + (device.y - start.y) * k;
    return;
  }
  const speed = within(rng, CANNON.speed);
  letGo(world, ball, Math.sin(aim) * speed, -Math.cos(aim) * speed);
  ball.flyingUntil = time + CANNON.free;
  spot.ball = null;
  spot.readyAt = time + DEVICES.cannon.rest;
  emit({ type: 'fire', device, ball, aim });
}

const ballOfPlayer = (world, player) => world.balls.find((b) => b.player === player);

function startCarry(world, skin, device, target) {
  if (!target) return false;
  const { board, rng, time } = world;
  const t = CARRY[skin];
  const edge = target.R + 30;
  world.actions.push({
    kind: 'carry',
    skin,
    device,
    players: [target.player],
    from: time,
    reachAt: time + t.warn,
    grabAt: time + t.warn + t.reach,
    dropAt: time + t.warn + t.reach + t.carry,
    to: { x: edge + rng() * (board.width - 2 * edge), y: board.dropY + 90 + rng() * (board.pegTop + 2 * board.rowGap - board.dropY - 90) },
    grabbed: null,
  });
  return true;
}

// Where the gull's feet or the chopsticks' tips are: the middle of the ball it carries or is after.
export function carrierAt(world, act) {
  const { time } = world;
  const target = ballOfPlayer(world, act.players[0]);
  const at = act.grabbed ?? { x: target.cx, y: target.cy };
  // The gull flaps up off its nest; the chopsticks come down from over the board, above their target.
  const home = act.skin === 'gull' ? { x: act.device.x, y: act.device.y - 90 * Math.min(1, (time - act.from) / (act.reachAt - act.from)) - 30 } : { x: at.x, y: -160 };
  if (time < act.reachAt) return home;
  if (!act.grabbed) {
    const k = Math.min(1, (time - act.reachAt) / (act.grabAt - act.reachAt)) ** 2;
    return { x: home.x + (at.x - home.x) * k, y: home.y + (at.y - home.y) * k };
  }
  const k = Math.min(1, (time - act.grabAt) / (act.dropAt - act.grabAt));
  const e = k * k * (3 - 2 * k);
  return { x: at.x + (act.to.x - at.x) * e, y: Math.max(world.board.dropY, at.y + (act.to.y - at.y) * e - CARRY_LIFT * Math.sin(Math.PI * e)) };
}

const ACTIONS = {
  carry(world, act, emit) {
    const { time, rng } = world;
    const ball = ballOfPlayer(world, act.players[0]);
    if (!act.grabbed) {
      if (time < act.grabAt) return;
      // Gone into a cannon or a cabin in the meantime: it gets away.
      if (ball.held) {
        act.over = true;
        return;
      }
      act.grabbed = { x: ball.cx, y: ball.cy };
      hold(world, ball, ball.cx, ball.cy);
      emit({ type: 'grab', skin: act.skin, ball });
    }
    if (time < act.dropAt) {
      Object.assign(ball.held, carrierAt(world, act));
      return;
    }
    letGo(world, ball, (rng() * 2 - 1) * DROP_SIDE, 0);
    act.over = true;
    emit({ type: 'letgo', skin: act.skin, ball });
  },
  swap(world, act, emit) {
    if (world.time < act.at) return;
    act.over = true;
    const balls = act.players.map((p) => ballOfPlayer(world, p));
    if (balls.some((b) => b.held)) return;
    const from = balls.map((b) => ({ x: b.cx, y: b.cy }));
    swapPlaces(world, ...balls);
    emit({ type: 'swap', balls, from });
  },
  // Everyone drifts up, each with a sideways drift of their own, slowing under the drop line.
  float(world, act, emit) {
    const { time, rng, board } = world;
    if (time < act.at) return;
    if (time >= act.until) {
      world.gravity = board.gravity;
      act.over = true;
      emit({ type: 'float', on: false });
      return;
    }
    if (!act.sway) {
      act.sway = new Map();
      world.gravity = 0;
      emit({ type: 'float', on: true });
    }
    for (const b of world.balls) {
      if (b.held) continue;
      if (!act.sway.has(b.player)) act.sway.set(b.player, (rng() * 2 - 1) * FLOAT.side);
      // Afloat: out of its slot, and up through the pegs.
      b.bounceAt = time;
      b.flyingUntil = act.until;
      const up = b.cy > board.dropY + 120 ? -FLOAT.speed : 0;
      push(b, (act.sway.get(b.player) - b.vx) * 3, (up - b.vy) * 3);
    }
  },
  reverse(world, act, emit) {
    if (world.time < act.at) return;
    act.over = true;
    world.beltSpeed = -world.beltSpeed;
    world.beltFastUntil = world.time + REVERSE.boost;
    emit({ type: 'reverse' });
  },
};

// Where cabin i is.
export function cabinAt(world, i) {
  const { wheel } = world.board;
  const a = world.wheel.angle + (i / WHEEL.cabins) * TAU;
  return { x: wheel.x + Math.sin(a) * WHEEL.radius, y: wheel.y - Math.cos(a) * WHEEL.radius };
}

function turnWheel(world, emit) {
  const { wheel, time, rng, board } = world;
  const riding = wheel.cabins.some((c) => c.ball);
  wheel.speed += ((riding ? wheel.dir * WHEEL.turn : 0) - wheel.speed) * Math.min(1, 4 * DT);
  wheel.angle += wheel.speed * DT;
  wheel.cabins.forEach((cabin, i) => {
    const at = cabinAt(world, i);
    const rider = cabin.ball;
    if (rider) {
      Object.assign(rider.held, at);
      if (time < cabin.until) return;
      cabin.ball = null;
      rider.rodeAt = time;
      const onward = wheel.speed * WHEEL_LEAP.onward;
      letGo(world, rider, -(at.y - board.wheel.y) * onward, (at.x - board.wheel.x) * onward - WHEEL_LEAP.up);
      emit({ type: 'alight', ball: rider });
      return;
    }
    if (world.endgame) return;
    const ball = world.balls.find((b) => !b.held && b.zone === null && !(time - b.rodeAt < WHEEL_REST) && Math.hypot(b.cx - at.x, b.cy - at.y) < WHEEL_CATCH);
    if (!ball) return;
    // The first one in sets it turning the way they were going.
    if (!riding) wheel.dir = Math.sign(ball.vx * (board.wheel.y - at.y) + ball.vy * (at.x - board.wheel.x)) || (rng() < 0.5 ? -1 : 1);
    cabin.ball = ball;
    cabin.until = time + within(rng, WHEEL_RIDE);
    hold(world, ball, at.x, at.y);
    emit({ type: 'aboard', ball });
  });
}

// Snowballs grow with every peg they hit and go off against the first ball they reach.
function rollSnow(world, emit) {
  for (const ball of world.balls) {
    if (!ball.snow || ball.held) continue;
    for (const ob of ball.touching) {
      if (ob.kind === 'divider' || ball.snowPegs.has(ob)) continue;
      ball.snowPegs.add(ob);
      ball.snow = Math.min(1, ball.snow + SNOW.grow);
    }
    const [lo, hi] = SNOW.power;
    const targets = blast(world, ball, ball.snow * SNOW_SHELL, lo + (hi - lo) * ball.snow);
    if (targets.length === 0) continue;
    ball.snow = 0;
    emit({ type: 'snowburst', ball, targets });
  }
}
