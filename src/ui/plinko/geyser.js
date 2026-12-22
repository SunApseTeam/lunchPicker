import { GEYSER } from '../../domain/physics.js';

// A geyser of the 계곡 map: first the pool bubbles where it will come up, harder and harder, then a
// column of water shoots up and falls away again. Drawn by the round's own clock, so it is seen
// just when it throws the balls. For show only: the round decides (see geysers in domain/round.js).
const RISE_TIME = 0.12;
const FALL_TIME = 0.2;
// How far above the slot floor the pool's surface is, as in themes/canyon.js.
const SURFACE = 70;

function bubbles(ctx, x, y, k, t) {
  // Where the water will come up, deepening as it nears: dark, for the board is pale water.
  const g = ctx.createLinearGradient(0, y - GEYSER.height, 0, y);
  g.addColorStop(0, 'rgba(14, 90, 120, 0)');
  g.addColorStop(1, `rgba(14, 90, 120, ${(0.25 + 0.3 * k) * (0.8 + 0.2 * Math.sin(t * 18))})`);
  ctx.fillStyle = g;
  ctx.fillRect(x - GEYSER.half, y - GEYSER.height, GEYSER.half * 2, GEYSER.height);
  ctx.fillStyle = `rgba(255, 255, 255, ${0.25 + 0.35 * k})`;
  ctx.beginPath();
  ctx.ellipse(x, y, GEYSER.half * (0.6 + 0.4 * k), 16 + 26 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 20; i++) {
    const up = (t * (1.4 + (i % 5) * 0.3) + i * 0.37) % 1;
    const bx = x + (((i * 0.618) % 1) * 2 - 1) * GEYSER.half * 0.9;
    const r = (7 + (i % 4) * 4) * (0.6 + 0.9 * k) * (0.4 + 0.6 * up);
    ctx.globalAlpha = (1 - up) * (0.4 + 0.6 * k);
    ctx.fillStyle = 'rgba(235, 251, 255, 0.95)';
    ctx.strokeStyle = '#12637c';
    ctx.beginPath();
    ctx.arc(bx + Math.sin(t * 9 + i) * 4, y - up * (30 + 80 * k), r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function column(ctx, x, y, high, t) {
  const top = y - GEYSER.height * high;
  const half = GEYSER.half * (0.75 + 0.25 * high);
  const g = ctx.createLinearGradient(x - half, 0, x + half, 0);
  g.addColorStop(0, 'rgba(120, 210, 230, 0.35)');
  g.addColorStop(0.3, 'rgba(225, 248, 253, 0.9)');
  g.addColorStop(0.7, 'rgba(225, 248, 253, 0.9)');
  g.addColorStop(1, 'rgba(120, 210, 230, 0.35)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - half, y);
  ctx.quadraticCurveTo(x - half * 0.55, (y + top) / 2, x - half * 0.8, top);
  ctx.lineTo(x + half * 0.8, top);
  ctx.quadraticCurveTo(x + half * 0.55, (y + top) / 2, x + half, y);
  ctx.fill();
  // Streaks racing up it.
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const sx = x + (((i * 0.618) % 1) * 2 - 1) * half * 0.6;
    const at = 1 - ((t * 2.6 + i * 0.29) % 1);
    const sy = top + (y - top) * at;
    ctx.strokeStyle = i % 3 ? 'rgba(255, 255, 255, 0.9)' : 'rgba(60, 160, 190, 0.5)';
    ctx.lineWidth = 3 + (i % 3) * 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, Math.min(y, sy + 90));
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  // Foam boiling over at the top and round the foot.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  for (let i = 0; i < 11; i++) {
    const s = (i / 10) * 2 - 1;
    const wob = Math.sin(t * 22 + i * 1.9);
    ctx.beginPath();
    ctx.arc(x + s * half, top - (1 - s * s) * 34 + wob * 7, 26 + 7 * wob, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + s * half * 1.25, y + wob * 5, 24 + 6 * wob, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGeyser(ctx, board, world) {
  const g = world?.board === board ? world.geyser : null;
  if (!g) return;
  const t = world.time;
  const y = board.floorY - SURFACE;
  ctx.save();
  if (t < g.gushAt) bubbles(ctx, g.x, y, (t - g.from) / (g.gushAt - g.from), t);
  else column(ctx, g.x, y, Math.max(0, Math.min(1, (t - g.gushAt) / RISE_TIME, (g.until - t) / FALL_TIME)), t);
  ctx.restore();
}

// The word over the bubbling water, drawn over the balls so none hides it.
export function drawGeyserWarning(ctx, board, world) {
  const g = world?.board === board ? world.geyser : null;
  if (!g || world.time >= g.gushAt) return;
  const { x } = g;
  const y = board.floorY - SURFACE;
  const t = world.time;
  const k = (t - g.from) / (g.gushAt - g.from);
  ctx.save();
  ctx.font = '44px "Black Han Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  const shake = Math.sin(t * 40) * 3 * k;
  ctx.strokeText('부글부글…', x + shake, y - 190);
  ctx.fillStyle = '#0e5a78';
  ctx.fillText('부글부글…', x + shake, y - 190);
  ctx.restore();
}
