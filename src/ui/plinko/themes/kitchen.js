// 주방: the balls fall over a kitchen floor. Pegs are slices of carrot and cucumber, bumpers fried
// eggs, the side walls blue tiles, the floor a chopping board and the slots place mats. Steam rises
// and bits of green onion drift by.
import { bumperBase, bumperSpring, drifters, driftPos, pegBase, wallBump } from './art.js';

const YOLK = '#ffb52e';
const WALL = { dark: '#3f7f95', base: '#6fb3c6', light: '#a9d9e4', outline: 'rgba(35, 85, 105, 0.8)', shadow: 'rgba(70, 40, 20, 0.35)' };
const TILE = 95;

const onions = drifters(14, 61);
const steam = drifters(9, 67);

export const kitchen = {
  id: 'kitchen',
  name: '주방',
  icon: '🍳',
  glow: YOLK,
  pegShadow: 'rgba(120, 70, 30, 0.22)',
  dropLine: 'rgba(150, 95, 50, 0.35)',
  wood: { fill: '#d9a566', ink: '#8a5a2c' },
  wall: WALL,
  poke: ['#ffe9b0', '#b9e39a'],
  features: ['wok', 'bell'],

  // Warm checkered tiles, softly worn, with a few crumbs.
  tile(ctx, rnd, wrapped, size) {
    const n = size / TILE;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const tone = rnd() * 0.05;
        ctx.fillStyle = (i + j) % 2 ? '#fbeed6' : '#f6e2c0';
        ctx.fillRect(i * TILE, j * TILE, TILE, TILE);
        ctx.fillStyle = `rgba(190, 130, 70, ${tone})`;
        ctx.fillRect(i * TILE, j * TILE, TILE, TILE);
        ctx.strokeStyle = 'rgba(200, 155, 100, 0.3)';
        ctx.lineWidth = 2;
        ctx.strokeRect(i * TILE, j * TILE, TILE, TILE);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(i * TILE + 7, j * TILE + 7, 22, 3);
      }
    }
    for (let i = 0; i < 60; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const r = 1 + rnd() * 1.6;
      ctx.fillStyle = ['rgba(180, 120, 60, 0.35)', 'rgba(120, 170, 90, 0.35)'][i % 2];
      wrapped(x, y, 4, (px, py) => {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  },

  weather(ctx, { t, still, width, height, board, boardSpace, screenSpace }) {
    boardSpace();
    for (const s of steam) {
      const up = (t * (0.05 + s.size * 0.04) + s.y) % 1;
      const x = s.x * board.width + Math.sin(t * 0.8 + s.spin) * 40;
      const y = board.floorY * (1 - up);
      const r = 90 + 90 * up;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255, 255, 255, ${0.5 * Math.sin(Math.PI * up)})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (still) return;
    screenSpace();
    for (const o of onions) {
      const { x, y } = driftPos(o, t, width, height, 0.5, 0.8);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 1.2 + o.spin);
      ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.sin(t * 1.5 + o.spin)));
      ctx.strokeStyle = o.pick < 0.5 ? '#7cc04f' : '#a9d977';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 4 + o.size * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  },

  // A peg is a round slice: carrot on some, cucumber on others.
  peg(ctx, peg, glow) {
    const { x, y, r } = peg;
    pegBase(ctx, peg, glow, YOLK, this.pegShadow);
    const carrot = Math.floor(x / 95) % 3 === 0;
    ctx.fillStyle = glow > 0.3 ? '#ffe08a' : carrot ? '#ff9a4a' : '#d9efb0';
    ctx.strokeStyle = carrot ? '#c9611c' : '#4f8f3a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = carrot ? 'rgba(255, 205, 130, 0.9)' : 'rgba(255, 255, 240, 0.95)';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + x;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, r * 0.22, r * 0.09, a, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  // A bumper is a fried egg, its white wobbling.
  bumper(ctx, peg, since, now, glow) {
    const r = bumperSpring(ctx, peg, since, now, YOLK);
    bumperBase(ctx, peg, r, glow, YOLK, this.pegShadow);
    ctx.fillStyle = '#fffdf6';
    ctx.strokeStyle = 'rgba(190, 130, 60, 0.75)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const d = r * (1.25 + 0.14 * Math.sin(a * 3 + peg.x) + 0.08 * Math.sin(a * 5 + now * 2));
      ctx.lineTo(peg.x + Math.cos(a) * d, peg.y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const yolk = ctx.createRadialGradient(peg.x - r * 0.2, peg.y - r * 0.25, r * 0.05, peg.x, peg.y, r * 0.65);
    yolk.addColorStop(0, '#ffe27a');
    yolk.addColorStop(1, '#ffa726');
    ctx.fillStyle = yolk;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(peg.x - r * 0.22, peg.y - r * 0.26, r * 0.16, r * 0.09, -0.5, 0, Math.PI * 2);
    ctx.fill();
  },

  // Glazed wall tiles laid like bricks.
  wallTexture(ctx, { inner, side, top, bottom, far }) {
    const wide = 58;
    const high = 34;
    const lo = Math.min(inner, far);
    const hi = Math.max(inner, far);
    let row = 0;
    for (let y = top; y < bottom; y += high, row++) {
      let col = 0;
      for (let x = inner - side * (row % 2 ? wide / 2 : 0); side < 0 ? x > lo : x < hi; x += side * wide, col++) {
        const x0 = side < 0 ? x - wide : x;
        ctx.fillStyle = (row * 3 + col * 5) % 7 === 0 ? WALL.light : WALL.base;
        ctx.beginPath();
        ctx.roundRect(x0 + 2, y + 2, wide - 4, high - 4, 5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(x0 + 8, y + 7, 18, 3);
      }
    }
  },

  wallBump(ctx, peg, board, glow) {
    wallBump(ctx, peg, board, glow, WALL);
  },
};
