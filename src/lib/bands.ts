// Bands and small calculations for the Analyst Explorer (DECISIONS #48). Pure functions: numbers in, numbers out,
// no DOM and no store, so they can be tested on their own (bands.test.ts). Band edges live here, in one place.

/** Index of the first edge above `v` (v below edge 0 gives 0); `edges.length` when v is at or above the last edge. */
export function bandOf(v: number, edges: number[]): number {
  const i = edges.findIndex((e) => v < e);
  return i < 0 ? edges.length : i;
}

/** Item price in dollars. */
export const PRICE_EDGES = [25, 50, 100, 200, 500];
export const PRICE_NAMES = ['Under $25', '$25 to $50', '$50 to $100', '$100 to $200', '$200 to $500', '$500 and over'];
/** Seller to customer straight-line distance in km (approximate, #38). */
export const DIST_EDGES = [100, 300, 600, 1000, 2000];
export const DIST_NAMES = ['Under 100 km', '100 to 300 km', '300 to 600 km', '600 to 1,000 km', '1,000 to 2,000 km', '2,000 km and over'];
/** Product box volume in cm3 (length x height x width). */
export const SIZE_EDGES = [3000, 8000, 20000];
export const SIZE_NAMES = ['Small (under 3 L)', 'Medium (3 to 8 L)', 'Large (8 to 20 L)', 'Extra large (20 L and over)'];
/** Highest instalment count on the order's payments (0 is treated as 1). */
export const INST_EDGES = [2, 4, 7, 11];
export const INST_NAMES = ['1x', '2 to 3x', '4 to 6x', '7 to 10x', '11x and over'];
export const LATENESS_NAMES = ['Early', 'On the day', '1 to 3 days late', '4 to 7 days late', '8+ days late'];
export const HOUR_NAMES = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);

/**
 * How late an order arrived, in five bands. `late` is the pipeline's calendar-day flag, so the bands never disagree with the
 * Late delivery rate: a late order is at least 1 day late, an on-time one is never counted late. `deliv` and `est` are whole days
 * from the purchase to the delivery and to the promised date. -1 when the order was not delivered or has no promise.
 */
export function latenessBand(late: number | null | undefined, deliv: number | null | undefined, est: number | null | undefined): number {
  if (late == null || deliv == null || est == null) return -1;
  const d = late === 1 ? Math.max(1, deliv - est) : Math.min(0, deliv - est);
  if (d < 0) return 0;
  if (d === 0) return 1;
  return d <= 3 ? 2 : d <= 7 ? 3 : 4;
}

export interface Cohort { size: number; back: number[] }

/**
 * Repeat-customer grid: customers grouped by the month of their first order in the list. `back[k-1]` counts the customers
 * who ordered again exactly k months after that first month (k = 1..maxK). Inputs are parallel arrays, one entry per order.
 */
export function cohortGrid(cust: ArrayLike<number>, month: ArrayLike<number>, maxK = 6): Map<number, Cohort> {
  const first = new Map<number, number>();
  for (let i = 0; i < cust.length; i++) {
    const c = cust[i] as number, m = month[i] as number;
    const f = first.get(c);
    if (f === undefined || m < f) first.set(c, m);
  }
  const out = new Map<number, Cohort>();
  const seen = new Set<number>();
  for (const [c, m] of first) {
    const co = out.get(m) ?? { size: 0, back: Array.from({ length: maxK }, () => 0) };
    co.size++;
    out.set(m, co);
    void c;
  }
  for (let i = 0; i < cust.length; i++) {
    const c = cust[i] as number, k = (month[i] as number) - (first.get(c) as number);
    if (k < 1 || k > maxK) continue;
    const key = c * (maxK + 1) + k;
    if (seen.has(key)) continue;
    seen.add(key);
    const co = out.get(first.get(c) as number) as Cohort;
    (co.back[k - 1] as number) += 1;
  }
  return out;
}

/** Running share of the total for values already sorted from biggest to smallest, as percentages. */
export function cumulativeShare(sorted: number[], total: number): number[] {
  let run = 0;
  return sorted.map((v) => { run += v; return total > 0 ? (run / total) * 100 : 0; });
}

/** Relative change in percent, null when the earlier value is not above zero. */
export const pctChange = (cur: number, prev: number): number | null => (prev > 0 ? ((cur - prev) / prev) * 100 : null);
