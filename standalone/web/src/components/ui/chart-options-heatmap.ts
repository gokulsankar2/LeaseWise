// Heat map (Figma set 43930-14318).
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';
import { ZOOM_HANDLE_OVERHANG } from '@/lib/echarts-zoom-handles';
import { X_AXIS_TITLE_ROW, Y_AXIS_TITLE_ROW, xAxisTitleProps, yAxisTitleElements } from './chart-options-axes';
import { cssVarReader } from '@/lib/css-var';

/* ──────────────────────────────────────────────────────────────────────
 * Heat Map Chart — Figma set 43930-14318 + tile set `_heatmapType` 43930-14329.
 *
 *   Figma                               → code
 *   x-axis zoom {false,true}            → xZoom
 *   y-axis zoom {false,true}            → yZoom          (all 4 combos drawn)
 *   _heatmapType variation              → variation
 *     gradient 1 / Mixed / Cyan / Grayscale → 'gradient-1' | 'mixed' | 'cyan' | 'grayscale'
 *   Heatmap Rows (SLOT, `tile node row` × `tile node`) → data (rows top→bottom)
 *   _ Y Axis Label / _X Axis Label      → yAxisName / xAxisName
 *
 * Layout read from 43930:14325 (no zoom), 44165:7107 (x), 43930:14321 (both),
 * 43930:14323 (y) — 845×486 (873 with the y rail):
 *   title row L3 Bold 12/12 fg-primary · gap 12 · plot area
 *   y labels (P3 12/16 fg-secondary, right-aligned, one centered per row)
 *     · gap 8 · plot (runs to the frame's right edge — no right pad)
 *   plot · gap 8 · x labels (one centered per column) · gap 12 · x title
 *   x zoom: 16px `_Data Zoom` 8px below the x-axis block, plot width
 *   y zoom: 16px rail at the left edge, gap 12, plot height
 * Tiles (`tile node`): flat fill, 1px CENTER stroke basic/border/border,
 * radius 0, no gaps (border drawn by the C3 theme `heatmap.itemStyle`).
 *
 * Colors: each variation's tile fills are a discrete step palette. Figma
 * binds PRIMITIVES for the three gradients (colors/purple|cyan|zinc/50…950 —
 * 11 steps, light → dark) and role tokens for Mixed (chart/chart-4..6,
 * deco/orange/fg-weak, chart/warning, chart/danger). Values are binned into
 * equal-width steps across [min, max] (data extent by default), low → the
 * first color — so every tile paints an exact Figma swatch, as drawn; there
 * is no continuous interpolation. eCharts requires a visualMap for heatmaps, so
 * a HIDDEN piecewise one holds the bins (no visual-map bar — none is drawn).
 * ──────────────────────────────────────────────────────────────────── */

export type HeatmapVariation = 'gradient-1' | 'mixed' | 'cyan' | 'grayscale';

const HEATMAP_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** Figma hex per primitive step (fallback when the CSS var can't be read). */
const HEATMAP_PRIMITIVE_HEX: Record<'purple' | 'cyan' | 'zinc', string[]> = {
  purple: ['#faf5ff', '#f3e8ff', '#e9d5ff', '#d8b4fe', '#c084fc', '#a855f7', '#9333ea', '#7e22ce', '#6b21a8', '#581c87', '#3b0764'],
  cyan: ['#ecfeff', '#cffafe', '#a5f3fc', '#67e8f9', '#22d3ee', '#06b6d4', '#0891b2', '#0e7490', '#155e75', '#164e63', '#083344'],
  zinc: ['#fafafa', '#f4f4f5', '#e4e4e7', '#d4d4d8', '#a1a1aa', '#71717a', '#52525b', '#3f3f46', '#27272a', '#18181b', '#09090b'],
};

/**
 * Mixed palette, low → high. Figma's Mixed tiles (43930:14487) use these six
 * tokens with no stated order; this order is a code decision (see registry).
 */
const HEATMAP_MIXED_TOKENS: [string, string][] = [
  ['--c3-style-chart-chart-4', '#ea580c'],
  ['--c3-style-chart-chart-5', '#65a30d'],
  ['--c3-style-chart-chart-6', '#0d9488'],
  ['--c3-style-deco-orange-fg-weak', '#f97316'],
  ['--c3-style-chart-warning', '#f59e0b'],
  ['--c3-style-chart-danger', '#ef4444'],
];

/** Resolved tile colors for a variation, low value → high value. */
export function heatmapPalette(variation: HeatmapVariation = 'gradient-1'): string[] {
  const read = cssVarReader();
  if (variation === 'mixed') return HEATMAP_MIXED_TOKENS.map(([name, hex]) => read(name, hex));
  const hue = variation === 'cyan' ? 'cyan' : variation === 'grayscale' ? 'zinc' : 'purple';
  return HEATMAP_STEPS.map((step, i) => read(`--color-${hue}-${step}`, HEATMAP_PRIMITIVE_HEX[hue][i]));
}

/** Index into a palette of `steps` colors for `value` (equal-width bins over [min, max]). */
export function heatmapStepIndex(value: number, min: number, max: number, steps: number): number {
  if (!(max > min)) return 0;
  const i = Math.floor(((value - min) / (max - min)) * steps);
  return Math.max(0, Math.min(steps - 1, i));
}

export function heatmapChartOption(args: {
  /** Column labels, left → right (Figma `_Axis Value` horizontal). */
  xCategories: (string | number)[];
  /** Row labels, top → bottom (Figma `_Axis Value` vertical left). */
  yCategories: (string | number)[];
  /** Cell values: `data[row][column]`, rows top → bottom (Figma `Heatmap Rows`). */
  data: number[][];
  /** Tile palette (Figma `_heatmapType` variation). Default `gradient-1`. */
  variation?: HeatmapVariation;
  /** Value mapped to the first color. Default: the data minimum. */
  min?: number;
  /** Value mapped to the last color. Default: the data maximum. */
  max?: number;
  /** `_Data Zoom` rail below the x-axis (Figma `x-axis zoom`). */
  xZoom?: boolean;
  /** `_Data Zoom` rail at the left edge (Figma `y-axis zoom`). */
  yZoom?: boolean;
  xAxisName?: string;
  yAxisName?: string;
  /** Series name — the hover popover title. */
  seriesName?: string;
}): EChartsCoreOption {
  const palette = heatmapPalette(args.variation);
  const values = args.data.flat().filter((v) => Number.isFinite(v));
  const min = args.min ?? (values.length ? Math.min(...values) : 0);
  const max = args.max ?? (values.length ? Math.max(...values) : 1);

  // ── Layout (px), from the node ─────────────────────────────────────────
  const RAIL = 16; // _Data Zoom thickness
  const X_RAIL_GAP = 8; // `vertical plot area` gap 8: x-axis block → rail
  const Y_RAIL_GAP = 12; // variant gap 12: rail → chart column
  // 1px in from the canvas edge so the handle's outside stroke isn't clipped
  // (see timeSeriesChartOption); the grid grows by the same 1px.
  const EDGE = ZOOM_HANDLE_OVERHANG;
  // containLabel (theme) → grid edges bound the axis labels.
  const grid = {
    left: args.yZoom ? EDGE + RAIL + Y_RAIL_GAP : 0,
    right: 0,
    // Category y-axis: labels center on each row, so no overhang above the plot.
    top: args.yAxisName ? Y_AXIS_TITLE_ROW : 0,
    bottom: (args.xAxisName ? X_AXIS_TITLE_ROW : 0) + (args.xZoom ? X_RAIL_GAP + RAIL + EDGE : 0),
  };
  const yTitle = yAxisTitleElements({ left: args.yAxisName, leftInset: grid.left });

  const dataZoom: Record<string, unknown>[] = [];
  if (args.xZoom) dataZoom.push({ type: 'slider', xAxisIndex: 0, height: RAIL, bottom: EDGE });
  if (args.yZoom) dataZoom.push({ type: 'slider', yAxisIndex: 0, width: RAIL, left: EDGE });

  // Tiles only: no axis line, ticks, gridlines or split areas (none drawn).
  const axisBase = {
    type: 'category' as const,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    splitArea: { show: false },
    axisLabel: { interval: 0 },
  };

  const cells = args.data.flatMap((row, yi) =>
    row.map((v, xi) => ({
      value: [xi, yi, v],
      name: `${args.xCategories[xi] ?? xi}, ${args.yCategories[yi] ?? yi}`,
    })),
  );

  // eCharts' heatmap requires a visualMap. A hidden piecewise map = the
  // discrete step palette (same bins as heatmapStepIndex; out-of-range values
  // clamp to the end swatches). Figma draws no visual-map bar.
  const n = palette.length;
  const width = max > min ? (max - min) / n : 0;
  const pieces = palette.map((color, i) => {
    const piece: Record<string, unknown> = { color };
    if (i > 0) piece.gte = min + i * width;
    if (i < n - 1) piece.lt = min + (i + 1) * width;
    return piece;
  });

  return {
    // No formatter: <Chart> renders the Ion ChartPopover (cell name + value).
    tooltip: { trigger: 'item' },
    legend: { show: false },
    visualMap: { type: 'piecewise', show: false, dimension: 2, seriesIndex: 0, pieces: width ? pieces : [{ color: palette[0] }] },
    grid,
    xAxis: { ...axisBase, data: args.xCategories, ...xAxisTitleProps(args.xAxisName) },
    // inverse: the first row is the TOP row, as the Figma rows are listed.
    // textMargin 0: eCharts 6 pads each label box 3px horizontally for
    // containLabel, which pushed the plot to x=41 vs Figma's 31 + 8 = 39.
    yAxis: { ...axisBase, data: args.yCategories, inverse: true, axisLabel: { interval: 0, textMargin: [0, 0] } },
    dataZoom: dataZoom.length ? dataZoom : undefined,
    graphic: yTitle.length ? { elements: yTitle } : undefined,
    series: [
      {
        type: 'heatmap',
        name: args.seriesName,
        data: cells,
        // Figma draws no hover state for a tile; the popover is the feedback.
        emphasis: { disabled: true },
      },
    ],
  };
}
