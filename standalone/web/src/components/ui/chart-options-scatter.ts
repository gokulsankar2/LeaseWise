// Scatter / bubble chart.
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';
import { ZOOM_HANDLE_OVERHANG } from '@/lib/echarts-zoom-handles';
import { HORIZONTAL_VALUE_AXIS_LABEL, xAxisTitleProps, yAxisTitleElements } from './chart-options-axes';
import { isDev } from './chart-options-dev';
import { cssVarReader } from '@/lib/css-var';

/* ──────────────────────────────────────────────────────────────────────
 * Scatter plot — Figma "Scatter Plot Chart" set 43930:14715 (axes x-axis
 * zoom × y-axis zoom + boolean `size selector`) and its plot-type set
 * `_scatterPlotType` 43930:14837 (`version` = normal / filtered / no size
 * selector / no category / single size with trend line / single size range).
 *
 * Read from the nodes:
 *   - Both axes are VALUE axes with gridlines on both (horizontal `Grid`
 *     Separators + the vertical `column` borders of the Data slot), 1px
 *     basic/border/border — the theme's valueAxis splitLine.
 *   - Marks are ELLIPSEs, no stroke, layer opacity 80%. Bubble diameters in
 *     the drawn instances run 5 → 80px (43930:14838); single-size dots are
 *     13px (43930:15034 / 43930:15102).
 *   - Colors bind chart roles: chart/chart-1…8, chart/accent (no size
 *     selector), chart/neutral (filtered-out points, 43930:14887),
 *     chart/danger (trend-line dots).
 *   - Trend line (43930:15047): 1px LINE, chart/chart-7.
 *   - Range bands (43930:15102): Data-slot columns filled deco/orange/bg,
 *     deco/cyan/bg, deco/lime/bg; the vertical column borders stay on top of
 *     the fill, the horizontal grid sits under it; dots in each band take
 *     one chart color (chart-7 / chart-6 / chart-5).
 *   - Layout = the cartesian frame shared with time series / histogram:
 *     y title row 12 + gap 12, plot top pad 8, right pad 16, y labels 8px
 *     from the plot, x labels 16 + gap 12 + x title 12. x zoom: 16px
 *     `_Data Zoom` rail 8px below the x-axis block (43930:14777). y zoom: 16px
 *     rail at the left edge, 12px to the y labels, spanning the plot
 *     (43930:14806). Figma draws y zoom ONLY together with x zoom.
 * ──────────────────────────────────────────────────────────────────── */

/** Chart role colors a scatter series / range may bind (`--c3-style-chart-<key>`). */
export type ScatterColor =
  | 'chart-1'
  | 'chart-2'
  | 'chart-3'
  | 'chart-4'
  | 'chart-5'
  | 'chart-6'
  | 'chart-7'
  | 'chart-8'
  | 'accent'
  | 'neutral'
  | 'danger';

/** Range band fills drawn in 43930:15102 (`--c3-style-deco-<tone>-bg`). */
export type ScatterRangeTone = 'orange' | 'cyan' | 'lime';

/** `[x, y]` or `[x, y, size]` — `size` drives the bubble diameter. */
export type ScatterPoint = [x: number, y: number, size?: number];

export interface ScatterSeries {
  name: string;
  data: ScatterPoint[];
  /** Mark color. Default: the theme palette (chart-1, chart-2, …) by series order. */
  color?: ScatterColor;
}

export interface ScatterRange {
  /** Band start / end, in x-axis units. */
  from: number;
  to: number;
  /** Band background. */
  tone: ScatterRangeTone;
  /** Color of every point whose x falls in the band. */
  color: ScatterColor;
}

export interface ScatterAxisScale {
  min?: number;
  max?: number;
  interval?: number;
}

/** Single-size dot diameter — 13px in 43930:15034 / 43930:15102. */
export const SCATTER_SYMBOL_SIZE = 13;
/** Bubble diameter range — 5 → 80px in 43930:14838. */
export const SCATTER_SIZE_RANGE: [number, number] = [5, 80];
/** Mark layer opacity — 80% on every ellipse in 43930:14837. */
export const SCATTER_MARK_OPACITY = 0.8;
/** Series ids of the internal trend-line / range-band series. */
export const SCATTER_TREND_SERIES_ID = '__c3-scatter-trend';
export const SCATTER_RANGES_SERIES_ID = '__c3-scatter-ranges';

/** `[min, max]` of the `size` values across every series, or null when no point has a size. */
export function scatterSizeExtent(series: ScatterSeries[]): [number, number] | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of series) {
    for (const p of s.data) {
      if (p[2] == null) continue;
      lo = Math.min(lo, p[2]);
      hi = Math.max(hi, p[2]);
    }
  }
  return lo === Infinity ? null : [lo, hi];
}

/** Least-squares fit y = a + b·x; null for fewer than 2 distinct x values. */
function linearFit(points: ScatterPoint[]): { a: number; b: number } | null {
  const n = points.length;
  if (n < 2) return null;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const [x, y] of points) {
    sx += x;
    sy += y;
    sxx += x * x;
    sxy += x * y;
  }
  const d = n * sxx - sx * sx;
  if (d === 0) return null;
  const b = (n * sxy - sx * sy) / d;
  return { a: (sy - b * sx) / n, b };
}

export function scatterChartOption(args: {
  series: ScatterSeries[];
  xAxisName?: string;
  yAxisName?: string;
  /** Fixed x scale (min / max / interval). Default: eCharts nice scale. */
  xAxis?: ScatterAxisScale;
  /** Fixed y scale (min / max / interval). Default: eCharts nice scale. */
  yAxis?: ScatterAxisScale;
  /** Figma `x-axis zoom`. */
  xZoom?: boolean;
  /** Figma `y-axis zoom` — drawn only with x zoom; ignored (dev warning) without it. */
  yZoom?: boolean;
  /** Bubble diameter range in px, mapped linearly from the size extent. Default 5 → 80. */
  sizeRange?: [number, number];
  /** Diameter of a point with no `size`. Default 13. */
  symbolSize?: number;
  /** Size-selector range (size units). Points outside it render chart/neutral. */
  sizeFilter?: [number, number];
  /** Per-point filter — return false to render the point chart/neutral (Figma `filtered`). */
  filter?: (point: ScatterPoint, seriesIndex: number, dataIndex: number) => boolean;
  /** Least-squares trend line over every in-filter point (1px chart/chart-7). */
  trendLine?: boolean;
  /** Background bands on the x-axis; points inside a band take its color. */
  ranges?: ScatterRange[];
}): EChartsCoreOption {
  const xZoom = args.xZoom ?? false;
  let yZoom = args.yZoom ?? false;
  if (yZoom && !xZoom) {
    if (isDev) console.warn('[scatterChartOption] y zoom requires x zoom (not drawn in Figma); y zoom ignored.');
    yZoom = false;
  }

  const readVar = cssVarReader();
  const color = (key: ScatterColor) => readVar(`--c3-style-chart-${key}`, '#a3a3a3');
  const neutral = color('neutral');
  const ranges = args.ranges ?? [];
  const rangeAt = (x: number) => ranges.find((r) => x >= r.from && x <= r.to);

  const [minPx, maxPx] = args.sizeRange ?? SCATTER_SIZE_RANGE;
  const fixed = args.symbolSize ?? SCATTER_SYMBOL_SIZE;
  const extent = scatterSizeExtent(args.series);
  const diameter = (size: number | undefined) => {
    if (size == null || !extent) return fixed;
    const [lo, hi] = extent;
    return hi === lo ? maxPx : minPx + ((size - lo) / (hi - lo)) * (maxPx - minPx);
  };
  const inFilter = (p: ScatterPoint, si: number, di: number) => {
    if (args.sizeFilter && p[2] != null && (p[2] < args.sizeFilter[0] || p[2] > args.sizeFilter[1])) return false;
    return args.filter ? args.filter(p, si, di) : true;
  };

  const kept: ScatterPoint[] = [];
  const ecSeries: Record<string, unknown>[] = args.series.map((s, si) => ({
    name: s.name,
    type: 'scatter',
    itemStyle: { opacity: SCATTER_MARK_OPACITY, ...(s.color ? { color: color(s.color) } : {}) },
    // Figma draws no hover state for a mark; keep its size on hover.
    emphasis: { scale: false },
    data: s.data.map((p, di) => {
      const keep = inFilter(p, si, di);
      if (keep) kept.push(p);
      const band = rangeAt(p[0]);
      const fill = !keep ? neutral : band ? color(band.color) : undefined;
      return {
        value: p,
        symbolSize: diameter(p[2]),
        ...(fill ? { itemStyle: { color: fill } } : {}),
      };
    }),
  }));

  if (ranges.length) {
    // Empty carrier series for the bands, below the x gridlines (xAxis z 1.5)
    // but above the y gridlines (z 0) — the node's column fills cover the
    // horizontal grid while the column borders stay visible.
    ecSeries.push({
      id: SCATTER_RANGES_SERIES_ID,
      type: 'scatter',
      data: [],
      silent: true,
      z: 1,
      tooltip: { show: false },
      markArea: {
        silent: true,
        label: { show: false },
        emphasis: { disabled: true },
        data: ranges.map((r) => [
          { xAxis: r.from, itemStyle: { color: readVar(`--c3-style-deco-${r.tone}-bg`, '#f5f5f5') } },
          { xAxis: r.to },
        ]),
      },
    });
  }

  if (args.trendLine) {
    const fit = linearFit(kept);
    if (fit) {
      const xs = kept.map((p) => p[0]);
      const x0 = Math.min(...xs);
      const x1 = Math.max(...xs);
      ecSeries.push({
        id: SCATTER_TREND_SERIES_ID,
        type: 'line',
        silent: true,
        z: 3,
        symbol: 'none',
        tooltip: { show: false },
        emphasis: { disabled: true },
        lineStyle: { color: color('chart-7'), width: 1, type: 'solid' },
        data: [
          [x0, fit.a + fit.b * x0],
          [x1, fit.a + fit.b * x1],
        ],
      });
    }
  }

  // ── Layout (px), from 43930:14716 / 43930:14777 / 43930:14806 ──────────
  const RAIL = 16;
  const EDGE = ZOOM_HANDLE_OVERHANG;
  const GAP = 12;
  const TITLE = 12;
  const LABEL_GAP = 8;
  const PLOT_PAD_TOP = 8;
  const PLOT_PAD_RIGHT = 16;
  const X_RAIL_GAP = 8; // `vertical plot area` gap: x-axis block → rail
  const titleRow = args.yAxisName ? TITLE + GAP : 0;
  const xTitle = args.xAxisName ? GAP + TITLE : 0;
  const leftRail = yZoom ? EDGE + RAIL + GAP : 0;
  const grid = {
    containLabel: true,
    left: leftRail,
    right: PLOT_PAD_RIGHT,
    top: titleRow + PLOT_PAD_TOP - LABEL_GAP, // top y label's upper half overhangs the first gridline
    bottom: xTitle + (xZoom ? X_RAIL_GAP + RAIL + EDGE : 0),
  };
  const labelStyle = { margin: LABEL_GAP, fontSize: 12, lineHeight: 16 };

  const dataZoom: Record<string, unknown>[] = [];
  if (xZoom) {
    dataZoom.push({ type: 'slider', xAxisIndex: 0, height: RAIL, bottom: EDGE, filterMode: 'empty' });
    dataZoom.push({ type: 'inside', xAxisIndex: 0, filterMode: 'empty' });
  }
  if (yZoom) {
    dataZoom.push({ type: 'slider', yAxisIndex: 0, width: RAIL, left: EDGE, filterMode: 'empty' });
    dataZoom.push({ type: 'inside', yAxisIndex: 0, filterMode: 'empty' });
  }

  const titles = yAxisTitleElements({ left: args.yAxisName, leftInset: leftRail });

  return {
    tooltip: { trigger: 'item' },
    // Categories → the Ion ChartLegend below the canvas (Chart Example 46463:75367).
    legend: { show: args.series.length > 1, data: args.series.map((s) => s.name) },
    grid,
    xAxis: {
      type: 'value',
      ...args.xAxis,
      // Above the range bands so the column borders stay visible (43930:15102).
      z: ranges.length ? 1.5 : undefined,
      // Max label ends at the plot edge (same approved treatment as the
      // horizontal histogram's value x-axis — HORIZONTAL_VALUE_AXIS_LABEL).
      axisLabel: { ...labelStyle, ...HORIZONTAL_VALUE_AXIS_LABEL },
      ...xAxisTitleProps(args.xAxisName),
    },
    yAxis: { type: 'value', ...args.yAxis, axisLabel: labelStyle },
    dataZoom: dataZoom.length ? dataZoom : undefined,
    graphic: titles.length ? { elements: titles } : undefined,
    series: ecSeries,
  };
}
