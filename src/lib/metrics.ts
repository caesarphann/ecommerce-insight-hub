// KPI maths over the crossfilter accumulator. Labels, definitions and "better" come from config/metrics.yml via meta.json.
import type { Acc } from './store';
import { int, money, pct } from './format';

export type MetricKey = 'revenue' | 'orders' | 'aov' | 'late_rate' | 'deliv_days' | 'review_score' | 'freight_share' | 'repeat_share';
export const TILES: MetricKey[] = ['revenue', 'orders', 'aov', 'late_rate', 'deliv_days', 'review_score'];

/** Raw value in display units (dollars, share 0..1, days, stars); null when there is nothing to average. */
export function value(k: MetricKey, a: Acc): number | null {
  switch (k) {
    case 'revenue': return a.ord || a.rev ? a.rev / 100 : null;
    case 'orders': return a.ord;
    case 'aov': return a.ord ? a.rev / 100 / a.ord : null;
    case 'late_rate': return a.ln ? a.lsum / a.ln : null;
    case 'deliv_days': return a.dn ? a.dsum / a.dn : null;
    case 'review_score': return a.rn ? a.rsum / a.rn : null;
    case 'freight_share': return a.rev ? a.fr / a.rev : null;
    case 'repeat_share': return a.ord ? a.rep / a.ord : null;
  }
}

export function show(k: MetricKey, v: number | null, approx = false): string {
  if (v === null) return '–';
  const t = ((): string => {
    switch (k) {
      case 'revenue': return money(v, true);
      case 'aov': return money(v);
      case 'orders': return int(v);
      case 'deliv_days': return `${v.toFixed(1)} days`;
      case 'review_score': return `${v.toFixed(2)} / 5`;
      default: return pct(v);
    }
  })();
  return approx && k === 'aov' ? `≈ ${t}` : t;
}

export interface Change { text: string; tone: 'good' | 'bad' | 'flat' }
/** Change vs the previous month. Rates: percentage points; others: relative %. Green = improved, red = declined. */
export function change(k: MetricKey, cur: number | null, prev: number | null, better: 'higher' | 'lower'): Change | null {
  if (cur === null || prev === null) return null;
  const isRate = k === 'late_rate' || k === 'freight_share' || k === 'repeat_share';
  const delta = isRate ? (cur - prev) * 100 : prev === 0 ? NaN : ((cur - prev) / prev) * 100;
  if (Number.isNaN(delta)) return null;
  const unit = isRate ? ' pp' : '%';
  if (Math.abs(delta) < 0.05) return { text: `0.0${unit}`, tone: 'flat' };
  const up = delta > 0;
  const improved = up === (better === 'higher');
  return { text: `${up ? '↑' : '↓'} ${Math.abs(delta).toFixed(1)}${unit}`, tone: improved ? 'good' : 'bad' };
}
