// ECharts, modular build (smaller bundle). Colours are read from the CSS variables so light and dark stay in step.
import * as echarts from 'echarts/core';
import { BarChart, HeatmapChart, LineChart, ScatterChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent, TitleComponent, VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { DimKey, Store } from './store';
echarts.use([BarChart, HeatmapChart, LineChart, ScatterChart, GridComponent, TooltipComponent, LegendComponent, TitleComponent, VisualMapComponent, CanvasRenderer]);

export type EOption = echarts.EChartsCoreOption;
export const css = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const palette = () => ({ ink: css('--ink'), mut: css('--mut'), line: css('--line'), card: css('--card'), s1: css('--s1'), s2: css('--s2'), s3: css('--s3'), acc: css('--acc') });

export function mount(el: HTMLElement): echarts.ECharts {
  const chart = echarts.init(el, undefined, { renderer: 'canvas' });
  new ResizeObserver(() => chart.resize()).observe(el);
  deferOffscreen(chart, el);
  return chart;
}

/**
 * Redraw speed (#53): a chart far from the screen keeps its latest option and draws when it is scrolled near,
 * so a click only pays for the charts that can be seen. Printing draws everything first.
 */
function deferOffscreen(chart: echarts.ECharts, el: HTMLElement): void {
  const draw = chart.setOption.bind(chart) as (...a: unknown[]) => void;
  const clear = chart.clear.bind(chart);
  const margin = 200;
  let waiting: unknown[] | null = null;
  const near = (): boolean => { const r = el.getBoundingClientRect(); return r.bottom > -margin && r.top < window.innerHeight + margin; };
  const flush = (): void => { if (waiting) { const a = waiting; waiting = null; draw(...a); } };
  chart.setOption = ((...a: unknown[]) => { waiting = a; if (near()) flush(); }) as typeof chart.setOption;
  chart.clear = () => { waiting = null; return clear(); };
  new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) flush(); }, { rootMargin: `${margin}px` }).observe(el);
  window.addEventListener('beforeprint', flush);
}
export { echarts };

export const theme = (p: ReturnType<typeof palette>) => ({
  axis: { axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.mut }, splitLine: { lineStyle: { color: p.line } } },
  tip: { backgroundColor: p.card, borderColor: p.line, textStyle: { color: p.ink }, confine: true },
});

/**
 * 100% stacked bars by month for one dimension (payment type, price band). `of(row)` gives [value, weight] or null.
 * The dimension's own filter is ignored (other values stay visible, faded); clicking a segment toggles it.
 */
export function stackedShare(el: HTMLElement, store: Store, key: DimKey) {
  const chart = mount(el);
  let codes: number[] = [];
  chart.on('click', (p) => { const c = codes[(p as { seriesIndex: number }).seriesIndex]; if (c !== undefined) store.toggle(key, c); });
  return (months: number[], label: (m: number) => string, of: (row: number) => [number, number] | null, fmt: (v: number) => string, name: (n: string) => string): void => {
    const p = palette();
    const t = theme(p);
    const col = new Map(months.map((m, n) => [m, n]));
    const by = new Map<number, number[]>();
    const total = months.map(() => 0);
    store.scan(['month', key], (i) => {
      const n = col.get(store.monthIdx[i] as number);
      const v = n === undefined ? null : of(i);
      if (n === undefined || !v || v[0] < 0) return;
      let a = by.get(v[0]);
      if (!a) by.set(v[0], (a = months.map(() => 0)));
      a[n] = (a[n] as number) + v[1];
      total[n] = (total[n] as number) + v[1];
    });
    codes = [...by.keys()].sort((a, b) => a - b);
    const colors = [p.s1, p.s2, p.s3, ...['--s4', '--s5', '--s7', '--s8'].map(css)];
    const any = store.hasFilter(key), scope = store.monthScope();
    chart.setOption({
      animation: false, grid: { left: 44, right: 12, top: 42, bottom: 52 },
      legend: { top: 0, textStyle: { color: p.mut }, itemWidth: 12, itemHeight: 10 },
      tooltip: { trigger: 'item', ...t.tip, formatter: (a: unknown) => {
        const { seriesIndex: s, dataIndex: n } = a as { seriesIndex: number; dataIndex: number };
        const c = codes[s] as number, v = by.get(c)?.[n] ?? 0;
        return `<b>${label(months[n] as number)} · ${name(store.names[key][c] ?? '')}</b><br/>${((v / (total[n] || 1)) * 100).toFixed(1)}% (${fmt(v)})`;
      } },
      xAxis: { type: 'category', data: months.map(label), ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, rotate: 45 } },
      yAxis: { type: 'value', max: 100, ...t.axis, axisLabel: { color: p.mut, formatter: '{value}%' } },
      series: codes.map((c, s) => ({
        type: 'bar', stack: 'share', name: name(store.names[key][c] ?? ''), itemStyle: { color: colors[s % colors.length] },
        data: (by.get(c) as number[]).map((v, n) => ({ value: total[n] ? Number(((v / (total[n] as number)) * 100).toFixed(2)) : null,
          itemStyle: { color: colors[s % colors.length], opacity: (any && !store.isSelected(key, c)) || (scope.size && !scope.has(months[n] as number)) ? 0.35 : 1 } })),
      })),
    } as EOption, true);
  };
}

// ---- shared bar-chart helper: every chart is a set of rows, each row one filter value ----
export interface Row { code: number; label: string; value: number | null; tip: string; partial?: boolean | undefined }
export interface BarCfg { thin?: boolean;
  horizontal?: boolean; fmt?: (v: number) => string; left?: number; bottom?: number; max?: number;
  /** Optional second series drawn as a line on a right-hand axis. */
  line?: { name: string; data: (number | null)[]; fmt?: (v: number) => string; min?: number; max?: number; sameAxis?: boolean };
  rotate?: number;
  /** Draw the rows as a line with a soft area instead of bars (ordered bands and months), in colour s1 or s2. */
  asLine?: boolean; warm?: boolean; labels?: boolean;
}
const fade = (sel: boolean, any: boolean): number => (!any || sel ? 1 : 0.3);

/** A bar chart whose bars toggle one crossfilter dimension. `draw` takes the rows to show, in display order. */
export function barView(el: HTMLElement, store: Store, key: DimKey) {
  const chart = mount(el);
  let rows: Row[] = [];
  chart.on('click', (p) => { const r = rows[(p as { dataIndex: number }).dataIndex]; if (r) store.toggle(key, r.code); });
  return {
    chart,
    draw(next: Row[], cfg: BarCfg = {}): void {
      rows = next;
      const p = palette();
      const any = key === 'month' ? store.monthScope().size > 0 : store.hasFilter(key);
      const axis = { axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.mut }, splitLine: { lineStyle: { color: p.line } } };
      const fmt = cfg.fmt ?? ((v: number) => String(v));
      const cat = { type: 'category' as const, data: rows.map((r) => r.label), ...axis, splitLine: { show: false },
        axisLabel: { color: p.mut, rotate: cfg.rotate ?? 0, interval: cfg.thin ? ('auto' as const) : 0 }, inverse: !!cfg.horizontal };
      const val = { type: 'value' as const, ...axis, max: cfg.max, axisLabel: { color: p.mut, formatter: (v: number) => fmt(v) } };
      const bars = {
        type: 'bar' as const, name: 'bars',
        data: rows.map((r) => ({ value: r.value, itemStyle: {
          color: p.s1, opacity: fade(store.inScope(key, r.code), any) * (r.partial ? 0.55 : 1),
          borderColor: p.s1, borderType: r.partial ? ('dashed' as const) : ('solid' as const), borderWidth: r.partial ? 1 : 0 } })),
      };
      const color = cfg.warm ? p.s2 : p.s1;
      const points = {
        type: 'line' as const, name: 'bars', symbol: 'circle', symbolSize: 9, lineStyle: { color, width: 2.5 }, itemStyle: { color }, areaStyle: { color, opacity: 0.1 },
        label: { show: !!cfg.labels, position: 'top' as const, color: p.ink, formatter: (a: { value: number }) => fmt(a.value) },
        data: rows.map((r) => ({ value: r.value, itemStyle: { color, opacity: fade(store.inScope(key, r.code), any) } })),
      };
      const series: unknown[] = [cfg.asLine ? points : bars];
      const yAxis: unknown[] = cfg.horizontal ? [] : [val];
      if (cfg.line) {
        series.push({ type: 'line', name: cfg.line.name, yAxisIndex: cfg.line.sameAxis ? 0 : 1, data: cfg.line.data, symbol: 'circle', symbolSize: 6,
          lineStyle: { color: p.s2, width: 2 }, itemStyle: { color: p.s2 } });
        const lf = cfg.line.fmt ?? ((v: number) => String(v));
        if (!cfg.line.sameAxis) yAxis.push({ type: 'value', ...axis, splitLine: { show: false }, min: cfg.line.min, max: cfg.line.max, axisLabel: { color: p.mut, formatter: (v: number) => lf(v) } });
      }
      chart.setOption({
        animation: false,
        grid: { left: cfg.left ?? 56, right: cfg.line && !cfg.line.sameAxis ? 44 : 20, top: cfg.line ? 28 : 10, bottom: cfg.bottom ?? 28 },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: p.card, borderColor: p.line,
          textStyle: { color: p.ink }, confine: true,
          formatter: (a: unknown) => rows[(a as { dataIndex: number }[])[0]?.dataIndex ?? 0]?.tip ?? '' },
        xAxis: cfg.horizontal ? val : cat,
        yAxis: cfg.horizontal ? cat : yAxis,
        series,
      } as EOption, true);
    },
  };
}
