// Deprecated line / bar builders. Neither traces to a Figma node; use `timeSeriesChartOption`.
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';
import { yAxisTitleOption } from './chart-options-axes';
import { axisTooltipFormatter } from './chart-options-tooltip';

export interface LineSeries {
  name: string;
  data: number[];
  /** "smooth" = curved line; "step" = step chart. Default: straight. */
  variant?: 'straight' | 'smooth' | 'step';
  /** Render as filled area instead of line. */
  area?: boolean;
}

/**
 * @deprecated Doesn't trace to a Figma node. Use `timeSeriesChartOption` with
 * `type: 'basic-line' | 'smooth-line'` (Figma set 43930-10492). Remaining
 * callers: ComparisonPage / DashboardPage stories (to be re-grounded).
 */
export function lineChartOption(args: {
  categories: (string | number)[];
  series: LineSeries[];
  yAxisName?: string;
}): EChartsCoreOption {
  return {
    tooltip: { trigger: 'axis', formatter: axisTooltipFormatter },
    legend: { show: args.series.length > 1 },
    xAxis: { type: 'category', data: args.categories, boundaryGap: false },
    yAxis: { type: 'value' },
    ...yAxisTitleOption({ left: args.yAxisName }),
    series: args.series.map((s) => ({
      name: s.name,
      type: 'line',
      data: s.data,
      smooth: s.variant === 'smooth',
      step: s.variant === 'step' ? 'middle' : undefined,
      areaStyle: s.area ? { opacity: 0.18 } : undefined,
    })),
  };
}

export interface BarSeries {
  name: string;
  data: number[];
  /** Stack id. Series sharing a stack id render stacked. */
  stack?: string;
}

/**
 * @deprecated Doesn't trace to a Figma node. Use `timeSeriesChartOption` with
 * `type: 'single-bar' | 'grouped-bar' | 'stacked-bar'` (Figma set 43930-10492).
 * Remaining caller: ComparisonPage stories (to be re-grounded).
 */
export function barChartOption(args: {
  categories: (string | number)[];
  series: BarSeries[];
  yAxisName?: string;
}): EChartsCoreOption {
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: axisTooltipFormatter },
    legend: { show: args.series.length > 1 },
    xAxis: { type: 'category', data: args.categories },
    yAxis: { type: 'value' },
    ...yAxisTitleOption({ left: args.yAxisName }),
    // Bars are square-cornered per the theme default. Stacked groups
    // read as one solid column without the "stacked tiles" effect a
    // per-series radius would cause.
    series: args.series.map((s) => ({
      name: s.name,
      type: 'bar',
      data: s.data,
      stack: s.stack,
    })),
  };
}
