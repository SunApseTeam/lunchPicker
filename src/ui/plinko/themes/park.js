// 놀이공원: the balls fall over a fairground at dusk. Pegs are candy swirls, bumpers balloons, the
// side walls striped tents, the floor a painted rail and the slots soft mats. Confetti falls and
// strings of lights blink across the board.
import { bumperBase, bumperSpring, drifters, driftPos, pegBase, wallBump } from './art.js';

const PINK = '#ff6fa5';
const WALL = { dark: '#c43f5e', base: '#f2607d', light: '#fff1e6', outline: 'rgba(130, 30, 60, 0.75)', shadow: 'rgba(50, 20, 70, 0.4)' };
const BULBS = ['#ffe066', '#ff8ad8', '#7be0ff', '#9df08a'];
const confetti = drifters(30, 71);

export const park = {
  id: 'park',
  name: '놀이공원',
  icon: '🎡',
  glow: PINK,
  pegShadow: 'rgba(60, 30, 90, 0.25)',
  dropLine: 'rgba(110, 70, 150, 0.35)',
  wood: { fill: '#ffd76a', ink: '#a8742a' },
  wall: WALL,
  poke: ['#ffd3e6', '#ffe99a'],
  features: ['cannon', 'wheel'],

  // Lilac paving with faint rays, dots and stars pressed into it.
  tile(ctx, rnd, wrapped, size) {
    ctx.fillStyle = '#d9cdf2';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 14; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const r = 80 + rnd() * 110;
      const c = ['rgba(255, 210, 230, 0.55)', 'rgba(200, 220, 255, 0.55)', 'rgba(255, 240, 205, 0.45)'][i % 3];
      wrapped(x, y, r, (px, py) => {
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, c);
        g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
        ctx.fillStyle = g;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      });
    }
    ctx.strokeStyle = 'rgba(140, 115, 185, 0.18)';
    ctx.lineWidth = 2;
    const step = size / 8;
    for (let i = -8; i < 16; i++) {
      for (const dir of [1, -1]) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step + dir * size, size);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 60; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const s = 2 + rnd() * 2;
      const turn = rnd() * 3;
      ctx.fillStyle = ['rgba(255, 130, 170, 0.45)', 'rgba(110, 180, 240, 0.45)', 'rgba(255, 205, 90, 0.55)'][i % 3];
      wrapped(x, y, 6, (px, py) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(turn);
        ctx.fillRect(-s, -s / 2, s * 2, s);
        ctx.restore();
      });
    }
  },

  weather(ctx, { t, still, width, height, board, boardSpace, screenSpace }) {
    boardSpace();
    // Strings of bulbs hung wall to wall behind everything.
    for (let k = 0; k < 3; k++) {
      const y = 210 + k * ((board.floorY - 300) / 3);
      const sag = 90;
      const at = (s) => ({ x: s * board.width, y: y + sag * 4 * s * (1 - s) });
      ctx.strokeStyle = 'rgba(90, 65, 130, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const p = at(i / 24);
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      for (let i = 1; i < 16; i++) {
        const p = at(i / 16);
        const on = 0.45 + 0.4 * Math.sin(t * 3 + i * 1.7 + k);
        ctx.globalAlpha = on;
        ctx.fillStyle = BULBS[(i + k) % BULBS.length];
        ctx.beginPath();
        ctx.arc(p.x, p.y + 8, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = on * 0.25;
        ctx.beginPath();
        ctx.arc(p.x, p.y + 8, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    if (still) return;
    screenSpace();
    for (const c of confetti) {
      const { x, y } = driftPos(c, t, width, height, 0.3, 1.3);
      ctx.save();
      ctx.translate(x + Math.sin(t * 2 + c.spin) * 12, y);
      ctx.rotate(t * 2 + c.spin);
      ctx.scale(1, Math.sin(t * 4 + c.spin));
      ctx.fillStyle = BULBS[Math.floor(c.pick * BULBS.length)];
      ctx.fillRect(-4, -2.5, 8 + c.size * 3, 5);
      ctx.restore();
    }
  },

  // A peg is a round candy with a swirl.
  peg(ctx, peg, glow) {
    const { x, y, r } = peg;
    pegBase(ctx, peg, glow, PINK, this.pegShadow);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = glow > 0.3 ? '#ffd23e' : Math.floor(x / 95) % 3 ? '#ff5f8f' : '#4fb3f0';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + x * 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a - 0.5) * r * 0.7, y + Math.sin(a - 0.5) * r * 0.7, x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.arc(x, y, r, a, a + Math.PI / 3);
      ctx.quadraticCurveTo(x + Math.cos(a + 0.55) * r * 0.7, y + Math.sin(a + 0.55) * r * 0.7, x, y);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(110, 45, 90, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  },

  // A bumper is a balloon tugging at its string.
  bumper(ctx, peg, since, now, glow) {
    const r = bumperSpring(ctx, peg, since, now, PINK);
    bumperBase(ctx, peg, r, glow, PINK, this.pegShadow);
    const { x, y } = peg;
    ctx.strokeStyle = 'rgba(80, 50, 110, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + r);
    ctx.quadraticCurveTo(x + 8 * Math.sin(now * 2 + x), y + r * 1.6, x, y + r * 2.2);
    ctx.stroke();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1);
    g.addColorStop(0, '#ffd0e2');
    g.addColorStop(1, ['#ff4f8b', '#8a6bff', '#ff8a3c'][Math.round(x) % 3]);
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(110, 30, 80, 0.7)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.38, y - r * 0.45, r * 0.24, r * 0.14, -0.7, 0, Math.PI * 2);
    ctx.fill();
  },

  // Tent cloth in red and cream stripes, with scallops along the top.
  wallTexture(ctx, { inner, side, top, bottom, far }) {
    const wide = 30;
    let i = 0;
    for (let x = inner; side < 0 ? x > far : x < far; x += side * wide, i++) {
      ctx.fillStyle = i % 2 ? WALL.light : WALL.base;
      ctx.fillRect(side < 0 ? x - wide : x, top, wide, bottom - top);
      ctx.fillStyle = 'rgba(120, 30, 60, 0.12)';
      ctx.fillRect(side < 0 ? x - 6 : x + wide - 6, top, 6, bottom - top);
      ctx.fillStyle = i % 2 ? '#ffd76a' : '#ffffff';
      ctx.beginPath();
      ctx.arc(x + (side * wide) / 2, top + 26, wide / 2, 0, Math.PI);
      ctx.rect(side < 0 ? x - wide : x, top, wide, 26);
      ctx.fill();
    }
  },

  wallBump(ctx, peg, board, glow) {
    wallBump(ctx, peg, board, glow, WALL);
  },
};
