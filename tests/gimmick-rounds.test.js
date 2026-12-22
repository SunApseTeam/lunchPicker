import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL } from '../src/domain/settings.js';
import { DEVICES, gimmicksBusy, randomField } from '../src/domain/gimmicks.js';
import { DT, GEOMETRY as g, boardWidth, createBoard, equalWidths, mulberry32, physicsFrom, randomBumpers } from '../src/domain/physics.js';
import { createRound, stepRound } from '../src/domain/round.js';

const physics = physicsFrom(BALL);
const N = 6;
// The features of each map beside the mushroom, as in ui/plinko/themes.
const MAPS = { meadow: [], beach: ['nest'], snow: ['drift'], night: ['moon'], canyon: ['vines'], kitchen: ['wok', 'bell'], park: ['cannon', 'wheel'], factory: ['belts', 'lever'] };

for (const [map, features] of Object.entries(MAPS)) {
  test(`rounds on ${map} end with a winner, everyone down and nothing still going on`, () => {
    for (const seed of [1, 2]) {
      const rng = mulberry32(seed * 31);
      const width = boardWidth(N);
      const board = createBoard(equalWidths(N), BALL.size, randomBumpers(rng, width), null, g.pegRows, randomField(['swap', ...features], rng, width));
      const round = createRound(board, Array.from({ length: N }, () => ({ physics })), rng, [seed]);
      const goes = new Map();
      for (let i = 0; i < 90 / DT && !round.done; i++) {
        stepRound(round, (e) => {
          if (e.type === 'touch') goes.set(e.device, (goes.get(e.device) ?? 0) + 1);
          if (e.type !== 'done') return;
          assert.ok(!gimmicksBusy(round.world), 'called over something still going on');
          assert.ok(round.world.balls.every((b) => b.zone !== null), 'called while someone was still falling');
        });
      }
      assert.ok(round.done, `seed ${seed} finished`);
      assert.deepEqual(round.winners.map((w) => w.slot), [seed]);
      for (const [d, n] of goes) assert.ok(n <= DEVICES[d.kind].uses, `${d.kind} went off ${n} times`);
    }
  });
}
