import { FLOAT, REVERSE, SNOW_SHELL, SWAP_WARN, WHEEL, cabinAt, carrierAt } from '../../domain/gimmicks.js';
import { BELT_HALF } from '../../domain/physics.js';
import { hexToRgba } from './themes/art.js';

// The maps' gimmicks (see domain/gimmicks.js): the things on the board a ball sets off, and what
// comes of it. For show only: the round decides who, when and where, and this draws it by the
// round's own clock (world.time), so it is seen just when it happens. What flies off afterwards
// (words, rings) runs on the screen's clock.
const INK = 'rgba(40, 32, 40, 0.85)';
const TAU = Math.PI * 2;
const WORD_TIME = 1.1;
const RING_TIME = 0.5;
const CABINS = ['#ff6b6b', '#ffb347', '#ffe066', '#7bd389', '#5ab8ff', '#c38bff'];
const POOF = { swap: '#b36bff', grab: '#ffffff', toss: '#ff8a3c', fire: '#ffb52e', snowburst: '#dff2ff' };

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function createGimmickFx(ctx) {
  const words = [];
  const rings = [];
  // The belts' run and the time it was last moved on, so a change of speed never makes them jump.
  let run = 0;
  let runAt = 0;

  const say = (text, x, y, color, now) => words.push({ text, x, y, color, at: now });
  const ring = (x, y, reach, color, now) => rings.push({ x, y, reach, color, at: now });

  // Puts up the words and rings for what just happened.
  function onEvent(event, now) {
    const { type, device, ball } = event;
    if (type === 'touch') {
      const word = { nest: '끼룩!!', bell: '땡!', moon: '두둥실~', lever: '삐용삐용!', swap: '뾰로롱~', drift: '데굴데굴…' }[device.kind];
      if (word) say(word, device.x, device.y - 74, { nest: '#e8483f', bell: '#d98a00', moon: '#5a62c9', lever: '#e8483f', swap: '#9a4fe0', drift: '#3f8fc0' }[device.kind], now);
      ring(device.x, device.y, 90, '#ffffff', now);
    } else if (type === 'grab') {
      say(event.skin === 'gull' ? '낚아채기!' : '집었다!', ball.cx, ball.cy + ball.R + 34, '#e8483f', now);
      ring(ball.cx, ball.cy, 120, POOF.grab, now);
    } else if (type === 'swap') {
      for (const b of event.balls) {
        say('바꿔치기!', b.cx, b.cy + b.R + 34, '#9a4fe0', now);
        ring(b.cx, b.cy, 170, POOF.swap, now);
      }
    } else if (type === 'toss') {
      say('치익—!', device.x, device.y + 70, '#e8602c', now);
      ring(device.x, device.y - 20, 160, POOF.toss, now);
    } else if (type === 'fire') {
      say('쾅!', device.x, device.y + 96, '#ff7a1a', now);
      ring(device.x, device.y, 190, POOF.fire, now);
    } else if (type === 'snowburst') {
      say('퍽!', ball.cx, ball.cy + ball.R + 34, '#3f8fc0', now);
      ring(ball.cx, ball.cy, 220, POOF.snowburst, now);
    }
  }

  const disc = (x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
  };
  function inked(fill, width = 2.5) {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // --- the things a ball sets off, each drawn about (0, 0). s: { ready, since, ball, now, spot } ---

  function swapMushroom({ ready, now }) {
    ctx.beginPath();
    ctx.roundRect(-11, 0, 22, 26, 8);
    inked('#f7ecdc');
    ctx.beginPath();
    ctx.moveTo(-31, 5);
    ctx.bezierCurveTo(-32, -38, 32, -38, 31, 5);
    ctx.quadraticCurveTo(0, 14, -31, 5);
    inked(ready ? '#a45bea' : '#a79bb5');
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (const [x, y, r] of [[-15, -8, 5.5], [3, -17, 6.5], [17, -4, 4.5]]) {
      disc(x, y, r);
      ctx.fill();
    }
    if (!ready) return;
    ctx.fillStyle = '#ffe27a';
    for (let i = 0; i < 4; i++) {
      const a = now * 1.6 + (i / 4) * TAU;
      disc(Math.cos(a) * 42, Math.sin(a) * 26 - 6, 2.5 + 1.5 * Math.sin(now * 6 + i));
      ctx.fill();
    }
  }

  function nest({ away, now }) {
    if (!away) gull(0, -26, 0.15 * Math.sin(now * 2), 1, false);
    else {
      ctx.fillStyle = '#fdfaf0';
      for (const x of [-11, 2, 14]) {
        ctx.beginPath();
        ctx.ellipse(x, -8, 7, 9.5, x * 0.02, 0, TAU);
        inked('#eaf3f0', 1.6);
      }
    }
    ctx.beginPath();
    ctx.moveTo(-36, -8);
    ctx.quadraticCurveTo(0, 4, 36, -8);
    ctx.quadraticCurveTo(32, 26, 0, 26);
    ctx.quadraticCurveTo(-32, 26, -36, -8);
    inked('#b58652');
    ctx.strokeStyle = '#7d5630';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const x = -28 + i * 7;
      ctx.beginPath();
      ctx.moveTo(x - 8, 2 + (i % 3) * 6);
      ctx.lineTo(x + 9, 6 + ((i * 2) % 3) * 6);
      ctx.stroke();
    }
  }

  // A gull seen from the front, about its middle: flap from -1 to 1. Angry ones scowl.
  function gull(x, y, flap, size, angry) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    for (const side of angry ? [-1, 1] : []) {
      ctx.beginPath();
      ctx.moveTo(side * 12, -6);
      ctx.quadraticCurveTo(side * 40, -30 - 26 * flap, side * 78, -8 - 34 * flap);
      ctx.quadraticCurveTo(side * 46, 0 - 10 * flap, side * 12, 10);
      ctx.closePath();
      inked('#c9d3db');
      ctx.beginPath();
      ctx.moveTo(side * 62, -15 - 30 * flap);
      ctx.lineTo(side * 78, -8 - 34 * flap);
      ctx.lineTo(side * 60, -4 - 20 * flap);
      ctx.closePath();
      ctx.fillStyle = '#3c434c';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, 4, 21, 24, 0, 0, TAU);
    inked('#ffffff');
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#20242a';
      disc(side * 8, -6, 3);
      ctx.fill();
      if (!angry) continue;
      ctx.strokeStyle = '#20242a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(side * 14, -16);
      ctx.lineTo(side * 3, -10);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-6, -1);
    ctx.lineTo(6, -1);
    ctx.lineTo(0, 11);
    ctx.closePath();
    inked('#ffb01f', 1.8);
    ctx.restore();
  }

  function snowHeap({ ready }) {
    ctx.beginPath();
    ctx.moveTo(-36, 24);
    ctx.quadraticCurveTo(-34, -2, -16, -8);
    ctx.quadraticCurveTo(-4, -34, 12, -12);
    ctx.quadraticCurveTo(34, -8, 36, 24);
    ctx.closePath();
    ctx.globalAlpha = ready ? 1 : 0.35;
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 140, 180, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(150, 195, 225, 0.6)';
    ctx.beginPath();
    ctx.ellipse(8, 14, 22, 7, -0.1, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function moonSwitch({ ready, now }) {
    if (ready) {
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 62);
      g.addColorStop(0, `rgba(190, 200, 255, ${0.55 + 0.2 * Math.sin(now * 3)})`);
      g.addColorStop(1, 'rgba(190, 200, 255, 0)');
      ctx.fillStyle = g;
      disc(0, 0, 62);
      ctx.fill();
    }
    disc(0, 0, 30);
    inked(ready ? '#fff3b8' : '#8f94b8');
    ctx.fillStyle = 'rgba(190, 160, 80, 0.35)';
    for (const [x, y, r] of [[-11, -8, 6], [9, 7, 8], [10, -13, 4], [-9, 13, 4.5]]) {
      disc(x, y, r);
      ctx.fill();
    }
    for (let i = 0; ready && i < 3; i++) {
      const up = (now * 0.7 + i / 3) % 1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 * (1 - up)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-9, -36 - up * 30);
      ctx.lineTo(0, -44 - up * 30);
      ctx.lineTo(9, -36 - up * 30);
      ctx.stroke();
    }
  }

  function bell({ ready, since }) {
    ctx.save();
    if (since < 0.6) ctx.rotate(0.3 * Math.exp(-5 * since) * Math.sin(45 * since));
    disc(0, -25, 6);
    inked('#c0392f');
    ctx.beginPath();
    ctx.moveTo(-31, 13);
    ctx.bezierCurveTo(-31, -32, 31, -32, 31, 13);
    ctx.closePath();
    inked(ready ? '#ffcf4a' : '#bdb49c');
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 12, 22, Math.PI * 1.12, Math.PI * 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-36, 12, 72, 10, 5);
    inked('#7d5a3a');
    ctx.restore();
  }

  function lever({ ready, since, now }) {
    const lit = since < REVERSE.warn + REVERSE.boost;
    if (lit) {
      const a = now * 9;
      ctx.fillStyle = 'rgba(255, 70, 60, 0.3)';
      for (const turn of [0, Math.PI]) {
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.arc(0, -8, 120, a + turn - 0.35, a + turn + 0.35);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.moveTo(-22, 12);
    ctx.bezierCurveTo(-24, -40, 24, -40, 22, 12);
    ctx.closePath();
    inked(lit ? '#ff5a4a' : ready ? '#e2483c' : '#9c8f8d');
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(-8, -13, 4, 9, 0.35, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-32, 10, 64, 15, 4);
    inked('#ffcf2e');
    ctx.fillStyle = '#2e2e33';
    for (let x = -26; x < 26; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 23);
      ctx.lineTo(x + 7, 12);
      ctx.lineTo(x + 13, 12);
      ctx.lineTo(x + 6, 23);
      ctx.fill();
    }
  }

  // The wok's bottom is at y = 0, where a ball lands.
  function wok({ ready, since, now, flip }) {
    if (flip) ctx.scale(-1, 1);
    for (let i = 0; i < 7; i++) {
      const x = -42 + i * 14;
      const high = 20 + 10 * Math.sin(now * 13 + i * 2.1) + (since < 0.5 ? 26 : 0);
      ctx.fillStyle = i % 2 ? '#ffb52e' : '#ff7a2a';
      ctx.beginPath();
      ctx.moveTo(x - 9, 32);
      ctx.quadraticCurveTo(x - 7, 26 - high * 0.4, x, 30 - high);
      ctx.quadraticCurveTo(x + 7, 26 - high * 0.4, x + 9, 32);
      ctx.fill();
    }
    ctx.save();
    // A quick flick up as it tosses.
    if (since < 0.4) {
      const k = Math.sin((since / 0.4) * Math.PI);
      ctx.translate(0, -34 * k);
      ctx.rotate(-0.16 * k);
    }
    ctx.beginPath();
    ctx.roundRect(74, -34, 58, 12, 6);
    inked('#8a5a34');
    ctx.beginPath();
    ctx.moveTo(-82, -30);
    ctx.quadraticCurveTo(-62, 12, 0, 12);
    ctx.quadraticCurveTo(62, 12, 82, -30);
    ctx.closePath();
    inked(ready ? '#4a4d57' : '#8e9098', 3);
    ctx.beginPath();
    ctx.ellipse(0, -30, 82, 11, 0, 0, TAU);
    inked('#6a6e7a');
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-6, -46, 62, Math.PI * 0.62, Math.PI * 0.84);
    ctx.stroke();
    ctx.restore();
  }

  // The mouth is at (0, 0), where a loaded ball sits with its face out; `front` is the part over it.
  function cannon({ ready, since, ball, spot, now }, front) {
    // Leaning idly, then swinging to its aim once loaded, and staying there a moment after the shot.
    const idle = 0.35 * Math.sin(now * 0.9);
    const aim = spot?.aim !== undefined && (ball || since < 2) ? spot.aim * (ball ? clamp01(since / 0.45) : 1) : idle;
    ctx.save();
    ctx.rotate(aim);
    if (ball && since > 0.4) ctx.translate(Math.sin(now * 70) * 2, 0);
    if (!front) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 47, 15, 0, 0, TAU);
      inked('#15171c', 4);
      ctx.restore();
      return;
    }
    // The barrel narrows to a round breech with a knob on its end.
    disc(0, 112, 9);
    inked('#5b6170');
    ctx.beginPath();
    ctx.moveTo(-44, 6);
    ctx.quadraticCurveTo(0, 30, 44, 6);
    ctx.lineTo(33, 78);
    ctx.quadraticCurveTo(30, 106, 0, 108);
    ctx.quadraticCurveTo(-30, 106, -33, 78);
    ctx.closePath();
    inked(ready || ball ? '#454b5c' : '#8d919c', 3);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-28, 34);
    ctx.lineTo(-21, 78);
    ctx.stroke();
    for (const [wide, y, dip] of [[48, 4, 26], [36, 66, 12]]) {
      for (const [color, thick] of [[INK, 15], ['#ffc93c', 10]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = thick;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-wide, y);
        ctx.quadraticCurveTo(0, y + dip, wide, y);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
    if (ball) {
      // The fuse burning down.
      const left = 1 - clamp01(since / 0.75);
      ctx.strokeStyle = '#c9a06a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(22, 92);
      ctx.lineTo(22 + 34 * left, 92 + 14 * left);
      ctx.stroke();
      ctx.fillStyle = '#ffe27a';
      disc(22 + 34 * left, 92 + 14 * left, 9 + 4 * Math.sin(now * 50));
      ctx.fill();
    }
    ctx.restore();
    // One big spoked wheel it turns on.
    const cx = -Math.sin(aim) * 62;
    const cy = Math.cos(aim) * 62;
    disc(cx, cy, 25);
    inked('#a9713f', 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + aim;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * 23, cy - Math.sin(a) * 23);
      ctx.lineTo(cx + Math.cos(a) * 23, cy + Math.sin(a) * 23);
      ctx.stroke();
    }
    disc(cx, cy, 7);
    inked('#ffc93c', 2);
  }

  const DRAW = { swap: swapMushroom, nest, drift: snowHeap, moon: moonSwitch, bell, lever, wok, cannon };

  function drawDevice(device, board, world, now, front) {
    const spot = world?.devices?.find((s) => s.device === device);
    const time = world?.time ?? 0;
    const state = {
      spot,
      now,
      ready: !spot || (spot.left > 0 && !world.endgame),
      since: spot ? time - spot.at : 9,
      ball: spot?.ball ?? null,
      // The wok's handle points away from the wall.
      flip: device.x > board.width / 2,
      away: world?.actions?.some((a) => a.kind === 'carry' && a.device === device) ?? false,
    };
    ctx.save();
    ctx.translate(device.x, device.y);
    if (!front) {
      ctx.fillStyle = 'rgba(20, 20, 35, 0.2)';
      ctx.beginPath();
      ctx.ellipse(3, device.solid ? 27 : 40, device.r * 1.6, device.r * 0.4, 0, 0, TAU);
      ctx.fill();
      // A bounce as it is touched.
      if (device.solid && state.since < 0.5) {
        const s = 1 + 0.35 * Math.exp(-7 * state.since) * Math.cos(30 * state.since);
        ctx.scale(s, 2 - s);
      }
    }
    DRAW[device.kind](state, front);
    ctx.restore();
  }

  // --- belts and the wheel ---

  function drawBelts(board, world, now) {
    const clock = world?.time ?? 0;
    const step = clock - runAt;
    runAt = clock;
    if (step > 0 && step < 0.5) run += (world.beltSpeed ?? 0) * step;
    const turning = world?.actions?.some((a) => a.kind === 'reverse') ?? false;
    for (const b of board.belts) {
      const w = b.x1 - b.x0;
      const h = BELT_HALF + 3;
      ctx.fillStyle = 'rgba(20, 20, 35, 0.2)';
      ctx.beginPath();
      ctx.roundRect(b.x0 - h + 3, b.y - h + 7, w + 2 * h, 2 * h, h);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(b.x0 - h, b.y - h, w + 2 * h, 2 * h, h);
      inked('#3d434d', 3);
      ctx.save();
      ctx.clip();
      // Arrows running the way it carries.
      const going = b.dir * Math.sign(world?.beltSpeed || 1);
      const blink = turning && Math.sin(now * 30) > 0;
      ctx.strokeStyle = blink ? '#ff5a4a' : '#ffcf2e';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      const gap = 34;
      const shift = (((b.dir * run) % gap) + gap) % gap;
      for (let x = b.x0 - gap + shift; x < b.x1 + gap; x += gap) {
        ctx.beginPath();
        ctx.moveTo(x - going * 5, b.y - 7);
        ctx.lineTo(x + going * 4, b.y);
        ctx.lineTo(x - going * 5, b.y + 7);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function cabins(board, world) {
    const state = world?.wheel ? world : { board, wheel: { angle: 0 } };
    return CABINS.slice(0, WHEEL.cabins).map((color, i) => ({ color, ...cabinAt(state, i) }));
  }

  function drawWheel(board, world) {
    const { x, y } = board.wheel;
    const seats = cabins(board, world);
    ctx.lineCap = 'round';
    for (const [color, wide] of [[INK, 13], ['#f3f0ff', 8]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      disc(x, y, WHEEL.radius);
      ctx.stroke();
      ctx.lineWidth = wide * 0.6;
      for (const s of seats) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
    disc(x, y, 18);
    inked('#ff6b8a', 3);
    disc(x, y, 7);
    inked('#ffe066', 2);
    for (const s of seats) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 36, Math.PI, TAU);
      ctx.closePath();
      inked(s.color);
    }
  }

  // The front of the cabins, over whoever sits in them.
  function drawCabinFronts(board, world) {
    for (const s of cabins(board, world)) {
      ctx.beginPath();
      ctx.moveTo(s.x - 36, s.y + 6);
      ctx.lineTo(s.x + 36, s.y + 6);
      ctx.lineTo(s.x + 28, s.y + 34);
      ctx.quadraticCurveTo(s.x, s.y + 42, s.x - 28, s.y + 34);
      ctx.closePath();
      inked(s.color);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x - 26, s.y + 16);
      ctx.lineTo(s.x + 26, s.y + 16);
      ctx.stroke();
    }
  }

  // --- what is going on, over the balls ---

  const ballOf = (world, player) => world.balls.find((b) => b.player === player);

  // Crosshairs closing on whoever is about to be carried off.
  function target(b, k, now) {
    ctx.save();
    ctx.translate(b.cx, b.cy);
    ctx.rotate(now * 2);
    ctx.strokeStyle = `rgba(232, 60, 50, ${0.5 + 0.5 * k})`;
    ctx.lineWidth = 6;
    const r = b.R + 14 + 50 * (1 - k);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r, (i / 4) * TAU, (i / 4) * TAU + 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function chopsticks(at, grip, now) {
    const open = 0.16 * (1 - grip) + 0.02 * Math.sin(now * 12);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(at.x + side * 44, at.y + 14);
      ctx.rotate(side * (0.1 + open));
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.lineTo(13, -1500);
      ctx.lineTo(-13, -1500);
      ctx.closePath();
      inked('#c8703c', 3);
      ctx.fillStyle = '#ffd76a';
      for (const y of [-120, -138, -156]) ctx.fillRect(-7.5, y, 15, 8);
      ctx.restore();
    }
  }

  const DRAW_ACTION = {
    carry(world, act, now) {
      const b = ballOf(world, act.players[0]);
      const at = carrierAt(world, act);
      if (!act.grabbed) target(b, clamp01((world.time - act.from) / (act.grabAt - act.from)), now);
      if (act.skin === 'sticks') chopsticks(at, act.grabbed ? 1 : clamp01((world.time - act.reachAt) / (act.grabAt - act.reachAt)), now);
      else gull(at.x, at.y - (act.grabbed ? b.R + 16 : 0), Math.sin(now * 22), 1.35, true);
    },
    swap(world, act, now) {
      const k = clamp01((world.time - act.from) / SWAP_WARN);
      const [a, b] = act.players.map((p) => ballOf(world, p));
      for (const o of [a, b]) {
        ctx.save();
        ctx.translate(o.cx, o.cy);
        ctx.rotate(now * 7);
        ctx.lineCap = 'round';
        ctx.lineWidth = 7;
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = hexToRgba(i % 2 ? '#e2b8ff' : '#a45bea', 0.4 + 0.6 * k);
          ctx.beginPath();
          ctx.arc(0, 0, o.R + 8 + i * 5, (i / 3) * TAU, (i / 3) * TAU + 1.4);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.setLineDash([14, 14]);
      ctx.lineDashOffset = -now * 120;
      ctx.lineWidth = 6;
      ctx.strokeStyle = hexToRgba('#a45bea', 0.35 + 0.5 * k);
      ctx.beginPath();
      ctx.moveTo(a.cx, a.cy);
      ctx.quadraticCurveTo((a.cx + b.cx) / 2, Math.min(a.cy, b.cy) - 120, b.cx, b.cy);
      ctx.stroke();
      ctx.restore();
    },
    float() {},
    reverse() {},
  };

  // The whole board tints and streams upward while gravity is off.
  function drawFloat(board, world, now) {
    const act = world?.actions?.find((a) => a.kind === 'float');
    if (!act) return;
    const k = Math.min(clamp01((world.time - act.from) / FLOAT.warn), clamp01((act.until - world.time) / 0.25));
    ctx.fillStyle = `rgba(110, 120, 240, ${0.2 * k})`;
    ctx.fillRect(0, 0, board.width, board.height);
    ctx.lineCap = 'round';
    for (let i = 0; i < 44; i++) {
      const x = ((i * 0.618) % 1) * board.width;
      const up = (now * (0.35 + (i % 5) * 0.08) + i * 0.29) % 1;
      const y = board.height * (1 - up);
      ctx.strokeStyle = `rgba(225, 230, 255, ${0.75 * k * Math.sin(Math.PI * up)})`;
      ctx.lineWidth = 3 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 46);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // Snow packed round a rolling ball, the face still showing in the middle.
  function drawSnow(b) {
    if (!b.snow) return;
    const out = b.R + b.snow * SNOW_SHELL;
    const inner = b.R * (1 - 0.3 * b.snow);
    ctx.save();
    ctx.translate(b.cx, b.cy);
    ctx.rotate(b.angle);
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * TAU;
      const r = out + (i % 28 % 2 ? 3 : -1);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.moveTo(inner, 0);
    ctx.arc(0, 0, inner, 0, TAU, true);
    ctx.fillStyle = '#fbfdff';
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(110, 155, 190, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(160, 200, 228, 0.7)';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.3;
      disc(Math.cos(a) * (inner + out) * 0.5, Math.sin(a) * (inner + out) * 0.5, 2.5 + (i % 3));
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRings(now) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      const k = (now - r.at) / RING_TIME;
      if (k >= 1) {
        rings.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = hexToRgba(r.color, 1 - k);
      ctx.lineWidth = 14 * (1 - k) + 2;
      disc(r.x, r.y, 30 + r.reach * (1 - (1 - k) ** 2));
      ctx.stroke();
    }
  }

  function drawWords(now) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i];
      const t = now - w.at;
      if (t > WORD_TIME) {
        words.splice(i, 1);
        continue;
      }
      const pop = t < 0.12 ? 0.5 + (t / 0.12) * 0.7 : 1.2 - 0.2 * Math.min(1, (t - 0.12) / 0.2);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (WORD_TIME - t) / 0.3);
      ctx.translate(w.x, w.y - 14 * t);
      ctx.rotate(-0.08);
      ctx.scale(pop, pop);
      ctx.font = '46px "Black Han Sans", sans-serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText(w.text, 0, 0);
      ctx.fillStyle = w.color;
      ctx.fillText(w.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  const mine = (board, world) => (world?.board === board ? world : null);

  // Under the balls.
  function drawUnder(board, current, now) {
    const world = mine(board, current);
    drawFloat(board, world, now);
    drawBelts(board, world, now);
    if (board.wheel) drawWheel(board, world);
    for (const d of board.devices) {
      drawDevice(d, board, world, now, false);
      // An empty cannon is all there behind the balls that pass it.
      if (d.kind === 'cannon' && !cannonBall(world, d)) drawDevice(d, board, world, now, true);
    }
  }

  const cannonBall = (world, device) => world?.devices?.find((s) => s.device === device)?.ball;

  // Over the balls.
  function drawOver(board, current, now) {
    const world = mine(board, current);
    if (board.wheel) drawCabinFronts(board, world);
    for (const d of board.devices) if (d.kind === 'cannon' && cannonBall(world, d)) drawDevice(d, board, world, now, true);
    for (const act of world?.actions ?? []) DRAW_ACTION[act.kind](world, act, now);
    drawRings(now);
    drawWords(now);
  }

  return { onEvent, drawUnder, drawOver, drawSnow };
}
