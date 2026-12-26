// The charts behind the Executive summary's cards (DECISIONS #63): late rate by state and delivery by month on Operations,
// category change on Finance. All follow the cross-filters, the month in view and the compare toggle.
import { catLabel, int, money, monthLabel, tipHtml } from '../lib/format';
import { mount, palette, theme, type EOption } from '../lib/charts';
import { L, LITE, type Store } from '../lib/store';
import { evidencePeriods } from '../lib/compare';
import { attentionCfg } from '../lib/attention';
import { $, focusNames } from '../lib/page';

const TOP_STATES = 10;
const GAINERS = 5;

/** Totals per value of one dimension for the two periods in view. */
function twoPeriods(store: Store, key: 'state' | 'cat') {
  const months = store.data.meta.months.months;
  const p = evidencePeriods(store);
  const ix = (yms: string[]): number[] => yms.map((m) => months.indexOf(m)).filter((i) => i >= 0);
  const cur = ix(p.cur), prev = ix(p.prev);
  const table = store.slices([key], [...new Set([...cur, ...prev])]).get(key) ?? new Map<number, Float64Array>();
  const sum = (a: Float64Array, f: number, ms: number[]): number => ms.reduce((s, m) => s + (a[m * LITE + f] ?? 0), 0);
  return { p, cur, prev, table, sum };
}

/** Shows `text` in place of a chart, or restores the standard empty-state message. */
function note(id: string, text: string | null): void {
  const el = $(`e-${id}`);
  el.hidden = text === null;
  el.textContent = text ?? 'No orders match these filters.';
}

export function lateByState(store: Store): () => void {
  const el = $('c-lstate');
  const chart = mount(el);
  const min = attentionCfg(store.data.meta.attention).late.min_orders;
  let codes: number[] = [];
  chart.on('click', (e) => { const c = codes[(e as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('state', c); });
  return () => {
    const { p, cur, prev, table, sum } = twoPeriods(store, 'state');
    const all = [...table].map(([c, a]) => {
      const n = sum(a, L.ln, cur), late = sum(a, L.lsum, cur), n0 = sum(a, L.ln, prev), late0 = sum(a, L.lsum, prev);
      return { c, name: store.names.state[c] ?? '', n, late, n0, late0, extra: late - (n0 ? late0 / n0 : 0) * n };
    }).filter((r) => r.n >= min && r.n0 >= min).sort((a, b) => b.extra - a.extra);
    const rows = all.filter((r, i) => i < TOP_STATES || focusNames.has(r.name) || store.isSelected('state', r.c));
    codes = rows.map((r) => r.c);
    if (!rows.length) {
      note('lstate', p.prev.length ? `No state has ${min}+ delivered orders in both periods.` : `No complete earlier period to compare ${p.curLabel} with.`);
      chart.clear();
      return;
    }
    note('lstate', null);
    const c = palette(), t = theme(c);
    const rate = (late: number, n: number): number => Number(((late / n) * 100).toFixed(1));
    const any = store.hasFilter('state');
    const fade = (code: number): number => (!any || store.isSelected('state', code) ? 1 : 0.25);
    chart.setOption({
      animation: false, grid: { left: 40, right: 44, top: 30, bottom: 24 },
      legend: { top: 0, textStyle: { color: c.mut } },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...t.tip, formatter: (a: unknown) => {
        const r = rows[(a as { dataIndex: number }[])[0]?.dataIndex ?? 0];
        return r ? tipHtml(r.name, [`${p.curLabel}: ${rate(r.late, r.n)}% late (${int(r.late)} of ${int(r.n)})`, `${p.prevLabel}: ${rate(r.late0, r.n0)}% (${int(r.late0)} of ${int(r.n0)})`, `Extra late orders ${Math.round(r.extra)}`]) : '';
      } },
      xAxis: { type: 'value', ...t.axis, axisLabel: { color: c.mut, formatter: '{value}%' } },
      yAxis: { type: 'category', inverse: true, ...t.axis, axisTick: { show: false }, splitLine: { show: true, lineStyle: { color: c.line, type: 'dotted' } },
        data: rows.map((r) => ({ value: r.name, textStyle: focusNames.has(r.name) ? { color: c.ink, fontWeight: 'bold', fontSize: 14 } : { color: c.mut } })) },
      series: [
        { type: 'scatter', name: p.prevLabel, symbolSize: 10, itemStyle: { color: c.mut }, data: rows.map((r) => ({ value: rate(r.late0, r.n0), itemStyle: { color: c.mut, opacity: fade(r.c) * 0.6 } })) },
        { type: 'scatter', name: p.curLabel, itemStyle: { color: c.s1 }, data: rows.map((r) => ({ value: rate(r.late, r.n), symbolSize: focusNames.has(r.name) ? 17 : 12, itemStyle: { color: focusNames.has(r.name) ? c.s2 : c.s1, opacity: fade(r.c) } })),
          label: { show: true, position: 'right', color: c.ink, fontSize: 11, formatter: (a: { dataIndex: number }) => { const x = Math.round(rows[a.dataIndex]?.extra ?? 0); return x > 0 ? `+${x}` : ''; } } },
      ],
    } as EOption, true);
  };
}

export function deliveryByMonth(store: Store): () => void {
  const chart = mount($('c-dmonth'));
  const { months, partial } = store.data.meta.months;
  const full = months.map((_, i) => i).filter((i) => !partial[i]);
  let shown: number[] = [];
  chart.getZr().on('click', (e: { offsetX: number; offsetY: number }) => {
    for (const g of [0, 1]) {
      if (!chart.containPixel({ gridIndex: g }, [e.offsetX, e.offsetY])) continue;
      const i = shown[Math.round(chart.convertFromPixel({ xAxisIndex: g }, e.offsetX) as unknown as number)];
      if (i !== undefined) store.toggle('month', i);
      return;
    }
  });
  return () => {
    const c = palette(), t = theme(c);
    const scope = store.monthScope();
    const last = scope.size ? Math.max(...scope) : (full[full.length - 1] as number);
    // Thirteen months, so the same month a year earlier is on the chart.
    shown = full.filter((i) => i <= last).slice(-13);
    const by = store.byValue('month');
    const days = shown.map((i) => { const a = by.get(i); return a && a.dn ? Number((a.dsum / a.dn).toFixed(1)) : null; });
    const rev = shown.map((i) => { const a = by.get(i); return a && a.rn ? Number((a.rsum / a.rn).toFixed(2)) : null; });
    const dots = (v: (number | null)[]) => v.map((x, n) => ({ value: x, symbolSize: scope.has(shown[n] as number) ? 11 : 5 }));
    const labels = shown.map((i) => { const ym = months[i] ?? ''; return `${monthLabel(ym).slice(0, 3)} ${ym.slice(2, 4)}`; });
    const x = (g: number) => ({ type: 'category' as const, gridIndex: g, data: labels, ...t.axis, splitLine: { show: false }, axisLabel: { color: c.mut, rotate: 45, show: g === 1 } });
    const y = (g: number, d: number) => ({ type: 'value' as const, scale: true, gridIndex: g, ...t.axis, splitNumber: 3, axisLabel: { color: c.mut, formatter: (v: number) => v.toFixed(d) } });
    const series = (name: string, g: number, data: (number | null)[], color: string) => ({ type: 'line', name, xAxisIndex: g, yAxisIndex: g, data: dots(data), symbol: 'circle', itemStyle: { color }, lineStyle: { color, width: 2.5 } });
    chart.setOption({
      animation: false, axisPointer: { link: [{ xAxisIndex: 'all' }] },
      grid: [{ left: 44, right: 16, top: 24, height: 95 }, { left: 44, right: 16, top: 150, height: 75 }],
      title: [
        { text: 'Average delivery days', left: 44, top: 0, textStyle: { fontSize: 12, color: c.s1 } },
        { text: 'Average review score', left: 44, top: 126, textStyle: { fontSize: 12, color: c.s2 } },
      ],
      tooltip: { trigger: 'axis', ...t.tip, formatter: (a: unknown) => {
        const n = (a as { dataIndex: number }[])[0]?.dataIndex ?? 0;
        return tipHtml(monthLabel(months[shown[n] ?? 0] ?? ''), [`Delivery ${days[n] ?? '–'} days`, `Review ${rev[n] ?? '–'}`]);
      } },
      xAxis: [x(0), x(1)],
      yAxis: [y(0, 0), y(1, 1)],
      series: [series('Delivery days', 0, days, c.s1), series('Review score', 1, rev, c.s2)],
    } as EOption, true);
  };
}

export function categoryChange(store: Store): () => void {
  const host = $('c-cchg');
  const share = attentionCfg(store.data.meta.attention).category.min_prev_share_pct / 100;
  const pick = (e: Event): void => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-c]');
    if (row) store.toggle('cat', Number(row.dataset.c));
  };
  host.addEventListener('click', pick);
  host.addEventListener('keydown', (e) => { if (e.key === 'Enter') pick(e); });
  return () => {
    const { p, cur, prev, table, sum } = twoPeriods(store, 'cat');
    if (!prev.length) { host.innerHTML = ''; note('cchg', `No complete earlier period to compare ${p.curLabel} with.`); return; }
    note('cchg', null);
    const all = [...table].map(([c, a]) => {
      const rev = sum(a, L.rev, cur) / 100, rev0 = sum(a, L.rev, prev) / 100, ord = sum(a, L.ord, cur), ord0 = sum(a, L.ord, prev);
      return { c, name: catLabel(store.names.cat[c] ?? ''), rev, rev0, ord, ord0, diff: rev - rev0 };
    });
    const tot = all.reduce((s, r) => s + r.rev, 0), tot0 = all.reduce((s, r) => s + r.rev0, 0);
    const gain = new Set([...all].sort((a, b) => b.diff - a.diff).slice(0, GAINERS).map((r) => r.c));
    const rows = all.filter((r) => r.rev >= share * tot || r.rev0 >= share * tot0 || gain.has(r.c) || focusNames.has(r.name) || store.isSelected('cat', r.c))
      .sort((a, b) => b.diff - a.diff);
    const chg = (now: number | null, was: number | null): string => {
      if (now === null || was === null || was <= 0) return '<td class="num">–</td>';
      const v = ((now - was) / was) * 100;
      return `<td class="num ${v >= 0 ? 'good' : 'bad'}">${v >= 0 ? '↑' : '↓'} ${Math.abs(v).toFixed(0)}%</td>`;
    };
    const aov = (rev: number, ord: number): number | null => (ord ? rev / ord : null);
    host.innerHTML = `<table class="xtbl cchg"><thead><tr><th>Category</th><th class="num">${p.curLabel}</th><th class="num">${p.prevLabel}</th><th class="num">Change</th><th class="num">Revenue</th><th class="num">Orders</th><th class="num">Avg order value</th></tr></thead><tbody>`
      + rows.map((r) => `<tr data-c="${r.c}" tabindex="0" class="${focusNames.has(r.name) ? 'focus' : ''}${store.isSelected('cat', r.c) ? ' on' : ''}"><td>${r.name}</td><td class="num">${money(r.rev, true)}</td><td class="num">${money(r.rev0, true)}</td>`
        + `<td class="num ${r.diff >= 0 ? 'good' : 'bad'}">${r.diff >= 0 ? '+' : '−'}${money(Math.abs(r.diff), true)}</td>${chg(r.rev, r.rev0)}${chg(r.ord, r.ord0)}${chg(aov(r.rev, r.ord), aov(r.rev0, r.ord0))}</tr>`).join('')
      + '</tbody></table>';
    $('cchg-hint').textContent = `${p.curLabel} against ${p.prevLabel}, largest dollar gain first. Categories with ${Math.round(share * 100)}%+ of revenue and the ${GAINERS} biggest gainers. Click a row to filter.`;
  };
}
