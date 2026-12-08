// Waterfall chart (rendered by `ui/waterfall-chart.tsx`).
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';
import { readColor } from '@/lib/echarts-theme';
import { X_AXIS_TITLE_ROW, Y_AXIS_TITLE_ROW, xAxisTitleProps, yAxisTitleElements } from './chart-options-axes';
import { isDev } from './chart-options-dev';

/* ──────────────────────────────────────────────────────────────────────
 * Waterfall Chart — Figma "Waterfall Chart" 44523:5821 + chart-type set
 * `_waterfallChartType` 44523:5890 + block set `_waterfall Block` 45833:2127.
 *
 *   Figma                                   → code
 *   _waterfallChartType version             → version
 *     standard (44523:6000) / positive (44523:5891) → 'standard' | 'positive'
 *   _waterfallChartType labels (BOOLEAN, default true) → labels
 *   Data SLOT (one `column` per step)       → data (steps, left → right)
 *   _waterfall Block First / Last / Increase / Decrease → derived per step:
 *     First = index 0, Last = a `total` step, Increase / Decrease = sign
 *   _ Y Axis Label / _X Axis Label          → yAxisName / xAxisName
 *
 * Read from the nodes (use_figma):
 *   - Each column = 1/n of the plot; the block is a 4-column grid, the Shape
 *     spans columns 2–3 → bar = 50% of the column, centered, radius 0.
 *   - Fills: standard → Increase chart/success, Decrease chart/danger;
 *     positive → chart/chart-1…8 by step order (cycling); the Last (total)
 *     block → chart/chart-3 in both versions. A step runs from the previous
 *     running total to the new one; the total runs from 0.
 *   - Connectors (Lines-Left / Lines-Right): 1px dashed [2, 2]
 *     basic/border/neutral, at the running total, from one bar's right edge
 *     to the next bar's left edge (the outer column quarters).
 *   - Value label: C3 Regular/Label/L3 (500 12/12) basic/fg/primary, centered
 *     on the bar; 4px above the bar (y −16, h 12) for Increase and the total,
 *     4px below (y h+4) for Decrease.
 *   - Layout 845×486 (44523:5821): title row 12 + gap 12; y labels (31) gap 8;
 *     plot to the right edge (no right pad); plot top pad 8; 11 gridlines
 *     (basic/border/border, the bottom one is the baseline, no axis line, no
 *     column borders); plot · gap 8 · x labels 16 · gap 12 · x title 12.
 *   - Hidden `datazoom` / `events` frames in 44523:5821 have no component
 *     property → not exposed.
 * ──────────────────────────────────────────────────────────────────── */

export type WaterfallVersion = 'standard' | 'positive';

export interface WaterfallStep {
  /** Column label (x-axis). */
  label: string;
  /** Change from the previous running total. Ignored when `total` is set. */
  value?: number;
  /** Draw the running total from 0 (Figma `Last` block, chart/chart-3). */
  total?: boolean;
}

export interface WaterfallAxisScale {
  min?: number;
  max?: number;
  interval?: number;
}

/** Bar width as a share of its column — Shape spans 2 of the block's 4 grid columns. */
const WATERFALL_BAR_RATIO = 0.5;
/** Value label ↔ bar gap — label y −16 with a 12px line box (45833:2126). */
const WATERFALL_LABEL_GAP = 4;
const WATERFALL_FONT = `500 12px 'Inter Variable', Inter, sans-serif`;

/** One resolved block: where it starts / ends and what it shows. */
export interface WaterfallBlock {
  label: string;
  start: number;
  end: number;
  /** The step's change, or the running total for a total block. */
  value: number;
  kind: 'increase' | 'decrease' | 'total';
  /** `--c3-style-chart-*` token the block paints. */
  colorVar: string;
}

/** Resolve steps into blocks (running totals + colors). Pure — unit-testable. */
export function waterfallBlocks(steps: WaterfallStep[], version: WaterfallVersion = 'standard'): WaterfallBlock[] {
  let running = 0;
  let stepIndex = 0;
  return steps.map((s) => {
    if (s.total) {
      return { label: s.label, start: 0, end: running, value: running, kind: 'total', colorVar: '--c3-style-chart-chart-3' };
    }
    const v = s.value ?? 0;
    const start = running;
    running += v;
    const kind = v < 0 ? 'decrease' : 'increase';
    const colorVar =
      version === 'positive'
        ? `--c3-style-chart-chart-${(stepIndex % 8) + 1}`
        : kind === 'decrease'
          ? '--c3-style-chart-danger'
          : '--c3-style-chart-success';
    stepIndex += 1;
    return { label: s.label, start, end: running, value: v, kind, colorVar };
  });
}

type CustomApi = {
  value: (dim: number) => number;
  coord: (v: [number, number]) => [number, number];
  size: (v: [number, number]) => [number, number];
  visual: (key: string) => unknown;
};

export function waterfallChartOption(args: {
  data: WaterfallStep[];
  /** Figma `_waterfallChartType` version. Default `standard`. */
  version?: WaterfallVersion;
  /** Figma `labels` — the value label on each bar. Default true. */
  labels?: boolean;
  /** Formats the value labels and the hover value. Default `toLocaleString()`. */
  valueFormatter?: (value: number) => string;
  /** Fixed y scale (min / max / interval). Default: eCharts nice scale. */
  yAxis?: WaterfallAxisScale;
  xAxisName?: string;
  yAxisName?: string;
  /** Series name — the hover popover title. */
  seriesName?: string;
}): EChartsCoreOption {
  const version = args.version ?? 'standard';
  const showLabels = args.labels ?? true;
  const fmt = args.valueFormatter ?? ((v: number) => v.toLocaleString());
  const blocks = waterfallBlocks(args.data, version);
  if (isDev && version === 'positive' && blocks.some((b) => b.kind === 'decrease')) {
    console.warn('[waterfallChartOption] version "positive" draws increases only (Figma 44523:5891); a decrease is colored by step order.');
  }

  // Colors the canvas can't read as CSS vars, resolved at render time so a
  // theme flip (re-init → re-render) picks up the new mode's values.
  const cssColor = (name: string, fallback: string) => readColor(name) || fallback;

  // value dims: [index, start, end, isTotal (1/0), isDecrease (1/0), shown value]
  // — the shown value is LAST: chartPopoverData reads the last element.
  const VALUE = 5;
  const renderItem = (_params: unknown, api: CustomApi) => {
    const i = api.value(0);
    const start = api.value(1);
    const end = api.value(2);
    const isTotal = api.value(3) === 1;
    const isDecrease = api.value(4) === 1;
    const band = api.size([1, 0])[0];
    const w = band * WATERFALL_BAR_RATIO;
    const [cx, y0] = api.coord([i, start]);
    const [, y1] = api.coord([i, end]);
    const top = Math.min(y0, y1);
    const bottom = Math.max(y0, y1);
    const children: Record<string, unknown>[] = [
      {
        type: 'rect',
        shape: { x: cx - w / 2, y: top, width: w, height: bottom - top },
        style: { fill: api.visual('color') as string },
      },
    ];
    // Connector to the next block, at this block's running total.
    if (i < blocks.length - 1) {
      const y = Math.round(y1) + 0.5;
      children.push({
        type: 'line',
        silent: true,
        shape: { x1: cx + w / 2, y1: y, x2: cx + band - w / 2, y2: y },
        style: { stroke: cssColor('--c3-style-basic-border-neutral', '#525252'), lineWidth: 1, lineDash: [2, 2] },
      });
    }
    if (showLabels) {
      const below = isDecrease && !isTotal;
      children.push({
        type: 'text',
        silent: true,
        style: {
          text: fmt(api.value(VALUE)),
          x: cx,
          y: below ? bottom + WATERFALL_LABEL_GAP : top - WATERFALL_LABEL_GAP,
          align: 'center',
          verticalAlign: below ? 'top' : 'bottom',
          font: WATERFALL_FONT,
          lineHeight: 12,
          fill: cssColor('--c3-style-basic-fg-primary', '#0a0a0a'),
        },
      });
    }
    return { type: 'group', children };
  };

  // ── Layout (px), from 44523:5821 ───────────────────────────────────────
  // containLabel (theme): the top y label's upper half (8) = the plot's 8px
  // top pad, so the first gridline lands at title row + 8.
  const grid = {
    left: 0,
    right: 0,
    top: args.yAxisName ? Y_AXIS_TITLE_ROW : 0,
    bottom: args.xAxisName ? X_AXIS_TITLE_ROW : 0,
  };
  const titles = yAxisTitleElements({ left: args.yAxisName, leftInset: 0 });

  return {
    // No formatter: <Chart> renders the Ion ChartPopover (step label + value).
    tooltip: { trigger: 'item', valueFormatter: (v: unknown) => fmt(Number(v)) },
    legend: { show: false },
    grid,
    xAxis: {
      type: 'category',
      data: blocks.map((b) => b.label),
      // The bottom gridline is the baseline; Figma draws no separate axis line.
      axisLine: { show: false },
      axisLabel: { interval: 0 },
      ...xAxisTitleProps(args.xAxisName),
    },
    yAxis: {
      type: 'value',
      // 11 gridlines / 10 intervals in 44523:5828.
      splitNumber: 10,
      ...args.yAxis,
      // eCharts 6 pads each label box 3px for containLabel; 0 keeps the plot at 31 + 8 = 39.
      axisLabel: { textMargin: [0, 0] },
    },
    graphic: titles.length ? { elements: titles } : undefined,
    series: [
      {
        type: 'custom',
        name: args.seriesName,
        renderItem,
        encode: { x: 0, y: [1, 2], tooltip: VALUE },
        // Figma draws no hover state for a block; the popover is the feedback.
        emphasis: { disabled: true },
        data: blocks.map((b, i) => ({
          name: b.label,
          value: [i, b.start, b.end, b.kind === 'total' ? 1 : 0, b.kind === 'decrease' ? 1 : 0, b.value],
          // Resolved to a computed color by <Chart> at every apply.
          itemStyle: { color: `var(${b.colorVar})` },
        })),
      },
    ],
  };
}
