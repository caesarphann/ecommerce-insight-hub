// Analyst Explorer, layout C (Milestone 4, DECISIONS #48): scorecards, filters across the top, a category variance table and
// linked charts. Everything is read from the cross-filter store, so every click filters the whole board.
import { catLabel, int, money, monthLabel, tipHtml } from '../lib/format';
import { barView, css, mount, palette, type EOption, type Row } from '../lib/charts';
import { TILES } from '../lib/metrics';
import { $, startPage } from '../lib/page';
import { makeTiles } from '../lib/tiles';
import { DIM_LABEL, L, LITE, type DimKey, type Store } from '../lib/store';
import { compared, shiftMonth, span, sumAcc } from '../lib/compare';
import { INST_EDGES, INST_NAMES, LATENESS_NAMES, PRICE_NAMES, bandOf, cohortGrid, cumulativeShare, pctChange } from '../lib/bands';

const FILTER_DIMS: DimKey[] = ['cat', 'state', 'seller', 'pay', 'dist', 'size'];
const MIN_ORDERS = 20; // a rate under this many orders is too noisy to plot
const MIN_REVIEWS = 10;
const TOP_CATS = 10;
const REVIEW_GOOD = 4.2, REVIEW_BAD = 4.0; // bubble colours
const LATE_GAP_PP = 2; // seller bubble colour: late rate this far from the average of the sellers shown
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const signed = (v: number, d: number, unit: string): string => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}${unit}`;

interface Snap { rev: number; ord: number; late: number | null; ln: number; review: number | null; rn: number }
/** Fields of a `store.slices` row for the given months. */
function snap(a: Float64Array | undefined, ms: number[]): Snap {
  const s = (f: number): number => ms.reduce((t, m) => t + (a?.[m * LITE + f] ?? 0), 0);
  const ln = s(L.ln), rn = s(L.rn);
  return { rev: s(L.rev), ord: s(L.ord), late: ln ? s(L.lsum) / ln : null, ln, review: rn ? s(L.rsum) / rn : null, rn };
}
/** Heat-map tint for a change cell: green when it improved, red when it declined, stronger with size (`full` = the change that gets full strength). */
function tint(delta: number | null, lowerBetter: boolean, full: number): string {
  if (delta === null || Math.abs(delta) < 1e-9) return '';
  const good = lowerBetter ? delta < 0 : delta > 0;
  const a = Math.round(10 + Math.min(1, Math.abs(delta) / full) * 38);
  return ` style="background:color-mix(in srgb,var(${good ? '--good' : '--crit'}) ${a}%,transparent)"`;
}

interface Bubble { name: string; x: number; y: number; size: number; color: string; faded: boolean; tip: string }
/** One bubble chart: a point per row, size and colour set by the caller. Clicking a bubble is wired by the caller (data index = row index). */
function bubbleOption(p: ReturnType<typeof palette>, axis: Record<string, unknown>, tip: Record<string, unknown>,
  o: { xName: string; yName: string; xFmt: (v: number) => string; yFmt: (v: number) => string; pts: Bubble[] }): EOption {
  return {
    animation: false, grid: { left: 58, right: 24, top: 16, bottom: 46 },
    tooltip: { trigger: 'item', ...tip, formatter: (a: unknown) => (a as { data?: { tip?: string } }).data?.tip ?? '' },
    xAxis: { type: 'value', scale: true, ...axis, name: o.xName, nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: p.mut }, axisLabel: { color: p.mut, formatter: (v: number) => o.xFmt(v) } },
    yAxis: { type: 'value', scale: true, ...axis, splitLine: { lineStyle: { color: p.line } }, name: o.yName, nameLocation: 'middle', nameGap: 38, nameTextStyle: { color: p.mut }, axisLabel: { color: p.mut, formatter: (v: number) => o.yFmt(v) } },
    series: [{
      type: 'scatter', z: 2, labelLayout: { hideOverlap: true },
      label: { show: true, formatter: '{b}', position: 'top', color: p.mut, fontSize: 11 },
      data: o.pts.map((q) => ({ name: q.name, value: [q.x, q.y], symbolSize: q.size, tip: q.tip, itemStyle: { color: q.color, opacity: q.faded ? 0.22 : 0.8 } })),
    }],
  } as EOption;
}

void startPage(['var', 'month', 'movers', 'inst', 'pareto', 'bcat', 'bstate', 'bseller', 'heat', 'late', 'price', 'repeat'], (store: Store) => {
  const meta = store.data.meta;
  const cols = store.data.cols;
  const months = meta.months.months;
  const partial = meta.months.partial;
  const tiles = makeTiles(store, TILES);
  const idxOf = (ym: string): number => months.indexOf(ym);
  const winIdx = months.map((_, i) => i).filter((i) => !partial[i]);
  const last12 = winIdx.slice(-12); // month charts show the latest 12 full months (CP, #47)
  const lastFull = winIdx[winIdx.length - 1] ?? months.length - 1;
  const short = (i: number): string => { const ym = months[i] ?? ''; return `${MON[Number(ym.slice(5, 7)) - 1] ?? ''} ${ym.slice(2, 4)}`; };
  const label = (k: DimKey, c: number): string => {
    const n = store.names[k][c] ?? String(c);
    return k === 'cat' || k === 'pay' ? catLabel(n) : n;
  };
  const epochDow = (new Date(`${meta.epoch}T00:00:00Z`).getUTCDay() + 6) % 7; // weekday of day 0, Monday = 0
  const otherSeller = meta.lookups.seller.length - 1; // the last seller entry is "Other sellers"
  const has = (c: keyof typeof cols): boolean => cols[c] !== undefined;

  // ---- filter dropdowns: one checkbox list per dimension, built once, ticked from the store on every redraw ----
  const shown = FILTER_DIMS.filter((k) => (k !== 'pay' || has('pay')) && (k !== 'dist' || has('dist')) && (k !== 'size' || has('vol')));
  $('dds').innerHTML = shown.map((k) => `<details class="dd" data-k="${k}"><summary>${DIM_LABEL[k]}<span class="cnt"></span></summary><div class="ddl">`
    + store.names[k].map((_, c) => `<label><input type="checkbox" data-c="${c}"> ${esc(label(k, c))}</label>`).join('') + '</div></details>').join('');
  $('dds').addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const k = (input.closest('details') as HTMLElement).dataset.k as DimKey;
    store.toggle(k, Number(input.dataset.c));
  });
  document.addEventListener('click', (e) => {
    document.querySelectorAll<HTMLDetailsElement>('#dds details[open]').forEach((d) => { if (!d.contains(e.target as Node)) d.open = false; });
  });
  function syncDropdowns(): void {
    document.querySelectorAll<HTMLElement>('#dds details').forEach((d) => {
      const k = d.dataset.k as DimKey;
      d.querySelectorAll<HTMLInputElement>('input').forEach((i) => { i.checked = store.isSelected(k, Number(i.dataset.c)); });
      const n = store.selected(k).length;
      (d.querySelector('.cnt') as HTMLElement).textContent = n ? ` (${n})` : '';
      d.classList.toggle('on', n > 0);
    });
  }
  $('copy').addEventListener('click', () => {
    const done = (msg: string) => { $('copy-msg').textContent = msg; setTimeout(() => { $('copy-msg').textContent = ''; }, 2500); };
    void (navigator.clipboard?.writeText(location.href).then(() => done('Link copied.'), () => done('Could not copy: copy the address bar.')) ?? done('Could not copy: copy the address bar.'));
  });

  // ---- charts ----
  const monthView = barView($('c-month'), store, 'month');
  const moversChart = mount($('c-movers'));
  const instView = barView($('c-inst'), store, 'inst');
  const paretoView = barView($('c-pareto'), store, 'seller');
  const bcat = mount($('c-bcat'));
  const bstate = mount($('c-bstate'));
  const bseller = mount($('c-bseller'));
  const heat = mount($('c-heat'));
  const lateView = barView($('c-late'), store, 'lbl');
  const priceView = barView($('c-price'), store, 'pband');
  let moverRows: { code: number }[] = [];
  let catBubbles: { code: number }[] = [];
  let stateBubbles: { code: number }[] = [];
  let sellerBubbles: { code: number }[] = [];
  moversChart.on('click', (p) => { const r = moverRows[(p as { dataIndex: number }).dataIndex]; if (r) store.toggle('state', r.code); });
  bcat.on('click', (p) => { const r = catBubbles[(p as { dataIndex: number }).dataIndex]; if (r && r.code >= 0) store.toggle('cat', r.code); });
  bstate.on('click', (p) => { const d = p as { seriesType: string; dataIndex: number }; const r = stateBubbles[d.dataIndex]; if (d.seriesType === 'scatter' && r) store.toggle('state', r.code); });
  bseller.on('click', (p) => { const r = sellerBubbles[(p as { dataIndex: number }).dataIndex]; if (r) store.toggle('seller', r.code); });
  heat.on('click', (p) => {
    const v = (p as { value?: number[] }).value;
    if (!v) return;
    const h = v[0] as number, d = v[1] as number;
    const both = store.isSelected('wday', d) && store.isSelected('hour', h);
    store.toggleMany(both ? [['wday', d], ['hour', h]] : [...(store.isSelected('wday', d) ? [] : [['wday', d] as [DimKey, number]]), ...(store.isSelected('hour', h) ? [] : [['hour', h] as [DimKey, number]])]);
  });
  $('c-var').addEventListener('click', (e) => {
    const tr = (e.target as HTMLElement).closest('tr[data-c]') as HTMLElement | null;
    if (tr) store.toggle('cat', Number(tr.dataset.c));
  });
  $('c-repeat').addEventListener('click', (e) => {
    const tr = (e.target as HTMLElement).closest('tr[data-m]') as HTMLElement | null;
    if (tr) store.toggle('month', Number(tr.dataset.m));
  });

  /** Replaces a chart with a message when its data column is missing from the file (older build). */
  const missing = (id: string, text: string | null): boolean => {
    const e = $(`e-${id}`);
    if (text !== null) { e.textContent = text; e.hidden = false; $(`c-${id}`).style.visibility = 'hidden'; }
    else e.textContent = 'No orders match these filters.';
    return text !== null;
  };
  const rebuild = 'This data file lacks the columns for this chart. Rebuild it with "python -m etl build --kaggle".';

  return (empty) => {
    tiles();
    syncDropdowns();
    if (empty) return;
    const p = palette();
    const axis = { axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.mut }, splitLine: { lineStyle: { color: p.line } } };
    const tip = { backgroundColor: p.card, borderColor: p.line, textStyle: { color: p.ink }, confine: true };
    const sty = { animation: false };
    const good = css('--good'), crit = css('--crit');

    // ---- periods: the compare mode's current and earlier period (#40, #42) ----
    const cmp = compared(store, store.compare);
    const cur = cmp.p.cur, prevYms = cmp.p.prev;
    const k = Math.max(1, cur.length);
    const otherYms = store.compare === 'yoy' ? cur.map((m) => shiftMonth(m, -k)) : cur.map((m) => shiftMonth(m, -12));
    const otherLabel = span(otherYms);
    const ix = (yms: string[]): number[] => yms.map(idxOf).filter((i) => i >= 0);
    const curIx = ix(cur), prevIx = ix(prevYms), otherIx = ix(otherYms);
    const sl = store.slices(['cat', 'state', 'seller'], [...new Set([...curIx, ...prevIx, ...otherIx])]);
    const tag = store.compare === 'mom' ? 'MoM' : store.compare === 'yoy' ? 'YoY' : store.compare === 'ytd' ? 'YTD' : 'prior';
    const otherTag = store.compare === 'yoy' ? 'MoM' : 'YoY';

    // 1. Variance table by category.
    $('var-title').textContent = `Variance by category: ${cmp.p.curLabel} against ${cmp.p.prevLabel}`;
    {
      const rows = [...(sl.get('cat') ?? [])].map(([c, a]) => ({ c, cur: snap(a, curIx), prev: snap(a, prevIx), other: snap(a, otherIx) }))
        .filter((r) => r.cur.rev > 0 || store.isSelected('cat', r.c)).sort((a, b) => b.cur.rev - a.cur.rev);
      const top = rows.slice(0, TOP_CATS);
      for (const r of rows.slice(TOP_CATS)) if (store.isSelected('cat', r.c)) top.push(r);
      const tot = (pick: (r: (typeof rows)[number]) => Snap): Snap => {
        const t = { rev: 0, ord: 0, lsum: 0, ln: 0, rsum: 0, rn: 0 };
        for (const r of rows) { const s = pick(r); t.rev += s.rev; t.ord += s.ord; t.lsum += (s.late ?? 0) * s.ln; t.ln += s.ln; t.rsum += (s.review ?? 0) * s.rn; t.rn += s.rn; }
        return { rev: t.rev, ord: t.ord, late: t.ln ? t.lsum / t.ln : null, ln: t.ln, review: t.rn ? t.rsum / t.rn : null, rn: t.rn };
      };
      const line = (name: string, c: number | null, s: Snap, pv: Snap, ot: Snap, tr: string): string => {
        const rc = pctChange(s.rev, pv.rev), ro = pctChange(s.rev, ot.rev), oc = pctChange(s.ord, pv.ord);
        const lc = s.late !== null && pv.late !== null ? (s.late - pv.late) * 100 : null;
        const vc = s.review !== null && pv.review !== null ? s.review - pv.review : null;
        const cell = (v: number | null, d: number, unit: string, lowerBetter: boolean, full: number): string =>
          `<td class="num"${tint(v, lowerBetter, full)}>${v === null ? '–' : signed(v, d, unit)}</td>`;
        return `<tr${c === null ? '' : ` data-c="${c}"`}${c !== null && store.isSelected('cat', c) ? ' class="on"' : ''}${tr}><td>${esc(name)}</td><td class="num">${money(s.rev / 100, true)}</td>`
          + cell(rc, 0, '%', false, 50) + cell(ro, 0, '%', false, 50) + cell(oc, 0, '%', false, 50)
          + `<td class="num"${tint(lc, true, 3)}>${s.late === null ? '–' : `${(s.late * 100).toFixed(1)}%`}${lc === null ? '' : ` <small>(${signed(lc, 1, ' pp')})</small>`}</td>`
          + `<td class="num"${tint(vc, false, 0.2)}>${s.review === null ? '–' : s.review.toFixed(2)}${vc === null ? '' : ` <small>(${signed(vc, 2, '')})</small>`}</td></tr>`;
      };
      $('c-var').innerHTML = `<table class="xtbl vtbl"><thead><tr><th>Category</th><th class="num">Revenue</th><th class="num">vs ${esc(cmp.p.prevLabel)}<small>${tag}</small></th><th class="num">vs ${esc(otherLabel)}<small>${otherTag}</small></th><th class="num">Orders<small>vs ${tag}</small></th><th class="num">Late rate<small>vs ${tag}</small></th><th class="num">Avg review<small>vs ${tag}</small></th></tr></thead><tbody>`
        + top.map((r) => line(catLabel(store.names.cat[r.c] ?? ''), r.c, r.cur, r.prev, r.other, '')).join('')
        + `</tbody><tfoot>${line('All categories', null, tot((r) => r.cur), tot((r) => r.prev), tot((r) => r.other), '')}</tfoot></table>`;
    }

    // 2. Revenue by month, latest 12, with the late rate.
    {
      const by = store.byValue('month');
      const rows = last12.map((i): Row => {
        const a = by.get(i);
        return { code: i, label: short(i), value: a ? a.rev / 100 : null,
          tip: tipHtml(monthLabel(months[i] ?? ''), [`Revenue ${money((a?.rev ?? 0) / 100)}`, `Orders ${int(a?.ord ?? 0)}`, `Late rate ${a && a.ln ? `${((a.lsum / a.ln) * 100).toFixed(1)}%` : '–'}`]) };
      });
      monthView.draw(rows, { fmt: (v) => money(v, true), rotate: 45, bottom: 56, left: 64,
        line: { name: 'Late rate', data: last12.map((i) => { const a = by.get(i); return a && a.ln ? Number(((a.lsum / a.ln) * 100).toFixed(1)) : null; }), fmt: (v) => `${v.toFixed(0)}%`, min: 0 } });
    }

    // 3. Top movers: states, revenue change against the comparison period.
    {
      const st = [...(sl.get('state') ?? [])].map(([c, a]) => ({ c, cur: snap(a, curIx), prev: snap(a, prevIx) }));
      const prevTotal = st.reduce((t, r) => t + r.prev.rev, 0);
      const ranked = st.filter((r) => r.prev.rev > 0 && r.prev.rev >= prevTotal * 0.01)
        .map((r) => ({ code: r.c, name: store.names.state[r.c] ?? '', change: pctChange(r.cur.rev, r.prev.rev) ?? 0, cur: r.cur.rev, prev: r.prev.rev }))
        .sort((a, b) => b.change - a.change);
      const rows = ranked.length > 10 ? [...ranked.slice(0, 5), ...ranked.slice(-5)] : ranked;
      moverRows = rows;
      const any = store.hasFilter('state');
      moversChart.setOption({
        ...sty, grid: { left: 40, right: 64, top: 8, bottom: 22 },
        tooltip: { trigger: 'item', ...tip, formatter: (a: unknown) => {
          const r = rows[(a as { dataIndex: number }).dataIndex];
          return r ? tipHtml(r.name, [`${cmp.p.curLabel} ${money(r.cur / 100, true)}`, `${cmp.p.prevLabel} ${money(r.prev / 100, true)}`, `Change ${signed(r.change, 1, '%')}`]) : '';
        } },
        xAxis: { type: 'value', ...axis, axisLabel: { color: p.mut, formatter: (v: number) => `${v}%` } },
        yAxis: { type: 'category', data: rows.map((r) => r.name), inverse: true, ...axis, splitLine: { show: false }, axisLabel: { color: p.mut, interval: 0 }, axisLine: { show: false }, axisTick: { show: false } },
        series: [{ type: 'bar', data: rows.map((r) => ({ value: Number(r.change.toFixed(1)), itemStyle: { color: r.change >= 0 ? good : crit, opacity: !any || store.isSelected('state', r.code) ? 1 : 0.3 } })),
          label: { show: true, position: 'right', color: p.mut, formatter: (a: { value: number }) => signed(a.value, 0, '%') } }],
      } as EOption, true);
    }

    // 4. Instalments vs order value: average amount paid per order, by instalment band.
    if (!missing('inst', has('inst') && has('paid') ? null : rebuild)) {
      const n = INST_NAMES.map(() => ({ ord: 0, paid: 0 }));
      let all = 0;
      store.scan(['inst'], (i) => {
        if (cols.first[i] !== 1 || cols.inst?.[i] == null || cols.paid?.[i] == null) return;
        const b = bandOf(cols.inst[i] as number, INST_EDGES);
        (n[b] as { ord: number; paid: number }).ord++; (n[b] as { ord: number; paid: number }).paid += cols.paid[i] as number; all++;
      });
      const rows = INST_NAMES.map((name, c): Row => {
        const a = n[c] as { ord: number; paid: number };
        const v = a.ord ? a.paid / 100 / a.ord : null;
        return { code: c, label: name, value: v, tip: tipHtml(name, [`Avg paid per order ${v === null ? '–' : money(v)}`, `Orders ${int(a.ord)} (${all ? ((a.ord / all) * 100).toFixed(1) : '0'}% of orders in view)`]) };
      });
      instView.draw(rows, { fmt: (v) => money(v, true), rotate: 30, bottom: 44 });
    }

    // 5. Seller concentration (Pareto).
    {
      const bys = store.byValue('seller');
      const all = [...bys.values()].reduce((t, a) => t + a.rev, 0);
      const named = [...bys].filter(([c, a]) => c !== otherSeller && a.rev > 0).sort((a, b) => b[1].rev - a[1].rev);
      const cum = cumulativeShare(named.map(([, a]) => a.rev), all);
      const rows = named.map(([c, a], n): Row => ({ code: c, label: (store.names.seller[c] ?? '').replace('Seller ', 'S'), value: a.rev / 100,
        tip: tipHtml(store.names.seller[c] ?? '', [`Revenue ${money(a.rev / 100)} (${all ? ((a.rev / all) * 100).toFixed(1) : '0'}% of all)`, `Running share ${(cum[n] ?? 0).toFixed(1)}%`, `Orders ${int(a.ord)}`]) }));
      paretoView.draw(rows, { fmt: (v) => money(v, true), left: 64, rotate: 45, bottom: 40, line: { name: 'Running share', data: cum.map((v) => Number(v.toFixed(1))), fmt: (v) => `${v.toFixed(0)}%`, min: 0, max: 100 } });
    }

    // 6. Category bubbles: top 10 by revenue plus one "All others" bubble.
    {
      const by = store.byValue('cat');
      const list = [...by].filter(([, a]) => a.rev > 0).sort((a, b) => b[1].rev - a[1].rev);
      const total = list.reduce((t, [, a]) => t + a.rev, 0);
      const topList = list.slice(0, TOP_CATS);
      const rest = sumAcc(list.slice(TOP_CATS).map(([, a]) => a));
      const items = [...topList.map(([c, a]) => ({ code: c, name: catLabel(store.names.cat[c] ?? ''), a })), ...(rest.rev > 0 ? [{ code: -1, name: 'All others', a: rest }] : [])]
        .filter((r) => r.a.ln >= MIN_ORDERS || store.isSelected('cat', r.code));
      catBubbles = items;
      const maxShare = Math.max(...items.map((r) => r.a.rev / (total || 1)), 0.0001);
      const any = store.hasFilter('cat');
      bcat.setOption(bubbleOption(p, axis, tip, {
        xName: 'Revenue', yName: 'Late delivery rate', xFmt: (v) => money(v, true), yFmt: (v) => `${v.toFixed(0)}%`,
        pts: items.map((r) => {
          const review = r.a.rn ? r.a.rsum / r.a.rn : null;
          const share = (r.a.rev / (total || 1)) * 100;
          return { name: r.name, x: r.a.rev / 100, y: r.a.ln ? (r.a.lsum / r.a.ln) * 100 : 0, size: 10 + Math.sqrt(share / 100 / maxShare) * 42,
            color: r.code < 0 ? p.line : review === null ? p.mut : review >= REVIEW_GOOD ? good : review < REVIEW_BAD ? crit : p.s1,
            faded: any && !store.isSelected('cat', r.code),
            tip: tipHtml(r.name, [`Revenue ${money(r.a.rev / 100)} (${share.toFixed(1)}% of total)`, `Late rate ${r.a.ln ? `${((r.a.lsum / r.a.ln) * 100).toFixed(1)}%` : '–'}`, `Avg review ${review === null ? '–' : review.toFixed(2)}`, `Orders ${int(r.a.ord)}`]) };
        }),
      }), true);
    }

    // 7. State bubbles: average distance x average delivery days, size = orders.
    if (!missing('bstate', has('dist') ? null : rebuild)) {
      const ns = store.names.state.length;
      const t = Array.from({ length: ns }, () => ({ ord: 0, dsum: 0, dn: 0, tsum: 0, tn: 0, rsum: 0, rn: 0 }));
      store.scan(['state'], (i) => {
        if (cols.first[i] !== 1) return;
        const a = t[cols.state[i] as number];
        if (!a) return;
        a.ord++;
        const dist = cols.dist?.[i], dv = cols.deliv[i], r = cols.review[i];
        if (dist != null && dv != null) { a.dsum += dist; a.dn++; a.tsum += dv; a.tn++; }
        if (r != null) { a.rsum += r; a.rn++; }
      });
      const items = t.map((a, c) => ({ code: c, a })).filter(({ a, code }) => (a.dn >= MIN_ORDERS && a.ord >= MIN_ORDERS) || (a.dn > 0 && store.isSelected('state', code)));
      stateBubbles = items;
      const maxOrd = Math.max(...items.map(({ a }) => a.ord), 1);
      const any = store.hasFilter('state');
      const pts = items.map(({ code, a }) => {
        const review = a.rn ? a.rsum / a.rn : null;
        const name = store.names.state[code] ?? '';
        return { name, x: a.dsum / a.dn, y: a.tsum / a.tn, w: a.ord, size: 10 + Math.sqrt(a.ord / maxOrd) * 40,
          color: review === null ? p.mut : review >= REVIEW_GOOD ? good : review < REVIEW_BAD ? crit : p.s1, faded: any && !store.isSelected('state', code),
          tip: tipHtml(name, [`Avg distance ${a.dsum / a.dn >= 100 ? int(a.dsum / a.dn) : (a.dsum / a.dn).toFixed(0)} km`, `Avg delivery ${(a.tsum / a.tn).toFixed(1)} days`, `Orders ${int(a.ord)}`, `Avg review ${review === null ? '–' : review.toFixed(2)}`]) };
      });
      const opt = bubbleOption(p, axis, tip, { xName: 'Avg distance (km)', yName: 'Avg delivery days', xFmt: (v) => int(v), yFmt: (v) => v.toFixed(0), pts }) as { series: unknown[] };
      // Trend line: least squares over the states shown, weighted by orders.
      const W = pts.reduce((s, q) => s + q.w, 0);
      if (pts.length >= 3 && W > 0) {
        const mx = pts.reduce((s, q) => s + q.w * q.x, 0) / W, my = pts.reduce((s, q) => s + q.w * q.y, 0) / W;
        const sxx = pts.reduce((s, q) => s + q.w * (q.x - mx) ** 2, 0), sxy = pts.reduce((s, q) => s + q.w * (q.x - mx) * (q.y - my), 0);
        if (sxx > 0) {
          const b = sxy / sxx, xs = pts.map((q) => q.x), lo = Math.min(...xs), hi = Math.max(...xs);
          opt.series.push({ type: 'line', data: [[lo, my + b * (lo - mx)], [hi, my + b * (hi - mx)]], symbol: 'none', silent: true, tooltip: { show: false }, lineStyle: { color: p.mut, type: 'dashed', width: 1.5 }, z: 1 });
        }
      }
      bstate.setOption(opt as EOption, true);
    }

    // 8. Seller bubbles: orders x average review, size = revenue, colour = late rate against the sellers shown.
    {
      const by = store.byValue('seller');
      const items = [...by].filter(([c, a]) => c !== otherSeller && a.rn >= MIN_REVIEWS).map(([c, a]) => ({ code: c, a }));
      sellerBubbles = items;
      const lateAvg = (() => { const t = sumAcc(items.map(({ a }) => a)); return t.ln ? t.lsum / t.ln : 0; })();
      const maxRev = Math.max(...items.map(({ a }) => a.rev), 1);
      const any = store.hasFilter('seller');
      bseller.setOption(bubbleOption(p, axis, tip, {
        xName: 'Orders', yName: 'Avg review', xFmt: (v) => int(v), yFmt: (v) => v.toFixed(1),
        pts: items.map(({ code, a }) => {
          const late = a.ln ? a.lsum / a.ln : null;
          const name = (store.names.seller[code] ?? '').replace('Seller ', 'S');
          return { name, x: a.ord, y: a.rsum / a.rn, size: 10 + Math.sqrt(a.rev / maxRev) * 40,
            color: late === null ? p.mut : (late - lateAvg) * 100 >= LATE_GAP_PP ? crit : (lateAvg - late) * 100 >= LATE_GAP_PP ? good : p.s1,
            faded: any && !store.isSelected('seller', code),
            tip: tipHtml(store.names.seller[code] ?? '', [`Orders ${int(a.ord)}`, `Avg review ${(a.rsum / a.rn).toFixed(2)}`, `Revenue ${money(a.rev / 100)}`, `Late rate ${late === null ? '–' : `${(late * 100).toFixed(1)}%`}`]) };
        }),
      }), true);
    }

    // 9. Weekday x hour heat map (orders placed).
    if (!missing('heat', has('hour') ? null : rebuild)) {
      const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
      let n = 0;
      store.scan(['wday', 'hour'], (i) => {
        if (cols.first[i] !== 1 || cols.hour?.[i] == null) return;
        const d = (((cols.day[i] as number) + epochDow) % 7), row = grid[d];
        if (row) { (row[cols.hour[i] as number] as number) += 1; n++; }
      });
      const max = Math.max(...grid.flat(), 1);
      const anyD = store.hasFilter('wday'), anyH = store.hasFilter('hour');
      const data = grid.flatMap((row, d) => row.map((v, h) => {
        const on = (!anyD || store.isSelected('wday', d)) && (!anyH || store.isSelected('hour', h));
        return { value: [h, d, v], itemStyle: { opacity: on ? 1 : 0.25, borderColor: p.card, borderWidth: 1 } };
      }));
      heat.setOption({
        ...sty, grid: { left: 40, right: 12, top: 8, bottom: 40 },
        tooltip: { trigger: 'item', ...tip, formatter: (a: unknown) => {
          const v = (a as { value: number[] }).value;
          return tipHtml(`${WDAY[v[1] as number]} ${String(v[0]).padStart(2, '0')}:00`, [`${int(v[2] as number)} orders (${n ? (((v[2] as number) / n) * 100).toFixed(1) : '0'}% of orders in view)`]);
        } },
        xAxis: { type: 'category', data: Array.from({ length: 24 }, (_, h) => String(h)), ...axis, splitLine: { show: false }, axisLabel: { color: p.mut, interval: 2 }, name: 'Hour of day', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: p.mut } },
        yAxis: { type: 'category', data: WDAY, inverse: true, ...axis, splitLine: { show: false }, axisLine: { show: false }, axisTick: { show: false } },
        visualMap: { show: false, min: 0, max, inRange: { color: [css('--soft'), p.s1] } },
        series: [{ type: 'heatmap', data, emphasis: { itemStyle: { borderColor: p.ink } } }],
      } as EOption, true);
    }

    // 10. Review score by delivery lateness.
    {
      const by = store.byValue('lbl');
      const rows = LATENESS_NAMES.map((name, c): Row => {
        const a = by.get(c);
        const v = a && a.rn >= 1 ? a.rsum / a.rn : null;
        return { code: c, label: name, value: v, tip: tipHtml(name, [`Avg review ${v === null ? '–' : v.toFixed(2)} / 5`, `Orders ${int(a?.ord ?? 0)}`, `Reviews ${int(a?.rn ?? 0)}`]) };
      });
      lateView.draw(rows, { fmt: (v) => v.toFixed(1), max: 5, rotate: 30, bottom: 52 });
    }

    // 11. Order items by price band.
    {
      const by = store.byValue('pband');
      const rows = PRICE_NAMES.map((name, c): Row => {
        const a = by.get(c);
        return { code: c, label: name.replace(' and over', '+').replace(' to ', '–'), value: a ? a.it : 0, tip: tipHtml(name, [`Items ${int(a?.it ?? 0)}`, `Revenue ${money((a?.rev ?? 0) / 100)}`]) };
      });
      priceView.draw(rows, { fmt: (v) => int(v), rotate: 30, bottom: 48 });
    }

    // 12. Repeat customers by first-order month (cohorts built from the orders in view, all months).
    if (!missing('repeat', has('cust') ? null : rebuild)) {
      const cu: number[] = [], mo: number[] = [];
      store.scan(['month'], (i) => {
        if (cols.first[i] !== 1 || cols.cust?.[i] == null) return;
        cu.push(cols.cust[i] as number); mo.push(store.monthIdx[i] as number);
      });
      const grid = cohortGrid(cu, mo, 6);
      const rows = last12.filter((m) => (grid.get(m)?.size ?? 0) > 0);
      let max = 0;
      const cell = (m: number, kk: number): number | null => {
        const co = grid.get(m);
        return co && co.size > 0 && m + kk <= lastFull ? ((co.back[kk - 1] as number) / co.size) * 100 : null;
      };
      for (const m of rows) for (let kk = 1; kk <= 6; kk++) max = Math.max(max, cell(m, kk) ?? 0);
      $('c-repeat').innerHTML = `<table class="xtbl vtbl"><thead><tr><th>First order</th><th class="num">New customers</th>${[1, 2, 3, 4, 5, 6].map((x) => `<th class="num">M+${x}</th>`).join('')}</tr></thead><tbody>`
        + rows.map((m) => `<tr data-m="${m}"${store.monthScope().has(m) ? ' class="on"' : ''}><td>${esc(monthLabel(months[m] ?? ''))}</td><td class="num">${int(grid.get(m)?.size ?? 0)}</td>`
          + [1, 2, 3, 4, 5, 6].map((kk) => {
            const v = cell(m, kk);
            return v === null ? '<td class="num mut">·</td>' : `<td class="num" style="background:color-mix(in srgb,var(--acc) ${Math.round(8 + (max ? v / max : 0) * 52)}%,transparent)">${v.toFixed(1)}%</td>`;
          }).join('') + '</tr>').join('') + '</tbody></table>';
    }
  };

});
