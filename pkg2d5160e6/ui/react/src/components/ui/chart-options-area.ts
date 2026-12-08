// Area Chart (Figma set 43930-15529 + chart types `_areaChartType` 43930-15873).
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';
import { isDev } from './chart-options-dev';
import {
  alignedDualAxisScales,
  timeSeriesChartOption,
  type ChartEvent,
} from './chart-options-time-series';
import { CHART_EVENTS_SERIES_ID } from './chart-options-tooltip';

/* ──────────────────────────────────────────────────────────────────────
 * Area Chart — Figma set 43930-15529.
 *
 *   Figma                          → code
 *   two y-axes {false,true}        → twoYAxes
 *   x data zoom {false,true}       → xZoom
 *   y data zoom {false,true}       → yZoom
 *   show events (boolean)          → events (non-empty = shown)
 *   chart type `_areaChartType` (43930-15873):
 *     style {1,2,3}                → type 'stacked'   (one layout drawn with three sample data
 *                                    sets; the data is a prop — approved 2026-10-19)
 *     style 4                      → type 'percent'   (100% stacked)
 *     style 5                      → type 'diverging' (one series, split at zero)
 *     smooth {false,true}          → smooth (drawn for styles 1–3 only → 'stacked' only)
 *   the 1px chart/danger line in styles 1–3 → line (optional overlay; reads the right
 *                                    axis with two y-axes — approved 2026-10-19)
 *
 * Paints read from 43930-15873 (every variant):
 *   stacked  — bands chart/chart-1 (bottom) … chart/chart-4, fill at 50% opacity +
 *              1px CENTER stroke in the same color at 100%; miter joins.
 *   percent  — same bands and fill, NO stroke (43930:15896).
 *   diverging— chart/accent; above zero 100%, below zero 50%; no stroke (43930:15913).
 *   line     — 1px chart/danger, no fill, no markers.
 * Series count: Figma draws exactly 4 bands; code takes 1–4 (approved), diverging 1.
 *
 * Layout, axis titles, zoom rails, events and the undrawn-combination rule are the
 * Time Series Line Bar Chart's (same axes + geometry: 43930:15530 = 43930:10493,
 * 845×486) → built on timeSeriesChartOption.
 * ──────────────────────────────────────────────────────────────────── */

export type AreaChartType = 'stacked' | 'percent' | 'diverging';

export interface AreaSeries {
  name: string;
  data: number[];
}

/** The overlay line (Figma styles 1–3: 1px chart/danger). */
export interface AreaLine {
  name: string;
  data: number[];
}

const MAX_SERIES: Record<AreaChartType, number> = { stacked: 4, percent: 4, diverging: 1 };

/** Each column as a share of its total (Figma style 4: the stack fills the plot). */
function toPercent(series: AreaSeries[]): AreaSeries[] {
  const len = Math.max(0, ...series.map((s) => s.data.length));
  const totals = Array.from({ length: len }, (_, i) =>
    series.reduce((sum, s) => sum + Math.max(0, s.data[i] ?? 0), 0),
  );
  return series.map((s) => ({
    ...s,
    data: s.data.map((v, i) => (totals[i] ? Math.round((Math.max(0, v) / totals[i]) * 1e4) / 100 : 0)),
  }));
}

export function areaChartOption(args: {
  categories: (string | number)[];
  /** Figma `_areaChartType` `style`: 1–3 → `stacked`, 4 → `percent`, 5 → `diverging`. Default `stacked`. */
  type?: AreaChartType;
  /** Bands, bottom → top (chart/chart-1 … chart/chart-4). `diverging` takes one. */
  series: AreaSeries[];
  /** Figma `_areaChartType` `smooth`. Drawn for `stacked` only. */
  smooth?: boolean;
  /** Overlay line (`stacked` only). Reads the right axis with `twoYAxes`. */
  line?: AreaLine;
  twoYAxes?: boolean;
  xZoom?: boolean;
  yZoom?: boolean;
  xAxisName?: string;
  yAxisName?: string;
  /** Right y-axis title (only with `twoYAxes`). */
  yAxisNameRight?: string;
  /** Event markers on the baseline (Figma `show events`). */
  events?: ChartEvent[];
  /** Fixed left y scale. Default: eCharts nice scale (`percent`: 0–100). */
  yAxis?: { min?: number; max?: number; interval?: number };
}): EChartsCoreOption {
  const { type = 'stacked', twoYAxes = false } = args;
  const warn = (msg: string) => isDev && console.warn(`[areaChartOption] ${msg}`);

  let smooth = args.smooth ?? false;
  if (smooth && type !== 'stacked') {
    warn(`smooth is drawn for type 'stacked' only (43930-15873); ignored for '${type}'.`);
    smooth = false;
  }
  let line = args.line;
  if (line && type !== 'stacked') {
    warn(`line is drawn for type 'stacked' only (43930-15873); ignored for '${type}'.`);
    line = undefined;
  }
  if (twoYAxes && !line) warn('two y-axes: the right axis reads `line`; pass one.');

  const max = MAX_SERIES[type];
  if (args.series.length < 1 || args.series.length > max) {
    warn(`type '${type}' takes ${max === 1 ? '1' : `1–${max}`} series; got ${args.series.length}.`);
  }
  let bands = args.series.slice(0, max);
  if (type === 'percent') bands = toPercent(bands);

  // Shared Time Series layout: titles, rails, events, undrawn combo (two y-axes + y zoom
  // without x zoom → y zoom ignored). Bands go in as lines; turned into areas below.
  const base = timeSeriesChartOption({
    categories: args.categories,
    type: smooth ? 'smooth-line' : 'basic-line',
    series: bands,
    twoYAxes,
    xZoom: args.xZoom,
    yZoom: args.yZoom,
    xAxisName: args.xAxisName,
    yAxisName: args.yAxisName,
    yAxisNameRight: args.yAxisNameRight,
    events: args.events,
  }) as Record<string, unknown>;
  const yZoomOn = ((base.dataZoom as Record<string, unknown>[] | undefined) ?? []).some(
    (z) => z.yAxisIndex != null,
  );

  const baseSeries = base.series as Record<string, unknown>[];
  const eventSeries = baseSeries.filter((s) => s.id === CHART_EVENTS_SERIES_ID);
  const stacked = type !== 'diverging';

  const areas = baseSeries
    .filter((s) => s.id !== CHART_EVENTS_SERIES_ID)
    .map((s) => ({
      ...s,
      stack: stacked ? 'total' : undefined,
      // Figma: every band is a 50%-opacity fill (layer opacity 0.5); diverging carries
      // its alpha in the visualMap colors instead.
      areaStyle: { opacity: stacked ? 0.5 : 1 },
      // Stroke: 1px in the band color (stacked); none for percent / diverging.
      lineStyle: { width: type === 'stacked' ? 1 : 0 },
      emphasis: { disabled: true },
    }));

  const yAxes = base.yAxis as Record<string, unknown>[];
  if (type === 'percent') Object.assign(yAxes[0], { min: 0, max: 100 });

  const ecSeries: Record<string, unknown>[] = [...areas];
  if (line) {
    // A token, resolved per theme by <Chart> (a cached option follows a theme flip).
    const danger = 'var(--c3-style-chart-danger)';
    ecSeries.push({
      name: line.name,
      type: 'line',
      data: line.data,
      yAxisIndex: twoYAxes ? 1 : 0,
      smooth,
      showSymbol: false,
      lineStyle: { width: 1, color: danger },
      itemStyle: { color: danger },
      emphasis: { disabled: true },
      z: 3,
    });
    // One shared gridline set: left = the stack's column totals, right = the line.
    if (twoYAxes && !yZoomOn) {
      const len = Math.max(0, ...bands.map((b) => b.data.length));
      const totals = Array.from({ length: len }, (_, i) => bands.reduce((sum, b) => sum + (b.data[i] ?? 0), 0));
      const [l, r] = alignedDualAxisScales(totals, line.data);
      Object.assign(yAxes[0], l);
      Object.assign(yAxes[1], r);
    }
  }
  ecSeries.push(...eventSeries);
  if (args.yAxis) Object.assign(yAxes[0], args.yAxis);

  const option: Record<string, unknown> = {
    ...base,
    legend: { show: areas.length + (line ? 1 : 0) > 1 },
    series: ecSeries,
  };

  // Areas run edge to edge (boundaryGap false, as drawn), so the last x label is centered
  // ON the plot's right edge. Figma lets it overhang into the 16px right pad (43930:15530:
  // plot 39 → 829 of 845; the `_Axis Value` labels are 0-wide and never move the plot).
  // `containLabel` would shrink the plot by the label's half width (+2px eCharts slack), so
  // the right outer bound sits one pad-width past the canvas: the plot keeps its 16px pad.
  if (!twoYAxes) {
    const grid = base.grid as Record<string, unknown>;
    option.grid = {
      ...grid,
      containLabel: false,
      outerBoundsMode: 'auto',
      outerBoundsContain: 'axisLabel',
      outerBounds: { left: grid.left, top: grid.top, bottom: grid.bottom, right: -(grid.right as number) },
    };
  }

  if (type === 'diverging') {
    // Figma 43930:15913: chart/accent above zero at 100%, below zero at 50%.
    // Pieces need finite bounds: open-ended ones crash eCharts' line gradient
    // (getVisualGradient reads `coord` of an empty stop list).
    // Tokens, resolved per theme by <Chart>. opacity/accent/50 is chart/accent
    // at 50% in both modes (blue-600 / blue-300 @ 0.5), so no alpha math here.
    const values = bands[0]?.data ?? [];
    const bound = Math.max(1, ...values.map((v) => Math.abs(v))) * 10;
    option.visualMap = {
      show: false,
      type: 'piecewise',
      seriesIndex: 0,
      dimension: 1,
      pieces: [
        { gt: 0, lte: bound, color: 'var(--c3-style-chart-accent)' },
        { gte: -bound, lte: 0, color: 'var(--c3-style-opacity-accent-50)' },
      ],
    };
  }

  return option;
}
