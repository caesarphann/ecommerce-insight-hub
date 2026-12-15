// Order funnel: Ordered, Approved, Shipped, Delivered (= closed won), with lost and open outcomes (DECISIONS #23, #24).
import { catLabel, int, monthLabel, pct, rate, tipHtml } from '../lib/format';
import { barView, mount, palette, type EOption, type Row } from '../lib/charts';
import { $, startPage } from '../lib/page';
import { makeTiles } from '../lib/tiles';
import { zero, type Acc } from '../lib/store';

const TOP_CATS = 15;

void startPage(['steps', 'month', 'state', 'cat'], (store) => {
  const meta = store.data.meta;
  const months = meta.months.months;
  const tiles = makeTiles(store, ['won_rate', 'lost_rate', 'open_rate', 'ontime_rate', 'rated45_rate']);
  const steps = mount($('c-steps'));
  const vMonth = barView($('c-month'), store, 'month');
  const vState = barView($('c-state'), store, 'state');
  const vCat = barView($('c-cat'), store, 'cat');
  const won = (a: Acc) => (rate(a.won, a.ord) ?? 0) * 100;
  const tip = (title: string, a: Acc) => tipHtml(title, [
    `Closed won ${pct(rate(a.won, a.ord) ?? 0)} (${int(a.won)} of ${int(a.ord)})`,
    `Lost ${pct(rate(a.lost, a.ord) ?? 0)} · still open ${pct(rate(a.open, a.ord) ?? 0)}`]);

  return (empty) => {
    tiles();
    if (empty) { $('recon').textContent = ''; $('conv').innerHTML = ''; return; }
    const t = store.total();
    $('recon').textContent = `${int(t.won)} delivered + ${int(t.lost)} lost + ${int(t.open)} still open = ${int(t.won + t.lost + t.open)} orders in view (${int(t.ord)} ordered).`
      + (t.won + t.lost + t.open === t.ord ? '' : ' The statuses do not add up: check the build.');
    const conv = (from: string, to: string, n: number, d: number) => `<li><span>${from} to ${to}</span><b>${d ? pct(n / d) : '–'}</b></li>`;
    $('conv').innerHTML = conv('Ordered', 'Approved', t.ap, t.ord) + conv('Approved', 'Shipped', t.sh, t.ap) + conv('Shipped', 'Delivered', t.won, t.sh)
      + conv('Ordered', 'Delivered (closed won)', t.won, t.ord);

    const p = palette();
    const names = ['Ordered', 'Approved', 'Shipped', 'Delivered'];
    const counts = [t.ord, t.ap, t.sh, t.won];
    const prevCount = [t.ord, t.ord, t.ap, t.sh];
    steps.setOption({
      animation: false, grid: { left: 90, right: 150, top: 8, bottom: 8 },
      tooltip: { trigger: 'item', backgroundColor: p.card, borderColor: p.line, textStyle: { color: p.ink }, confine: true,
        formatter: (a: unknown) => { const i = (a as { dataIndex: number }).dataIndex;
          return tipHtml(names[i] ?? '', [`${int(counts[i] ?? 0)} orders`, `${pct(rate(counts[i] ?? 0, t.ord) ?? 0)} of ordered`, i ? `${pct(rate(counts[i] ?? 0, prevCount[i] ?? 0) ?? 0)} of the step before` : '']); } },
      xAxis: { type: 'value', show: false, max: t.ord },
      yAxis: { type: 'category', inverse: true, data: names, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: p.ink } },
      series: [{ type: 'bar', barWidth: '62%', data: counts.map((v, i) => ({ value: v, itemStyle: { color: i === 3 ? p.s3 : p.s1 } })),
        label: { show: true, position: 'right', color: p.ink,
          formatter: (a: { dataIndex: number }) => `${int(counts[a.dataIndex] ?? 0)} · ${pct(rate(counts[a.dataIndex] ?? 0, t.ord) ?? 0)}` } }],
    } as EOption, true);

    const bm = store.byValue('month');
    vMonth.draw(months.map((m, i): Row => {
      const a = bm.get(i);
      return { code: i, label: monthLabel(m), value: a ? won(a) : null, partial: meta.months.partial[i],
        tip: tip(monthLabel(m) + (meta.months.partial[i] ? ' (partial month)' : ''), a ?? zero()) };
    }), { fmt: (v) => `${v.toFixed(0)}%`, rotate: 45, bottom: 56, max: 100 });

    const bs = [...store.byValue('state')].filter(([, a]) => a.ord > 0).sort((a, b) => won(a[1]) - won(b[1]));
    vState.draw(bs.map(([c, a]): Row => ({ code: c, label: store.names.state[c] ?? '', value: won(a), tip: tip(store.names.state[c] ?? '', a) })),
      { fmt: (v) => `${v.toFixed(0)}%`, max: 100 });

    const bc = [...store.byValue('cat')].filter(([, a]) => a.ord > 0).sort((a, b) => b[1].ord - a[1].ord);
    const keep = new Set([...bc.slice(0, TOP_CATS).map(([c]) => c), ...store.selected('cat')]);
    vCat.draw(bc.filter(([c]) => keep.has(c)).map(([c, a]): Row => ({
      code: c, label: catLabel(store.names.cat[c] ?? ''), value: won(a), tip: tip(catLabel(store.names.cat[c] ?? ''), a) })),
      { horizontal: true, left: 150, fmt: (v) => `${v.toFixed(0)}%`, max: 100 });
  };
});
