// 공장: the balls fall over a steel floor. Pegs are hex bolts, bumpers turning gears, the side walls
// riveted panels with hazard stripes, the floor a rail and the slots crates. Big cogs turn faintly
// behind the board and sparks drift up.
import { bumperBase, bumperSpring, drifters, driftPos, pegBase, wallBump } from './art.js';

const AMBER = '#ffb52e';
const WALL = { dark: '#3f4a57', base: '#64727f', light: '#8f9daa', outline: 'rgba(30, 38, 48, 0.85)', shadow: 'rgba(10, 15, 25, 0.45)' };
const sparks = drifters(20, 83);

function gearPath(ctx, x, y, r, teeth, turn, deep = 0.2) {
  ctx.beginPath();
  for (let i = 0; i < teeth * 4; i++) {
    const a = turn + (i / (teeth * 4)) * Math.PI * 2;
    const d = i % 4 < 2 ? r : r * (1 - deep);
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
}

export const factory = {
  id: 'factory',
  name: '공장',
  icon: '🏭',
  glow: AMBER,
  pegShadow: 'rgba(15, 20, 30, 0.28)',
  dropLine: 'rgba(50, 65, 80, 0.4)',
  wood: { fill: '#e0a83a', ink: '#6f5018' },
  wall: WALL,
  poke: ['#ffe2a0', '#cfd8e0'],
  features: ['belts', 'lever'],

  // Plates of brushed steel with rivets at the corners and a tread stamped in.
  tile(ctx, rnd, wrapped, size) {
    ctx.fillStyle = '#b9c4cc';
    ctx.fillRect(0, 0, size, size);
    const n = 4;
    const plate = size / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        ctx.fillStyle = `rgba(${rnd() < 0.5 ? '255, 255, 255' : '90, 110, 130'}, ${0.05 + rnd() * 0.1})`;
        ctx.fillRect(i * plate, j * plate, plate, plate);
        ctx.strokeStyle = 'rgba(80, 98, 115, 0.35)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(i * plate, j * plate, plate, plate);
        ctx.fillStyle = 'rgba(80, 98, 115, 0.4)';
        for (const [dx, dy] of [[12, 12], [plate - 12, 12], [12, plate - 12], [plate - 12, plate - 12]]) {
          ctx.beginPath();
          ctx.arc(i * plate + dx, j * plate + dy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.strokeStyle = 'rgba(95, 115, 132, 0.2)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const step = size / 20;
    for (let i = 0; i < 20; i++) {
      for (let j = 0; j < 20; j++) {
        const x = (i + 0.5) * step;
        const y = (j + 0.5) * step;
        const s = (i + j) % 2 ? 5 : -5;
        ctx.beginPath();
        ctx.moveTo(x - 5, y - s);
        ctx.lineTo(x + 5, y + s);
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
  },

  weather(ctx, { t, still, width, height, board, boardSpace, screenSpace }) {
    boardSpace();
    // Cogs turning together behind the board.
    for (const [x, y, r, dir] of [[0.18, 0.3, 190, 1], [0.8, 0.52, 230, -1], [0.3, 0.8, 170, -1]]) {
      const cx = x * board.width;
      const cy = y * board.height;
      gearPath(ctx, cx, cy, r, 14, t * 0.25 * dir * (200 / r), 0.12);
      ctx.moveTo(cx + r * 0.45, cy);
      ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(85, 103, 120, 0.13)';
      ctx.fill('evenodd');
    }
    if (still) return;
    screenSpace();
    for (const s of sparks) {
      const { x, y } = driftPos(s, t * 1.6, width, height, 0.4, -0.9);
      const on = 0.35 + 0.65 * Math.max(0, Math.sin(t * 5 + s.spin * 3));
      ctx.fillStyle = `rgba(255, ${170 + Math.round(s.pick * 60)}, 70, ${on})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + s.size * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  // A peg is a hex bolt head.
  peg(ctx, peg, glow) {
    const { x, y, r } = peg;
    pegBase(ctx, peg, glow, AMBER, this.pegShadow);
    const turn = x * 0.37 + y * 0.11;
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, glow > 0.3 ? '#fff0c2' : '#eef2f5');
    g.addColorStop(1, glow > 0.3 ? '#ffb52e' : '#8795a1');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(40, 52, 64, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.cos(turn + (i / 6) * Math.PI * 2) * r * 1.08, y + Math.sin(turn + (i / 6) * Math.PI * 2) * r * 1.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b7884';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  },

  // A bumper is a brass gear, spinning faster just after a knock.
  bumper(ctx, peg, since, now, glow) {
    const r = bumperSpring(ctx, peg, since, now, AMBER);
    bumperBase(ctx, peg, r, glow, AMBER, this.pegShadow);
    const kick = since < 1.5 ? 4 * (1 - Math.exp(-3 * since)) : 4;
    gearPath(ctx, peg.x, peg.y, r * 1.22, 9, now * 0.8 + peg.x + kick, 0.22);
    const g = ctx.createRadialGradient(peg.x - r * 0.3, peg.y - r * 0.35, r * 0.1, peg.x, peg.y, r * 1.2);
    g.addColorStop(0, '#ffe39a');
    g.addColorStop(1, '#d98a1f');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(100, 60, 10, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7a5216';
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
  },

  // Riveted panels, with a hazard stripe down the inner edge.
  wallTexture(ctx, { inner, side, top, bottom, far }) {
    const lo = Math.min(inner, far);
    const w = Math.abs(far - inner);
    const high = 120;
    let row = 0;
    for (let y = top; y < bottom; y += high, row++) {
      ctx.fillStyle = row % 2 ? WALL.base : '#6e7d8b';
      ctx.fillRect(lo, y + 2, w, high - 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(lo, y + 4, w, 4);
      ctx.fillStyle = WALL.light;
      for (let x = 40; x < w; x += 48) {
        for (const dy of [16, high - 16]) {
          ctx.beginPath();
          ctx.arc(inner + side * x, y + dy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    const band = 22;
    const x0 = side < 0 ? inner - band : inner;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, top, band, bottom - top);
    ctx.clip();
    ctx.fillStyle = '#ffcf2e';
    ctx.fillRect(x0, top, band, bottom - top);
    ctx.fillStyle = '#2e2e33';
    for (let y = top - 40; y < bottom; y += 36) {
      ctx.beginPath();
      ctx.moveTo(x0, y + band);
      ctx.lineTo(x0 + band, y);
      ctx.lineTo(x0 + band, y + 18);
      ctx.lineTo(x0, y + band + 18);
      ctx.fill();
    }
    ctx.restore();
  },

  wallBump(ctx, peg, board, glow) {
    wallBump(ctx, peg, board, glow, WALL);
  },
};
