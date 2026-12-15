// Analyst Explorer: sortable table by category, state, seller or month under the current filters.
import { catLabel, int, money, monthLabel, pct, rate } from '../lib/format';
import { value } from '../lib/metrics';
import { $, startPage } from '../lib/page';
import type { Acc, DimKey } from '../lib/store';

type Group = 'cat' | 'state' | 'seller' | 'month';
const GROUPS: { key: Group; label: string }[] = [
  { key: 'cat', label: 'Category' }, { key: 'state', label: 'State' }, { key: 'seller', label: 'Seller' }, { key: 'month', label: 'Month' },
];
interface Col { id: string; label: string; get: (a: Acc) => number | null; show: (v: number | null) => string }
const num = (v: number | null, f: (x: number) => string) => (v === null ? '–' : f(v));
const COLS: Col[] = [
  { id: 'rev', label: 'Revenue', get: (a) => a.rev / 100, show: (v) => num(v, (x) => money(x)) },
  { id: 'ord', label: 'Orders', get: (a) => a.ord, show: (v) => num(v, int) },
  { id: 'aov', label: 'Avg order value', get: (a) => value('aov', a), show: (v) => num(v, (x) => money(x)) },
  { id: 'late', label: 'Late rate', get: (a) => value('late_rate', a), show: (v) => num(v, (x) => pct(x)) },
  { id: 'days', label: 'Avg delivery days', get: (a) => value('deliv_days', a), show: (v) => num(v, (x) => x.toFixed(1)) },
  { id: 'score', label: 'Avg review', get: (a) => value('review_score', a), show: (v) => num(v, (x) => x.toFixed(2)) },
  { id: 'fr', label: 'Freight share', get: (a) => rate(a.fr, a.rev), show: (v) => num(v, (x) => pct(x)) },
  { id: 'won', label: 'Closed won', get: (a) => value('won_rate', a), show: (v) => num(v, (x) => pct(x)) },
];

void startPage([], (store) => {
  let group: Group = 'cat';
  let sortId = 'rev';
  let desc = true;
  const sel = $<HTMLSelectElement>('group');
  sel.innerHTML = GROUPS.map((g) => `<option value="${g.key}">${g.label}</option>`).join('');
  sel.addEventListener('change', () => { group = sel.value as Group; draw(); });
  const table = $('tbl');
  table.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const th = t.closest('th[data-sort]') as HTMLElement | null;
    if (th) {
      if (sortId === th.dataset.sort) desc = !desc; else { sortId = th.dataset.sort as string; desc = true; }
      draw();
      return;
    }
    const tr = t.closest('tr[data-code]') as HTMLElement | null;
    if (tr) store.toggle(group as DimKey, Number(tr.dataset.code));
  });
  table.addEventListener('keydown', (e) => { if (e.key === 'Enter') (e.target as HTMLElement).click(); });
  $('copy').addEventListener('click', () => {
    const done = (msg: string) => { $('copy-msg').textContent = msg; setTimeout(() => { $('copy-msg').textContent = ''; }, 2500); };
    navigator.clipboard?.writeText(location.href).then(() => done('Link copied.'), () => done('Could not copy: copy the address bar instead.'))
      ?? done('Could not copy: copy the address bar instead.');
  });

  const label = (c: number): string => {
    const n = store.names[group][c] ?? String(c);
    return group === 'cat' ? catLabel(n) : group === 'month' ? monthLabel(n) : n;
  };

  function draw(): void {
    const tot = store.total();
    const empty = tot.ord === 0 && tot.rev === 0;
    $('empty').hidden = !empty;
    table.hidden = empty;
    $('count').textContent = '';
    if (empty) return;
    const col = COLS.find((c) => c.id === sortId) ?? (COLS[0] as Col);
    const rows = [...store.byValue(group as DimKey)].filter(([, a]) => a.ord > 0 || a.rev > 0);
    rows.sort((x, y) => {
      const a = col.get(x[1]), b = col.get(y[1]);
      if (a === null && b === null) return 0;
      if (a === null) return 1;
      if (b === null) return -1;
      return desc ? b - a : a - b;
    });
    const approx = group === 'cat' || group === 'seller' || store.hasFilter('cat') || store.hasFilter('seller') || store.orderLevelFilter();
    const head = `<tr><th>${GROUPS.find((g) => g.key === group)?.label}</th>${COLS.map((c) =>
      `<th class="num" data-sort="${c.id}" aria-sort="${c.id === sortId ? (desc ? 'descending' : 'ascending') : 'none'}" tabindex="0">${c.label}${c.id === 'aov' && approx ? ' ≈' : ''}${c.id === sortId ? (desc ? ' ↓' : ' ↑') : ''}</th>`).join('')}</tr>`;
    const body = rows.map(([c, a]) => `<tr data-code="${c}" class="${store.isSelected(group as DimKey, c) ? 'on' : ''}" tabindex="0">`
      + `<td>${label(c)}${group === 'month' && store.data.meta.months.partial[c] ? ' <span class="mut">(partial)</span>' : ''}</td>`
      + COLS.map((k) => `<td class="num">${k.show(k.get(a))}</td>`).join('') + '</tr>').join('');
    const foot = `<tr class="tot"><td>All in view</td>${COLS.map((k) => `<td class="num">${k.show(k.get(tot))}</td>`).join('')}</tr>`;
    table.innerHTML = `<thead>${head}</thead><tbody>${body}</tbody><tfoot>${foot}</tfoot>`;
    $('count').textContent = `${int(rows.length)} ${GROUPS.find((g) => g.key === group)?.label.toLowerCase()} rows. Click a row to filter by it; click a column to sort.`;
  }
  return draw;
});
