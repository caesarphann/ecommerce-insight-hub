// ECharts, modular build (smaller bundle). Colours are read from the CSS variables so light and dark stay in step.
import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
echarts.use([BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

export type EOption = echarts.EChartsCoreOption;
export const css = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const palette = () => ({ ink: css('--ink'), mut: css('--mut'), line: css('--line'), card: css('--card'), s1: css('--s1'), s2: css('--s2'), acc: css('--acc') });

export function mount(el: HTMLElement): echarts.ECharts {
  const chart = echarts.init(el, undefined, { renderer: 'canvas' });
  new ResizeObserver(() => chart.resize()).observe(el);
  return chart;
}
export { echarts };
