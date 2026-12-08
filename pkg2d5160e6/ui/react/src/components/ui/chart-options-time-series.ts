// Time Series Line Bar Chart (Figma set 43930-10492) and the dual y-axis tick alignment.
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';
import { ZOOM_HANDLE_OVERHANG } from '@/lib/echarts-zoom-handles';
import { xAxisTitleProps, yAxisTitleElements } from './chart-options-axes';
import { isDev } from './chart-options-dev';
import { CHART_EVENTS_SERIES_ID, axisTooltipFormatter } from './chart-options-tooltip';
import { cssVarReader } from '@/lib/css-var';

/* ──────────────────────────────────────────────────────────────────────
 * Time Series Line Bar Chart — Figma set 43930-10492.
 *
 *   Figma                         → code
 *   two y-axes {false,true}       → twoYAxes
 *   x data zoom {false,true}      → xZoom
 *   y data zoom {false,true}      → yZoom
 *   show events (boolean)         → events (non-empty = shown)
 *   chart type (43930-10855):
 *     type {single bar, grouped bar, stacked bar, basic line, smooth line}
 *                                 → type 'single-bar' | 'grouped-bar' | 'stacked-bar' | 'basic-line' | 'smooth-line'
 *     category count {1..4}       → series.length (single bar = 1; grouped/stacked = 2–4; lines = 1–4)
 *     show now line (boolean)     → nowLine (category index; omitted = hidden)
 *   y-axis title(s) / x-axis title → yAxisName / yAxisNameRight / xAxisName
 *
 * Combination constraint (the set draws 7 of 8): two y-axes + y zoom WITHOUT
 * x zoom is not drawn → y zoom is ignored (dev warning) in that case.
 *
 * Layout read from 43930:10493 / 44189:25981 / 43930:10794:
 *   title row L3 Bold 12/12 fg-primary · gap 12 · plot (8 top pad) ·
 *   gap 8 · x labels P3 12/16 · gap 12 · x title · [gap 12 · x zoom 16]
 *   y labels → 8 → plot; plot right pad 16 (single y-axis);
 *   y zoom rail 16 · gap 12 · y labels (rails both sides with two y-axes).
 * Events (_Chart Event Icon 43930-9928): 12px row on the plot baseline;
 *   triangle chart/danger · square chart/warning (r2) · circle chart/success,
 *   10px + 1px basic/border/border.
 * Now line: 1px solid chart/danger across the plot height.
 *
 * NOT YET MATCHED (pending designer decision, see parity registry):
 *   bar widths (eCharts defaults) and line colors (Figma binds primitives).
 * ──────────────────────────────────────────────────────────────────── */

export type TimeSeriesChartType =
  | 'single-bar'
  | 'grouped-bar'
  | 'stacked-bar'
  | 'basic-line'
  | 'smooth-line';

export interface TimeSeriesSeries {
  name: string;
  data: number[];
  /** Which y-axis the series reads (only with `twoYAxes`). Default `left`. */
  axis?: 'left' | 'right';
}

export type ChartEventType = 'triangle' | 'square' | 'circle';

export interface ChartEvent {
  /** Index into `categories`. */
  at: number;
  type: ChartEventType;
}

const SERIES_COUNT: Record<TimeSeriesChartType, [number, number]> = {
  'single-bar': [1, 1],
  'grouped-bar': [2, 4],
  'stacked-bar': [2, 4],
  'basic-line': [1, 4],
  'smooth-line': [1, 4],
};


/* ──────────────────────────────────────────────────────────────────────
 * Dual y-axis tick alignment.
 *
 * Both value axes draw gridlines (theme `valueAxis.splitLine`). eCharts
 * scales each axis independently, so a 0–70/10 left axis and a 0–50/10
 * right axis paint two interleaved gridline sets that each match only one
 * axis's labels. Fix: give both axes the SAME interval count with a "nice"
 * step each, so every gridline carries a round label on both sides
 * (e.g. 0–75/15 left + 0–50/10 right = 5 shared intervals).
 *
 * Non-negative data only. If either axis has negative values, falls back to
 * eCharts `alignTicks` (zero alignment across axes needs a different solve).
 * ──────────────────────────────────────────────────────────────────── */

const NICE_STEPS = [1, 1.5, 2, 2.5, 3, 5, 10];
const ALIGNED_INTERVAL_COUNTS = [4, 5, 6, 7];

function niceStep(raw: number): number {
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = NICE_STEPS.find((s) => s * mag >= raw - 1e-9) ?? 10;
  return Number((step * mag).toPrecision(12));
}

/**
 * `{ min, max, interval }` for a left + right value axis so both share one
 * gridline set. Spread each result into the matching `yAxis` entry.
 */
export function alignedDualAxisScales(
  left: number[],
  right: number[],
): [Record<string, unknown>, Record<string, unknown>] {
  const lMin = Math.min(0, ...left);
  const rMin = Math.min(0, ...right);
  if (lMin < 0 || rMin < 0) return [{}, { alignTicks: true }];

  const lMax = Math.max(...left, 0) || 1;
  const rMax = Math.max(...right, 0) || 1;
  let best = { n: 5, l: niceStep(lMax / 5), r: niceStep(rMax / 5), fill: -1 };
  for (const n of ALIGNED_INTERVAL_COUNTS) {
    const l = niceStep(lMax / n);
    const r = niceStep(rMax / n);
    // Higher = less empty headroom above the data on both axes.
    const fill = lMax / (n * l) + rMax / (n * r);
    if (fill > best.fill + 1e-9) best = { n, l, r, fill };
  }
  return [
    { min: 0, max: Number((best.n * best.l).toPrecision(12)), interval: best.l },
    { min: 0, max: Number((best.n * best.r).toPrecision(12)), interval: best.r },
  ];
}

/** Per-category totals (stacked) or raw values, flattened, for one axis. */
function axisExtentValues(series: TimeSeriesSeries[], stacked: boolean): number[] {
  if (!stacked) return series.flatMap((s) => s.data);
  const len = Math.max(0, ...series.map((s) => s.data.length));
  return Array.from({ length: len }, (_, i) => series.reduce((sum, s) => sum + (s.data[i] ?? 0), 0));
}

export function timeSeriesChartOption(args: {
  categories: (string | number)[];
  type: TimeSeriesChartType;
  series: TimeSeriesSeries[];
  twoYAxes?: boolean;
  xZoom?: boolean;
  yZoom?: boolean;
  xAxisName?: string;
  yAxisName?: string;
  /** Right y-axis title (only with `twoYAxes`). */
  yAxisNameRight?: string;
  /** Event markers on the baseline (Figma `show events`). */
  events?: ChartEvent[];
  /** Category index of the now line (Figma `show now line`). */
  nowLine?: number;
}): EChartsCoreOption {
  const { type, twoYAxes = false, xZoom = false } = args;

  const [minN, maxN] = SERIES_COUNT[type];
  if (isDev && (args.series.length < minN || args.series.length > maxN)) {
    console.warn(
      `[timeSeriesChartOption] type '${type}' takes ${minN === maxN ? minN : `${minN}–${maxN}`} series (Figma category count); got ${args.series.length}.`,
    );
  }
  const series = args.series.slice(0, maxN);

  // Figma does not draw two y-axes + y zoom without x zoom.
  let yZoom = args.yZoom ?? false;
  if (twoYAxes && yZoom && !xZoom) {
    if (isDev) {
      console.warn('[timeSeriesChartOption] two y-axes + y zoom requires x zoom (not drawn in Figma); y zoom ignored.');
    }
    yZoom = false;
  }

  const readVar = cssVarReader();
  const border = readVar('--c3-style-basic-border-border', '#e5e5e5');
  const danger = readVar('--c3-style-chart-danger', '#ef4444');
  const eventColor: Record<ChartEventType, string> = {
    triangle: danger,
    square: readVar('--c3-style-chart-warning', '#f59e0b'),
    circle: readVar('--c3-style-chart-success', '#16a34a'),
  };

  // ── Layout (px), from the node ─────────────────────────────────────────
  const RAIL = 16; // _Data Zoom thickness
  // Rails sit 1px in from the canvas edge: the handle's outside stroke overhangs
  // the track by 1px, and a canvas can't paint past its own edge (Figma doesn't
  // clip it). The grid grows by the same 1px so rail↔label gaps stay exact.
  const EDGE = ZOOM_HANDLE_OVERHANG;
  const GAP = 12; // spacing-3: title↔plot, labels↔x title, rail↔labels
  const TITLE = 12; // L3 line height
  const LABEL_GAP = 8; // spacing-2: labels ↔ plot
  const PLOT_PAD_TOP = 8;
  const PLOT_PAD_RIGHT = 16;
  const hasYTitle = !!(args.yAxisName || (twoYAxes && args.yAxisNameRight));
  const titleRow = hasYTitle ? TITLE + GAP : 0;
  const xTitle = args.xAxisName ? GAP + TITLE : 0;
  const xRail = xZoom ? GAP + RAIL + EDGE : 0;
  const leftRail = yZoom ? EDGE + RAIL + GAP : 0;
  const rightRail = yZoom && twoYAxes ? EDGE + RAIL + GAP : 0;
  // Grid rect = outer bound INCLUDING axis labels (containLabel), so the plot
  // sits LABEL_GAP inside it via axisLabel.margin.
  const grid = {
    containLabel: true,
    left: leftRail,
    right: twoYAxes ? rightRail : PLOT_PAD_RIGHT,
    top: titleRow + PLOT_PAD_TOP - LABEL_GAP, // top y label's upper half overhangs the first gridline
    bottom: xTitle + xRail,
  };

  const isBar = type.endsWith('bar');
  const labelStyle = { margin: LABEL_GAP, fontSize: 12, lineHeight: 16 };

  const yAxes: Record<string, unknown>[] = [{ type: 'value', axisLabel: labelStyle }];
  if (twoYAxes) {
    yAxes.push({ type: 'value', position: 'right', axisLabel: labelStyle });
    // One shared gridline set (see alignedDualAxisScales). A fixed interval
    // can't follow y zoom, so zoomable charts use eCharts alignTicks instead.
    if (yZoom) {
      yAxes[1].alignTicks = true;
    } else {
      const stacked = type === 'stacked-bar';
      const [l, r] = alignedDualAxisScales(
        axisExtentValues(series.filter((s) => s.axis !== 'right'), stacked),
        axisExtentValues(series.filter((s) => s.axis === 'right'), stacked),
      );
      Object.assign(yAxes[0], l);
      Object.assign(yAxes[1], r);
    }
  }

  const events = args.events ?? [];
  const eventsAxisIndex = yAxes.length;
  if (events.length) {
    // Hidden 0–1 axis so markers always sit on the baseline, whatever the data / y zoom.
    yAxes.push({ type: 'value', min: 0, max: 1, show: false, splitLine: { show: false } });
  }

  const ecSeries: Record<string, unknown>[] = series.map((s, i) => ({
    name: s.name,
    type: isBar ? 'bar' : 'line',
    data: s.data,
    yAxisIndex: twoYAxes && s.axis === 'right' ? 1 : 0,
    stack: type === 'stacked-bar' ? 'total' : undefined,
    smooth: type === 'smooth-line',
    markLine:
      i === 0 && args.nowLine != null
        ? {
            silent: true,
            symbol: ['none', 'none'],
            label: { show: false },
            emphasis: { disabled: true },
            lineStyle: { color: danger, width: 1, type: 'solid' },
            data: [{ xAxis: args.nowLine }],
          }
        : undefined,
  }));

  if (events.length) {
    const SQUARE_R2 = 'path://M2,0h6a2,2 0 0 1 2,2v6a2,2 0 0 1 -2,2h-6a2,2 0 0 1 -2,-2v-6a2,2 0 0 1 2,-2z';
    ecSeries.push({
      id: CHART_EVENTS_SERIES_ID,
      type: 'scatter',
      yAxisIndex: eventsAxisIndex,
      clip: false,
      z: 5,
      emphasis: { disabled: true },
      data: events.map((e) => ({
        value: [e.at, 0],
        symbol: e.type === 'triangle' ? 'triangle' : e.type === 'square' ? SQUARE_R2 : 'circle',
        symbolSize: e.type === 'triangle' ? [12, 10] : 10,
        itemStyle: { color: eventColor[e.type], borderColor: border, borderWidth: 1 },
      })),
    });
  }

  const dataZoom: Record<string, unknown>[] = [];
  const slider = { type: 'slider', brushSelect: false };
  if (xZoom) {
    dataZoom.push({ ...slider, xAxisIndex: 0, height: RAIL, bottom: EDGE });
    dataZoom.push({ type: 'inside', xAxisIndex: 0 });
  }
  if (yZoom) {
    dataZoom.push({ ...slider, yAxisIndex: 0, width: RAIL, left: EDGE });
    dataZoom.push({ type: 'inside', yAxisIndex: 0 });
    if (twoYAxes) {
      dataZoom.push({ ...slider, yAxisIndex: 1, width: RAIL, right: EDGE });
      dataZoom.push({ type: 'inside', yAxisIndex: 1 });
    }
  }

  // Axis titles: C3 Bold/Label/L3 (600 12/12) fg-primary (shared helper).
  const titles = yAxisTitleElements({
    left: args.yAxisName,
    right: twoYAxes ? args.yAxisNameRight : undefined,
    leftInset: leftRail,
    rightInset: rightRail,
  });
  // x title = the shared centered `_X Axis Label` row (xAxisTitleProps). The
  // grid's bottom already reserves its row (containLabel only wraps axis labels).
  const xName = xAxisTitleProps(args.xAxisName);

  return {
    tooltip: { trigger: 'axis', formatter: axisTooltipFormatter, ...(isBar ? { axisPointer: { type: 'shadow' } } : {}) },
    legend: { show: series.length > 1 },
    grid,
    xAxis: { type: 'category', data: args.categories, boundaryGap: isBar, axisLabel: labelStyle, ...xName },
    yAxis: yAxes,
    dataZoom: dataZoom.length ? dataZoom : undefined,
    graphic: titles.length ? { elements: titles } : undefined,
    series: ecSeries,
  };
}
