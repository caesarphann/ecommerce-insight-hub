// Cross-filter store: one crossfilter2 instance, one dimension per clickable field, URL state, subscribers.
import crossfilter from 'crossfilter2';
import type { Data } from './data';

export interface Acc {
  rev: number; fr: number; ord: number; dsum: number; dn: number; lsum: number; ln: number;
  rsum: number; rn: number; rep: number;
}
const zero = (): Acc => ({ rev: 0, fr: 0, ord: 0, dsum: 0, dn: 0, lsum: 0, ln: 0, rsum: 0, rn: 0, rep: 0 });

export type DimKey = 'month' | 'cat' | 'state';
export const DIM_LABEL: Record<DimKey, string> = { month: 'Month', cat: 'Category', state: 'State' };
const URL_KEY: Record<DimKey, string> = { month: 'month', cat: 'cat', state: 'state' };

export class Store {
  readonly data: Data;
  readonly monthIdx: Int16Array; // month index per row, into meta.months.months
  /** Display names per dimension, indexed by the dimension's integer value. */
  readonly names: Record<DimKey, string[]>;
  private cf: crossfilter.Crossfilter<number>;
  private dims: Record<DimKey, crossfilter.Dimension<number, number>>;
  private sel: Record<DimKey, Set<number>> = { month: new Set(), cat: new Set(), state: new Set() };
  private subs: (() => void)[] = [];
  private all: crossfilter.GroupAll<number, Acc>;
  private groups: Record<DimKey, crossfilter.Group<number, number, Acc>>;

  constructor(data: Data) {
    this.data = data;
    const c = data.cols;
    const months = data.meta.months.months;
    const first = months[0] ?? '1970-01';
    const base = Number(first.slice(0, 4)) * 12 + Number(first.slice(5, 7)) - 1;
    const epoch = new Date(`${data.meta.epoch}T00:00:00Z`).getTime();
    const dayToMonth = new Map<number, number>();
    this.monthIdx = new Int16Array(data.n);
    for (let i = 0; i < data.n; i++) {
      const d = c.day[i] as number;
      let m = dayToMonth.get(d);
      if (m === undefined) {
        const t = new Date(epoch + d * 86400000);
        m = t.getUTCFullYear() * 12 + t.getUTCMonth() - base;
        dayToMonth.set(d, m);
      }
      this.monthIdx[i] = m;
    }
    this.names = { month: months, cat: data.meta.lookups.cat, state: data.meta.lookups.state };
    this.cf = crossfilter(Array.from({ length: data.n }, (_, i) => i));
    this.dims = {
      month: this.cf.dimension((i) => this.monthIdx[i] as number),
      cat: this.cf.dimension((i) => c.cat[i] as number),
      state: this.cf.dimension((i) => c.state[i] as number),
    };
    const add = (a: Acc, i: number): Acc => this.step(a, i, 1);
    const rem = (a: Acc, i: number): Acc => this.step(a, i, -1);
    this.all = this.cf.groupAll<Acc>().reduce(add, rem, zero);
    const g = (k: DimKey) => this.dims[k].group<number, Acc>().reduce(add, rem, zero);
    this.groups = { month: g('month'), cat: g('cat'), state: g('state') };
    this.readUrl();
  }

  private step(a: Acc, i: number, s: 1 | -1): Acc {
    const c = this.data.cols;
    a.rev += s * (c.price[i] as number);
    a.fr += s * (c.freight[i] as number);
    if (c.first[i] === 1) {
      a.ord += s;
      const d = c.deliv[i], l = c.late[i], r = c.review[i];
      if (d != null) { a.dsum += s * d; a.dn += s; }
      if (l != null) { a.lsum += s * l; a.ln += s; }
      if (r != null) { a.rsum += s * r; a.rn += s; }
      if (c.repeat?.[i] === 1) a.rep += s;
    }
    return a;
  }

  // ---- reads ----
  total(): Acc { return this.all.value(); }
  /** Per-value accumulators for one dimension, ignoring that dimension's own filter (crossfilter semantics). */
  byValue(k: DimKey): Map<number, Acc> {
    return new Map(this.groups[k].all().map((e) => [e.key, e.value]));
  }
  selected(k: DimKey): number[] { return [...this.sel[k]].sort((a, b) => a - b); }
  isSelected(k: DimKey, v: number): boolean { return this.sel[k].has(v); }
  hasFilter(k?: DimKey): boolean { return k ? this.sel[k].size > 0 : Object.values(this.sel).some((s) => s.size > 0); }
  /** Chips for the filter bar. */
  chips(): { key: DimKey; value: number; text: string }[] {
    return (Object.keys(this.sel) as DimKey[]).flatMap((k) =>
      this.selected(k).map((v) => ({ key: k, value: v, text: this.names[k][v] ?? String(v) })),
    );
  }

  // ---- writes ----
  toggle(k: DimKey, v: number): void { const s = this.sel[k]; if (s.has(v)) s.delete(v); else s.add(v); this.apply(k); }
  clear(k: DimKey): void { this.sel[k].clear(); this.apply(k); }
  reset(): void { (Object.keys(this.sel) as DimKey[]).forEach((k) => this.sel[k].clear()); this.refilter(); this.emit(); }
  subscribe(fn: () => void): void { this.subs.push(fn); }

  private apply(k: DimKey): void { this.refilterOne(k); this.writeUrl(); this.emit(); }
  private refilterOne(k: DimKey): void {
    const s = this.sel[k];
    if (s.size === 0) this.dims[k].filterAll();
    else this.dims[k].filterFunction((v) => s.has(v));
  }
  private refilter(): void { (Object.keys(this.sel) as DimKey[]).forEach((k) => this.refilterOne(k)); this.writeUrl(); }
  private emit(): void { this.subs.forEach((f) => f()); }

  // ---- URL state: ?month=2017-03,2017-04&cat=health_beauty&state=SP ----
  private readUrl(): void {
    const q = new URLSearchParams(location.search);
    (Object.keys(this.sel) as DimKey[]).forEach((k) => {
      for (const part of (q.get(URL_KEY[k]) ?? '').split(',')) {
        const v = this.names[k].indexOf(part);
        if (part && v >= 0) this.sel[k].add(v);
      }
      this.refilterOne(k);
    });
  }
  query(): string {
    const q = new URLSearchParams();
    (Object.keys(this.sel) as DimKey[]).forEach((k) => {
      if (this.sel[k].size) q.set(URL_KEY[k], this.selected(k).map((v) => this.names[k][v]).join(','));
    });
    const s = q.toString();
    return s ? `?${s}` : '';
  }
  private writeUrl(): void {
    history.replaceState(null, '', `${location.pathname}${this.query()}${location.hash}`);
    document.querySelectorAll<HTMLAnchorElement>('nav.switch a').forEach((a) => {
      const u = new URL(a.href, location.href); u.search = this.query(); a.href = u.pathname + u.search;
    });
  }
  syncLinks(): void { this.writeUrl(); }
}
