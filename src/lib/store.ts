// Cross-filter store: one crossfilter2 instance, one dimension per clickable field, URL state, subscribers.
import crossfilter from 'crossfilter2';
import type { Data } from './data';
import { DEFAULT_COMPARE, isCompareMode, scopeMonths, type CompareMode } from './compare';
import { DIST_EDGES, DIST_NAMES, HOUR_NAMES, LATENESS_NAMES, PRICE_EDGES, PRICE_NAMES, bandOf, latenessBand } from './bands';

export interface Acc {
  rev: number; fr: number; ord: number; dsum: number; dn: number; lsum: number; ln: number;
  rsum: number; rn: number; rep: number;
  /** Order items (rows), first or not. */
  it: number;
  /** Funnel (config/funnel.yml): orders approved, shipped, won, lost, still open; won orders with a review / rated 4-5. */
  won: number; lost: number; open: number; hn: number; hp: number;
  /**
   * 30-day funnel (DECISIONS #31), orders with a full window only. wn = orders tracked; wap, wsh, wwon = approved, shipped,
   * delivered within the window; wlost[i] / wopen[i] = orders that stopped before Approved (0), before Shipped (1) or before
   * Delivered (2) and were lost (canceled, unavailable) or still open at the end of the window; wlate = open ones delivered
   * after the window; young = orders left out because the data ends before their window does.
   */
  wn: number; wap: number; wsh: number; wwon: number; wlost: number[]; wopen: number[]; wlate: number; young: number;
}
export interface WinRow { w: number; n: number; ap: number; sh: number; won: number; lost: number; open: number; young: number }
export const zero = (): Acc => ({
  rev: 0, fr: 0, ord: 0, dsum: 0, dn: 0, lsum: 0, ln: 0, rsum: 0, rn: 0, rep: 0, it: 0,
  won: 0, lost: 0, open: 0, hn: 0, hp: 0,
  wn: 0, wap: 0, wsh: 0, wwon: 0, wlost: [0, 0, 0], wopen: [0, 0, 0], wlate: 0, young: 0,
});

export type DimKey = 'month' | 'cat' | 'state' | 'seller' | 'bucket' | 'late' | 'wday' | 'pay' | 'hour' | 'dist' | 'size' | 'pband' | 'inst' | 'lbl';
export const DIM_KEYS: DimKey[] = ['month', 'cat', 'state', 'seller', 'bucket', 'late', 'wday', 'pay', 'hour', 'dist', 'size', 'pband', 'inst', 'lbl'];
export const DIM_LABEL: Record<DimKey, string> = {
  month: 'Month', cat: 'Category', state: 'State', seller: 'Seller', bucket: 'Delivery time', late: 'Delivery', wday: 'Weekday',
  pay: 'Payment type', hour: 'Hour of day', dist: 'Distance', size: 'Product size', pband: 'Price band', inst: 'Instalments', lbl: 'Lateness',
};
/** Follow-up windows of the order funnel, in days after purchase (CP, DECISIONS #51). */
export const WINDOWS = [1, 2, 3, 7, 14, 21, 30];
/** Product size from package volume in cm3 (upper edges of Small and Medium; Large above). Approximate: Olist has no size class. */
export const SIZE_EDGES = [3000, 12000];
const SIZE_NAMES = ['Small', 'Medium', 'Large', 'No size data'];
/** Instalment buckets: upper edges of 1, 2 to 3, 4 to 6, 7 to 10; 11 or more above. */
const INST_EDGES = [1, 3, 6, 10];
const INST_NAMES = ['1', '2 to 3', '4 to 6', '7 to 10', '11 or more', 'No payment data'];
/** Delivery-time buckets in whole days from purchase (upper edges), plus orders with no delivery date. */
export const BUCKET_EDGES = [7, 14, 21, 28];
const BUCKET_NAMES = ['0 to 7 days', '8 to 14 days', '15 to 21 days', '22 to 28 days', '29+ days', 'No delivery date'];
const LATE_NAMES = ['On time', 'Late', 'No delivery date'];
const WDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Dimensions that exist only on an order's first item row: other rows drop out while one of them is filtered. */
export const ORDER_LEVEL: DimKey[] = ['bucket', 'late', 'pay', 'hour', 'inst', 'lbl'];

const URL_KEY: Record<DimKey, string> = {
  month: 'month', cat: 'cat', state: 'state', seller: 'seller', bucket: 'time', late: 'late', wday: 'day', pay: 'pay',
  hour: 'hour', dist: 'dist', size: 'size', pband: 'price', inst: 'inst', lbl: 'lateness',
};
/** Used only when an older meta.json has no `funnel` block (same names as config/funnel.yml). */
const DEFAULT_FUNNEL = {
  won: ['delivered'], lost: ['canceled', 'unavailable'], open: ['shipped', 'invoiced', 'processing', 'approved', 'created'],
};

/** Fields of one month in a `slices` table. */
export const LITE = 8;
export const L = { rev: 0, ord: 1, dsum: 2, dn: 3, lsum: 4, ln: 5, rsum: 6, rn: 7 } as const;

export class Store {
  readonly data: Data;
  readonly monthIdx: Int16Array; // month index per row, into meta.months.months
  /** Display names per dimension, indexed by the dimension's integer value. */
  readonly names: Record<DimKey, string[]>;
  private cf: crossfilter.Crossfilter<number>;
  private dims: Record<DimKey, crossfilter.Dimension<number, number>>;
  private val: Record<DimKey, (i: number) => number>;
  private sel = Object.fromEntries(DIM_KEYS.map((k) => [k, new Set<number>()])) as Record<DimKey, Set<number>>;
  private wonCode: boolean[] = [];
  private lostCode: boolean[] = [];
  private openCode: boolean[] = [];
  private stApproved = 1;
  private stShipped = 2;
  /** Active funnel window in days (one of WINDOWS); change it with setWindow. */
  windowDays = 30;
  private defaultWindow = 30;
  /** "All months" mode: no month scope at all (the funnel's month picker; URL `months=all`). */
  allMonths = false;
  private add: (a: Acc, i: number) => Acc;
  private rem: (a: Acc, i: number) => Acc;
  private dataEnd = 0;
  /** Compare mode for the change chips (not a filter; kept in the URL as `cmp`). */
  compare: CompareMode = DEFAULT_COMPARE;
  private scope = new Set<number>();
  private subs: (() => void)[] = [];
  private all: crossfilter.GroupAll<number, Acc>;
  private groups: Partial<Record<DimKey, crossfilter.Group<number, number, Acc>>> = {};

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
    const lk = data.meta.lookups;
    this.names = { month: months, cat: lk.cat, state: lk.state, seller: lk.seller, bucket: BUCKET_NAMES, late: LATE_NAMES, wday: WDAY_NAMES, pay: lk.pay ?? [],
      hour: HOUR_NAMES, dist: DIST_NAMES, size: SIZE_NAMES, pband: PRICE_NAMES, inst: INST_NAMES, lbl: LATENESS_NAMES };
    // Funnel outcome per status code (names come from config/funnel.yml via meta.json).
    const f = data.meta.funnel ?? DEFAULT_FUNNEL;
    this.wonCode = lk.status.map((n) => f.won.includes(n));
    this.lostCode = lk.status.map((n) => f.lost.includes(n));
    this.openCode = lk.status.map((n) => f.open.includes(n));
    this.stApproved = Math.max(0, lk.stage.indexOf('approved'));
    this.stShipped = Math.max(0, lk.stage.indexOf('shipped'));
    this.defaultWindow = WINDOWS.includes(data.meta.funnel?.window_days ?? 30) ? (data.meta.funnel?.window_days ?? 30) : 30;
    const urlWin = Number(new URLSearchParams(location.search).get('win'));
    this.windowDays = WINDOWS.includes(urlWin) ? urlWin : this.defaultWindow;
    this.dataEnd = data.meta.data_end ?? Math.max(...(c.day as number[]));
    const epochDow = (new Date(`${data.meta.epoch}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
    this.cf = crossfilter(Array.from({ length: data.n }, (_, i) => i));
    // Value of every dimension for a row. Order-level dimensions are -1 on rows that are not an order's first item.
    this.val = {
      month: (i) => this.monthIdx[i] as number,
      cat: (i) => c.cat[i] as number,
      state: (i) => c.state[i] as number,
      seller: (i) => c.seller[i] as number,
      wday: (i) => ((c.day[i] as number) + epochDow) % 7,
      bucket: (i) => {
        if (c.first[i] !== 1) return -1;
        const d = c.deliv[i];
        if (d == null) return BUCKET_NAMES.length - 1;
        const b = BUCKET_EDGES.findIndex((e) => d <= e);
        return b < 0 ? BUCKET_EDGES.length : b;
      },
      late: (i) => (c.first[i] !== 1 ? -1 : c.late[i] == null ? 2 : (c.late[i] as number)),
      pay: (i) => (c.first[i] !== 1 || c.pay?.[i] == null ? -1 : (c.pay[i] as number)),
      // Added for the Analyst Explorer (#48). Item-level: dist, size, pband. Order-level (first item row only): hour, inst, lbl.
      hour: (i) => (c.first[i] !== 1 || c.hour?.[i] == null ? -1 : (c.hour[i] as number)),
      dist: (i) => (c.dist?.[i] == null ? -1 : bandOf(c.dist[i] as number, DIST_EDGES)),
      // Instalments and size are the funnel's definitions (#51); distance, price band, hour and lateness are the Explorer's (#48).
      // Instalments are per order (first rows only); product size is per item row (an order counts under its first item's size).
      inst: (i) => {
        if (c.first[i] !== 1) return -1;
        const n = c.inst?.[i];
        if (n == null) return INST_NAMES.length - 1;
        const b = INST_EDGES.findIndex((e) => n <= e);
        return b < 0 ? INST_EDGES.length : b;
      },
      size: (i) => {
        const v = c.vol?.[i];
        if (v == null) return SIZE_NAMES.length - 1;
        const b = SIZE_EDGES.findIndex((e) => v <= e);
        return b < 0 ? SIZE_EDGES.length : b;
      },
      pband: (i) => bandOf((c.price[i] as number) / 100, PRICE_EDGES),
      lbl: (i) => (c.first[i] !== 1 ? -1 : latenessBand(c.late[i], c.deliv[i], c.est?.[i])),
    };
    // Every value is worked out once, up front: filtering and scanning then read an array instead of recomputing.
    for (const k of DIM_KEYS) {
      const f = this.val[k];
      const a = Int32Array.from({ length: data.n }, (_, i) => f(i));
      this.val[k] = (i) => a[i] as number;
    }
    this.dims = Object.fromEntries(DIM_KEYS.map((k) => [k, this.cf.dimension(this.val[k])])) as Record<DimKey, crossfilter.Dimension<number, number>>;
    const add = (a: Acc, i: number): Acc => this.step(a, i, 1);
    const rem = (a: Acc, i: number): Acc => this.step(a, i, -1);
    this.add = add; this.rem = rem;
    this.all = this.cf.groupAll<Acc>().reduce(add, rem, zero);
    this.readUrl();
  }

  /**
   * One order's place in the funnel for a window of `w` days (DECISIONS #31, #46). `young`: the data ends before the window does, so the
   * order is left out. r1, r2, r3: approved, shipped, delivered inside the window (nested). `stop`: the step it stopped before (0 to 2).
   * Approval and shipping days come from `appr` and `ship` (absent in older builds: then reaching the stage counts).
   */
  private follow(i: number, w: number): { young: boolean; r1: boolean; r2: boolean; r3: boolean; stop: number; lost: boolean; late: boolean } {
    const c = this.data.cols;
    const st = c.status[i] as number, sg = c.stage[i] as number;
    const won = this.wonCode[st] === true;
    if ((c.day[i] as number) + w > this.dataEnd) return { young: true, r1: false, r2: false, r3: false, stop: 0, lost: false, late: false };
    const ad = c.appr ? c.appr[i] : sg >= this.stApproved ? 0 : null;
    const sd = c.ship ? c.ship[i] : sg >= this.stShipped || won ? 0 : null;
    const dd = c.deliv[i];
    const r1 = ad != null && ad <= w;
    const r2 = r1 && ((sd != null && sd <= w) || (won && dd != null && dd <= w));
    const r3 = r2 && won && (dd == null || dd <= w);
    return { young: false, r1, r2, r3, stop: !r1 ? 0 : !r2 ? 1 : 2, lost: this.lostCode[st] === true, late: won && !r3 };
  }

  private window30(a: Acc, i: number, s: 1 | -1): void {
    const f = this.follow(i, this.windowDays);
    if (f.young) { a.young += s; return; }
    a.wn += s;
    if (f.r1) a.wap += s;
    if (f.r2) a.wsh += s;
    if (f.r3) { a.wwon += s; return; }
    if (f.lost) (a.wlost[f.stop] as number) += s;
    else { (a.wopen[f.stop] as number) += s; if (f.late) a.wlate += s; }
  }

  /** The funnel for every window at once, under the current filters (one pass over the filtered rows; used by the window table). */
  funnelByWindow(): WinRow[] {
    const c = this.data.cols;
    const rows: WinRow[] = WINDOWS.map((w) => ({ w, n: 0, ap: 0, sh: 0, won: 0, lost: 0, open: 0, young: 0 }));
    for (const i of this.cf.allFiltered()) {
      if (c.first[i] !== 1) continue;
      for (const r of rows) {
        const f = this.follow(i, r.w);
        if (f.young) { r.young++; continue; }
        r.n++;
        if (f.r1) r.ap++;
        if (f.r2) r.sh++;
        if (f.r3) r.won++; else if (f.lost) r.lost++; else r.open++;
      }
    }
    return rows;
  }

  /** Switch the funnel window and recompute every accumulator (crossfilter re-runs the reducers). */
  setWindow(w: number): void {
    if (!WINDOWS.includes(w) || w === this.windowDays) return;
    this.windowDays = w;
    this.all.reduce(this.add, this.rem, zero);
    for (const g of Object.values(this.groups)) g.reduce(this.add, this.rem, zero);
    this.writeUrl();
    this.emit();
  }

  /** "All months" (true) clears the month scope entirely; picking or clicking a month turns it off. */
  setAllMonths(on: boolean): void {
    this.allMonths = on;
    if (on) this.sel.month.clear();
    this.apply('month');
  }

  private step(a: Acc, i: number, s: 1 | -1): Acc {
    const c = this.data.cols;
    a.it += s;
    a.rev += s * (c.price[i] as number);
    a.fr += s * (c.freight[i] as number);
    if (c.first[i] === 1) {
      a.ord += s;
      const d = c.deliv[i], l = c.late[i], r = c.review[i];
      if (d != null) { a.dsum += s * d; a.dn += s; }
      if (l != null) { a.lsum += s * l; a.ln += s; }
      if (r != null) { a.rsum += s * r; a.rn += s; }
      if (c.repeat?.[i] === 1) a.rep += s;
      const st = c.status[i] as number;
      const won = this.wonCode[st] === true;
      if (won) {
        a.won += s;
        if (r != null) { a.hn += s; if (r >= 4) a.hp += s; }
      } else if (this.lostCode[st]) a.lost += s;
      else if (this.openCode[st]) a.open += s;
      this.window30(a, i, s);
    }
    return a;
  }

  // ---- reads ----
  /** One row's value in a dimension (-1: the row has none, for order-level dimensions on later item rows). */
  valueOf(k: DimKey, i: number): number { return this.val[k](i); }
  total(): Acc { return this.all.value(); }
  /** Per-value accumulators for one dimension, ignoring that dimension's own filter (crossfilter semantics). */
  byValue(k: DimKey): Map<number, Acc> {
    // Groups are made on first use: a dimension nobody reads as a group costs nothing on each filter change.
    const g = (this.groups[k] ??= this.dims[k].group<number, Acc>().reduce(this.add, this.rem, zero));
    return new Map(g.all().map((e) => [e.key, e.value]));
  }
  /**
   * Calls `fn` for every row that passes all filters except those on the dimensions named in `except` (crossfilter's
   * "ignore my own filter" rule, for charts that need measures the accumulator does not hold). The month filter is the
   * compare scope. Order-level dimensions fail on rows that are not an order's first item, as in the groups.
   */
  scan(except: DimKey[], fn: (i: number) => void): void {
    const active = DIM_KEYS.filter((k) => !except.includes(k) && (k === 'month' ? this.scope : this.sel[k]).size > 0);
    const sets = active.map((k) => (k === 'month' ? this.scope : this.sel[k]));
    const fns = active.map((k) => this.val[k]);
    outer: for (let i = 0; i < this.data.n; i++) {
      for (let j = 0; j < fns.length; j++) if (!(sets[j] as Set<number>).has((fns[j] as (i: number) => number)(i))) continue outer;
      fn(i);
    }
  }
  /**
   * Light per-value, per-month totals for the Executive summary: for each dimension in `bys`, a table value -> Float64Array with
   * LITE fields per month index. Every filter applies except the month filter (the caller names the months) and the
   * dimension's own filter, as in crossfilter groups. One pass over the rows of the named months.
   */
  slices(bys: DimKey[], months: number[]): Map<DimKey, Map<number, Float64Array>> {
    const want = new Set(months);
    const nm = this.names.month.length;
    const c = this.data.cols;
    const active = DIM_KEYS.filter((k) => k !== 'month' && this.sel[k].size > 0);
    const out = new Map<DimKey, Map<number, Float64Array>>(bys.map((b) => [b, new Map()]));
    for (let i = 0; i < this.data.n; i++) {
      const m = this.monthIdx[i] as number;
      if (!want.has(m)) continue;
      // Which active filters does this row fail? Two or more: it counts nowhere; one: only in that dimension's own table.
      let failed: DimKey | null = null, fails = 0;
      for (const k of active) if (!this.sel[k].has(this.val[k](i))) { fails++; failed = k; if (fails > 1) break; }
      if (fails > 1) continue;
      const first = c.first[i] === 1;
      for (const b of bys) {
        if (fails === 1 && failed !== b) continue;
        const v = this.val[b](i);
        if (v < 0) continue;
        const t = out.get(b) as Map<number, Float64Array>;
        let a = t.get(v);
        if (!a) { a = new Float64Array(nm * LITE); t.set(v, a); }
        const o = m * LITE;
        (a[o + L.rev] as number) += c.price[i] as number;
        if (first) {
          (a[o + L.ord] as number) += 1;
          const d = c.deliv[i], l = c.late[i], r = c.review[i];
          if (d != null) { (a[o + L.dsum] as number) += d; (a[o + L.dn] as number) += 1; }
          if (l != null) { (a[o + L.lsum] as number) += l; (a[o + L.ln] as number) += 1; }
          if (r != null) { (a[o + L.rsum] as number) += r; (a[o + L.rn] as number) += 1; }
        }
      }
    }
    return out;
  }
  selected(k: DimKey): number[] { return [...this.sel[k]].sort((a, b) => a - b); }
  isSelected(k: DimKey, v: number): boolean { return this.sel[k].has(v); }
  /** Months every chart is scoped to: the clicked months, else the compare mode's current period (#42). */
  monthScope(): Set<number> { return this.scope; }
  inScope(k: DimKey, v: number): boolean { return k === 'month' ? this.scope.has(v) : this.sel[k].has(v); }
  hasFilter(k?: DimKey): boolean { return k ? this.sel[k].size > 0 : Object.values(this.sel).some((s) => s.size > 0); }
  /** True while a delivery-time or on-time filter is on: revenue then counts each order's first item only. */
  orderLevelFilter(): boolean { return ORDER_LEVEL.some((k) => this.sel[k].size > 0); }
  /** Chips for the filter bar. */
  chips(): { key: DimKey; value: number; text: string }[] {
    return DIM_KEYS.flatMap((k) =>
      this.selected(k).map((v) => ({ key: k, value: v, text: this.names[k][v] ?? String(v) })),
    );
  }

  // ---- writes ----
  toggle(k: DimKey, v: number): void { if (k === 'month') this.allMonths = false; const s = this.sel[k]; if (s.has(v)) s.delete(v); else s.add(v); this.apply(k); }
  /** Make `v` the only selected value of a dimension (null: clear it), with one redraw. Used by the dropdowns. */
  pick(k: DimKey, v: number | null): void {
    if (k === 'month') this.allMonths = false;
    this.sel[k].clear();
    if (v !== null) this.sel[k].add(v);
    this.apply(k);
  }
  /** Toggles several values at once with one redraw (a heat-map cell sets a weekday and an hour together). */
  toggleMany(list: [DimKey, number][]): void {
    for (const [k, v] of list) { const s = this.sel[k]; if (s.has(v)) s.delete(v); else s.add(v); this.refilterOne(k); }
    this.writeUrl(); this.emit();
  }
  clear(k: DimKey): void { if (k === 'month') this.allMonths = false; this.sel[k].clear(); this.apply(k); }
  reset(): void { this.allMonths = false; DIM_KEYS.forEach((k) => this.sel[k].clear()); this.refilter(); this.emit(); }
  subscribe(fn: () => void): void { this.subs.push(fn); }
  setCompare(m: CompareMode): void { this.compare = m; this.refilterOne('month'); this.writeUrl(); this.emit(); }

  private apply(k: DimKey): void { this.refilterOne(k); this.writeUrl(); this.emit(); }
  private refilterOne(k: DimKey): void {
    if (k === 'month') this.scope = scopeMonths(this, this.compare);
    const s = k === 'month' ? this.scope : this.sel[k];
    if (s.size === 0) this.dims[k].filterAll();
    else this.dims[k].filterFunction((v) => s.has(v));
  }
  private refilter(): void { DIM_KEYS.forEach((k) => this.refilterOne(k)); this.writeUrl(); }
  private emit(): void { this.subs.forEach((f) => f()); }

  // ---- URL state: ?month=2017-03,2017-04&cat=health_beauty&state=SP ----
  private readUrl(): void {
    const q = new URLSearchParams(location.search);
    const cmp = q.get('cmp');
    if (isCompareMode(cmp)) this.compare = cmp;
    this.allMonths = q.get('months') === 'all' && !q.get('month');
    DIM_KEYS.forEach((k) => {
      for (const part of (q.get(URL_KEY[k]) ?? '').split(',')) {
        const v = this.names[k].indexOf(part);
        if (part && v >= 0) this.sel[k].add(v);
      }
      this.refilterOne(k);
    });
  }
  query(): string {
    const q = new URLSearchParams();
    DIM_KEYS.forEach((k) => {
      if (this.sel[k].size) q.set(URL_KEY[k], this.selected(k).map((v) => this.names[k][v]).join(','));
    });
    if (this.compare !== DEFAULT_COMPARE) q.set('cmp', this.compare);
    if (this.allMonths) q.set('months', 'all');
    if (this.windowDays !== this.defaultWindow) q.set('win', String(this.windowDays));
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
  /** Redraw subscribers without changing any filter (used by page-level controls such as the measure switch). */
  refresh(): void { this.emit(); }
}
