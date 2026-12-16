// Executive summary page: KPI tiles, three linked charts and the insight rules, over one crossfilter store.
import { loadInsights, type Insights } from '../lib/data';
import { TILES } from '../lib/metrics';
import { catLabel, int, money, monthLabel, tipHtml } from '../lib/format';
import { barView, type Row } from '../lib/charts';
import { $, startPage } from '../lib/page';
import { makeTiles } from '../lib/tiles';

void startPage(['trend', 'cat', 'state'], (store) => {
  const meta = store.data.meta;
  const months = meta.months.months;
  const win = meta.months.window;
  const tiles = makeTiles(store, TILES);
  const trend = barView($('c-trend'), store, 'month');
  const cats = barView($('c-cat'), store, 'cat');
  const states = barView($('c-state'), store, 'state');

  let ins: Insights | null = null;
  void loadInsights().then((i) => { ins = i; renderInsights(); });
  function renderInsights(): void {
    const box = $('insights');
    box.hidden = ins === null;
    if (!ins) return;
    const sel = store.selected('month');
    const ym = sel.length === 1 ? months[sel[0] as number] : win?.[1];
    const list = ym ? ins.months[ym] : undefined;
    $('ins-title').textContent = ym ? `Insights for ${monthLabel(ym)}` : 'Insights';
    $('ins-list').innerHTML = list === undefined
      ? `<li class="mut">Insights cover full months only${ins.window ? `, ${monthLabel(ins.window[0])} to ${monthLabel(ins.window[1])}` : ''}.</li>`
      : list.length === 0
        ? '<li class="mut">Nothing crossed an alert threshold compared with the month before.</li>'
        : list.map((i) => `<li class="ins ${i.tone}">${i.text}</li>`).join('');
  }

  return (empty) => {
    tiles();
    renderInsights();
    if (empty) return;
    const bm = store.byValue('month');
    trend.draw(months.map((m, i): Row => {
      const a = bm.get(i);
      return { code: i, label: monthLabel(m), value: (a?.rev ?? 0) / 100, partial: meta.months.partial[i],
        tip: tipHtml(monthLabel(m) + (meta.months.partial[i] ? ' (partial month)' : ''),
          [`Revenue ${money((a?.rev ?? 0) / 100)}`, `Orders ${int(a?.ord ?? 0)}`]) };
    }), { fmt: (v) => money(v, true), line: { name: 'Orders', data: months.map((_, i) => bm.get(i)?.ord ?? 0) }, rotate: 45, bottom: 56 });

    const bc = [...store.byValue('cat')].filter(([, a]) => a.rev > 0).sort((a, b) => b[1].rev - a[1].rev);
    const keep = new Set([...bc.slice(0, 10).map(([c]) => c), ...store.selected('cat')]);
    cats.draw(bc.filter(([c]) => keep.has(c)).map(([c, a]): Row => ({
      code: c, label: catLabel(store.names.cat[c] ?? ''), value: a.rev / 100,
      tip: tipHtml(catLabel(store.names.cat[c] ?? ''), [`Revenue ${money(a.rev / 100)}`]),
    })), { horizontal: true, left: 150, fmt: (v) => money(v, true) });

    const bs = [...store.byValue('state')].filter(([, a]) => a.rev > 0).sort((a, b) => b[1].rev - a[1].rev);
    states.draw(bs.map(([c, a]): Row => ({
      code: c, label: store.names.state[c] ?? '', value: a.rev / 100,
      tip: tipHtml(store.names.state[c] ?? '', [`Revenue ${money(a.rev / 100)}`, `Orders ${int(a.ord)}`]),
    })), { fmt: (v) => money(v, true) });
  };
});
