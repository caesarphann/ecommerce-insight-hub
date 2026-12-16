// Tests for the Analyst Explorer's bands and cohort maths (run with `npm test`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRICE_EDGES, INST_EDGES, bandOf, cohortGrid, cumulativeShare, latenessBand, pctChange } from './bands.ts';

test('bandOf puts a value on the upper side of an edge', () => {
  assert.equal(bandOf(24.99, PRICE_EDGES), 0);
  assert.equal(bandOf(25, PRICE_EDGES), 1);
  assert.equal(bandOf(499, PRICE_EDGES), 4);
  assert.equal(bandOf(500, PRICE_EDGES), 5);
  assert.equal(bandOf(5000, PRICE_EDGES), 5);
});

test('instalment bands: 0 and 1 are single payments', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 6, 7, 10, 11, 24].map((n) => bandOf(n, INST_EDGES)), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
});

test('lateness bands agree with the late flag', () => {
  assert.equal(latenessBand(0, 8, 20), 0); // early
  assert.equal(latenessBand(0, 20, 20), 1); // on the day
  assert.equal(latenessBand(0, 21, 20), 1); // flag says not late (calendar days): never counted late
  assert.equal(latenessBand(1, 20, 20), 2); // flag says late: at least 1 day
  assert.equal(latenessBand(1, 23, 20), 2);
  assert.equal(latenessBand(1, 24, 20), 3);
  assert.equal(latenessBand(1, 27, 20), 3);
  assert.equal(latenessBand(1, 28, 20), 4);
  assert.equal(latenessBand(null, 8, 20), -1);
  assert.equal(latenessBand(0, null, 20), -1);
  assert.equal(latenessBand(0, 8, undefined), -1);
});

test('cohortGrid counts a returning customer once per month offset', () => {
  // customer 1: months 0, 1, 1, 3 ; customer 2: month 0 only ; customer 3: month 1, 2 ; customer 4: month 0, 9 (outside 6)
  const cust = [1, 1, 1, 1, 2, 3, 3, 4, 4];
  const month = [0, 1, 1, 3, 0, 1, 2, 0, 9];
  const g = cohortGrid(cust, month, 6);
  assert.deepEqual(g.get(0), { size: 3, back: [1, 0, 1, 0, 0, 0] });
  assert.deepEqual(g.get(1), { size: 1, back: [1, 0, 0, 0, 0, 0] });
  assert.equal(g.size, 2);
});

test('cumulativeShare and pctChange', () => {
  assert.deepEqual(cumulativeShare([50, 30, 20], 100), [50, 80, 100]);
  assert.deepEqual(cumulativeShare([1], 0), [0]);
  assert.equal(pctChange(150, 100), 50);
  assert.equal(pctChange(5, 0), null);
});
