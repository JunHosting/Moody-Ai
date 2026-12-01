import test from 'node:test';
import assert from 'node:assert/strict';
import { createSerialQueue } from '../serial-queue.js';

test('serial queue prevents overlapping async mutations', async () => {
  const schedule = createSerialQueue();
  let active = 0;
  let maxActive = 0;
  const work = Array.from({ length: 12 }, (_, index) => schedule(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, index % 3));
    active -= 1;
    return index;
  }));
  assert.deepEqual(await Promise.all(work), Array.from({ length: 12 }, (_, index) => index));
  assert.equal(maxActive, 1);
});

test('serial queue recovers after a rejected mutation', async () => {
  const schedule = createSerialQueue();
  await assert.rejects(schedule(async () => { throw new Error('write failed'); }), /write failed/);
  assert.equal(await schedule(async () => 'next operation'), 'next operation');
});
