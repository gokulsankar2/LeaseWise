// Histogram (Figma set 43930:15206, bar treatment _histogramType 43930:15449).
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';
import { ZOOM_HANDLE_OVERHANG } from '@/lib/echarts-zoom-handles';
import { HORIZONTAL_VALUE_AXIS_LABEL, X_AXIS_TITLE_ROW, Y_AXIS_TITLE_ROW, xAxisTitleProps, yAxisTitleElements } from './chart-options-axes';
import { axisTooltipFormatter } from './chart-options-tooltip';

/* ──────────────────────────────────────────────────────────────────────
 * Histogram — a frequency distribution: one bar per bin, bins adjacent,
 * optional dataZoom on either axis and a horizontal-bar mode.
 *
 * Bars (_histogramType 43930:15449): every series is drawn from the
 * baseline at 50% layer opacity and OVERLAID, not stacked — multiple=true
 * (43930:15450) puts `a` chart/chart-1 and `b` chart/chart-2 in the same
 * column, both inset bottom 0, so the overlap reads as the blended color.
 * multiple=false (43930:15487) is the same bar, one series. Each bar is
 * inset 1.56% from both column edges (1px of a 64px column) → adjacent
 * bins with a ~2px gap = barCategoryGap 3.125%.
 * ──────────────────────────────────────────────────────────────────── */

export interface HistogramSeries {
  name: string;
  data: number[];
}

/** Layer opacity of every histogram bar (43930:15452 / 43930:15489: opacity 50%). */
const BAR_OPACITY = 0.5;
/** Gap between adjacent bins: 1.56% inset on each side of the column (43930:15452). */
const BIN_GAP = '3.125%';

export function histogramChartOption(args: {
  /** Bin labels, in order (x in vertical mode, top → bottom in horizontal mode). */
  categories: (string | number)[];
  /** One entry per distribution. Several series overlay at 50% opacity. */
  series: HistogramSeries[];
  /** Bar direction. `vertical` (default) = bars grow up. */
  orientation?: 'vertical' | 'horizontal';
  /** Show a dataZoom slider on the x-axis. */
  xZoom?: boolean;
  /** Show a dataZoom slider on the y-axis. */
  yZoom?: boolean;
  /** x-axis title, centered below the x labels (`_X Axis Label`). */
  xAxisName?: string;
  /** y-axis title, the row above the plot at its top-left (`_ Y Axis Label`). */
  yAxisName?: string;
}): EChartsCoreOption {
  const horizontal = args.orientation === 'horizontal';
  // Horizontal 43930:15267 is the vertical plot rotated 90° clockwise, so the
  // first bin is the TOP row → the category axis runs inverse.
  const categoryAxis = { type: 'category' as const, data: args.categories, ...(horizontal ? { inverse: true } : {}) };
  const valueAxis = {
    type: 'value' as const,
    ...(horizontal ? { axisLabel: HORIZONTAL_VALUE_AXIS_LABEL } : {}),
  };
  // The x title sits under the x labels in BOTH orientations (vertical
  // 44167:9689 and horizontal 44167:11438: x-axis = labels · gap 12 · title).
  // The y title is the top title row (graphic, below) in both orientations.
  const xAxis = { ...(horizontal ? valueAxis : categoryAxis), ...xAxisTitleProps(args.xAxisName) };
  const yAxis = horizontal ? categoryAxis : valueAxis;

  // Zoom layout — Figma Histogram set 43930:15206 (43930:15327 x zoom,
  // 44187:13279 y zoom, 43930:15387 both):
  //   x zoom: a 16px `_Data Zoom` rail 8px below the x-axis block, spanning the
  //           plot width (eCharts aligns an unpositioned slider to the grid).
  //   y zoom: a 16px rail at the chart's left edge, 12px gap to the y labels,
  //           spanning the plot height (first gridline → baseline).
  // Slider styling = the C3 theme `dataZoom` (echarts-theme.ts +
  // echarts-zoom-handles.ts): no per-chart overrides and no range labels —
  // the Figma histogram instances `_Data Zoom` unchanged and draws no labels.
  // The legend is NOT in the canvas — <Chart> renders an Ion ChartLegend below it.
  const multi = args.series.length > 1;
  const RAIL = 16;
  const X_RAIL_GAP = 8; // `vertical plot area` gap 8: x-axis block → rail
  const Y_RAIL_GAP = 12; // variant gap 12: rail → chart column
  // 1px in from the canvas edge so the handle's outside stroke isn't clipped
  // (see timeSeriesChartOption); the grid grows by the same 1px.
  const EDGE = ZOOM_HANDLE_OVERHANG;

  // `containLabel` (theme) → grid edges bound the axis LABELS, so the rail
  // offsets are measured from the label box, as in Figma. No left pad: the
  // y labels sit at the frame's x=0; plot → right edge is 16 (44167:10511
  // vertical, 43930:15267 horizontal: plot 790 in an 806 plot area).
  const grid: Record<string, number | string> = {
    left: args.yZoom ? EDGE + RAIL + Y_RAIL_GAP : 0,
    right: 16,
    top: Y_AXIS_TITLE_ROW,
    // x zoom: rail sits 8px below the x-axis block, which includes the title row.
    bottom: args.xZoom ? (args.xAxisName ? X_AXIS_TITLE_ROW : 0) + X_RAIL_GAP + RAIL + EDGE : X_AXIS_TITLE_ROW,
  };
  const yTitle = yAxisTitleElements({ left: args.yAxisName, leftInset: Number(grid.left) });

  const dataZoom: Record<string, unknown>[] = [];
  if (args.xZoom) dataZoom.push({ type: 'slider', xAxisIndex: 0, height: RAIL, bottom: EDGE });
  if (args.yZoom) dataZoom.push({ type: 'slider', yAxisIndex: 0, width: RAIL, left: EDGE });

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: axisTooltipFormatter },
    // Drawn by <Chart> as an Ion ChartLegend below the canvas.
    legend: { show: multi },
    grid,
    xAxis,
    yAxis,
    dataZoom: dataZoom.length ? dataZoom : undefined,
    graphic: yTitle.length ? { elements: yTitle } : undefined,
    series: args.series.map((s) => ({
      name: s.name,
      type: 'bar',
      data: s.data,
      // Overlay: every series spans the full bin (barGap -100%), drawn from the baseline.
      barGap: '-100%',
      barCategoryGap: BIN_GAP,
      itemStyle: { opacity: BAR_OPACITY },
      emphasis: { itemStyle: { opacity: BAR_OPACITY } },
    })),
  };
}
