// Calculations for the Finance and Operations tabs (Milestone 6, DECISIONS #53). Pure functions: no DOM, no store.

export interface Mix { items: number; rev: number }
export interface Bridge { from: number; volume: number; mix: number; price: number; to: number }

/**
 * Splits the revenue change between two periods into three parts that add up exactly:
 * volume (more or fewer items at the old average price), mix (a shift towards dearer or cheaper categories) and
 * price (average price change inside a category). Keys are categories. A category with no earlier sales is priced at
 * its current average, so it counts as mix. Returns null when either period has no items.
 */
export function revenueBridge(prev: Map<number, Mix>, cur: Map<number, Mix>): Bridge | null {
  const tot = (m: Map<number, Mix>): Mix => [...m.values()].reduce((t, v) => ({ items: t.items + v.items, rev: t.rev + v.rev }), { items: 0, rev: 0 });
  const a = tot(prev), b = tot(cur);
  if (!a.items || !b.items) return null;
  const oldAvg = a.rev / a.items;
  let atOldPrices = 0; // current items valued at each category's earlier average price
  for (const [k, v] of cur) {
    const p = prev.get(k);
    atOldPrices += p && p.items ? v.items * (p.rev / p.items) : v.rev;
  }
  return { from: a.rev, volume: (b.items - a.items) * oldAvg, mix: atOldPrices - b.items * oldAvg, price: b.rev - atOldPrices, to: b.rev };
}

/** Average of each value and the `n - 1` before it; null until `n` values exist. */
export function rolling(values: (number | null)[], n: number): (number | null)[] {
  return values.map((_, i) => {
    const win = values.slice(Math.max(0, i - n + 1), i + 1);
    return win.length === n && win.every((v) => v !== null) ? (win as number[]).reduce((t, v) => t + v, 0) / n : null;
  });
}

/** Whole days from approval to carrier pick-up, in bands. Negative gaps (data entry order) count as the same day. */
export const SHIP_NAMES = ['Same day', '1 day', '2 days', '3 to 4 days', '5 to 7 days', '8+ days'];
export const shipBand = (days: number): number => (days <= 0 ? 0 : days <= 2 ? days : days <= 4 ? 3 : days <= 7 ? 4 : 5);

/** Product weight in grams, in bands (upper edges are exclusive). */
export const WEIGHT_EDGES = [500, 1000, 2000, 5000, 10000];
export const WEIGHT_NAMES = ['Under 0.5 kg', '0.5 to 1 kg', '1 to 2 kg', '2 to 5 kg', '5 to 10 kg', '10 kg and over'];

/** One month's revenue by category: the `n` biggest codes, and the revenue of everything else. */
export function topWithOther(revenue: Map<number, number>, n: number): { top: number[]; other: number; total: number } {
  const ranked = [...revenue].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const sum = (xs: [number, number][]): number => xs.reduce((s, [, v]) => s + v, 0);
  return { top: ranked.slice(0, n).map(([c]) => c), other: sum(ranked.slice(n)), total: sum(ranked) };
}
