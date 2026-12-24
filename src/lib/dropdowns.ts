// Filter dropdowns across the top of a page (Analyst Explorer and Finance): one checkbox list per dimension, built
// once and ticked from the store on every redraw. Also wires the "Copy link to this view" button.
import { DIM_LABEL, type DimKey, type Store } from './store';
import { catLabel } from './format';
import { $ } from './page';

const DIMS: DimKey[] = ['cat', 'state', 'seller', 'pay', 'dist', 'size'];
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

export function dropdowns(store: Store): () => void {
  const cols = store.data.cols;
  const shown = DIMS.filter((k) => (k !== 'pay' || cols.pay) && (k !== 'dist' || cols.dist) && (k !== 'size' || cols.vol));
  const label = (k: DimKey, c: number): string => {
    const n = store.names[k][c] ?? String(c);
    return k === 'cat' || k === 'pay' ? catLabel(n) : n;
  };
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
  $('copy').addEventListener('click', () => {
    const done = (msg: string) => { $('copy-msg').textContent = msg; setTimeout(() => { $('copy-msg').textContent = ''; }, 2500); };
    void (navigator.clipboard?.writeText(location.href).then(() => done('Link copied.'), () => done('Could not copy: copy the address bar.')) ?? done('Could not copy: copy the address bar.'));
  });
  return () => {
    document.querySelectorAll<HTMLElement>('#dds details').forEach((d) => {
      const k = d.dataset.k as DimKey;
      d.querySelectorAll<HTMLInputElement>('input').forEach((i) => { i.checked = store.isSelected(k, Number(i.dataset.c)); });
      const n = store.selected(k).length;
      (d.querySelector('.cnt') as HTMLElement).textContent = n ? ` (${n})` : '';
      d.classList.toggle('on', n > 0);
    });
  };
}
