import { test } from 'node:test';
import assert from 'node:assert/strict';
import { revenueBridge, rolling, shipBand, topWithOther } from './measures.ts';

test('revenue bridge parts add up to the change', () => {
  const prev = new Map([[0, { items: 10, rev: 1000 }], [1, { items: 10, rev: 3000 }]]);
  const cur = new Map([[0, { items: 5, rev: 600 }], [1, { items: 20, rev: 5800 }], [2, { items: 1, rev: 50 }]]);
  const b = revenueBridge(prev, cur)!;
  assert.ok(Math.abs(b.from + b.volume + b.mix + b.price - b.to) < 1e-9);
  assert.equal(b.volume, 6 * 200);
  assert.equal(b.price, 600 - 500 + (5800 - 6000));
});

test('revenue bridge needs both periods', () => {
  assert.equal(revenueBridge(new Map(), new Map([[0, { items: 1, rev: 1 }]])), null);
});

test('rolling average waits for a full window', () => {
  assert.deepEqual(rolling([3, 6, 9, null, 12], 3), [null, null, 6, null, null]);
});

test('approval-to-ship bands', () => {
  assert.deepEqual([-1, 0, 1, 2, 3, 4, 5, 7, 8].map(shipBand), [0, 0, 1, 2, 3, 3, 4, 4, 5]);
});

test('topWithOther keeps the biggest n and sums the rest', () => {
  const r = topWithOther(new Map([[1, 10], [2, 50], [3, 30], [4, 10], [5, 0]]), 2);
  assert.deepEqual(r, { top: [2, 3], other: 20, total: 100 });
});
