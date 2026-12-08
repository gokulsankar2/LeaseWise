// Shared cartesian axis helpers: the y-axis title row, the x-axis title, and the horizontal value-axis label fix.
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';

/* ──────────────────────────────────────────────────────────────────────
 * Y-axis title row — Figma `_ Y Axis Label` (43930:9512; 43930:9516 with two
 * y-axes). Every cartesian chart draws it at the chart's (0,0): categorical
 * 43930:9943 / 43930:9989, time series 44189:26324, histogram 44167:10511 /
 * 43930:15267.
 *   C3 Bold/Label/L3 — 600 12/12, basic/fg-primary.
 *   Left title flush with the chart's left edge (= the left of the y-label
 *   column); right title flush right (justify-between).
 *   12px gap, then the plot area (y = 24).
 * eCharts' axis `name` can't express this — it centers the text over the axis
 * line — so titles are graphic text elements and the grid's `top` reserves
 * the row. Tick labels (_Axis Value / _Vertical Axis Label, P3 400 12/16
 * fg-secondary, right-aligned left / left-aligned right, 8px from the plot)
 * are styled by the c3 theme (src/lib/echarts-theme.ts).
 * ──────────────────────────────────────────────────────────────────── */

/** Axis-title color (basic/fg-primary) as a token; <Chart> resolves it per theme. */
const AXIS_TITLE_FG = 'var(--c3-style-basic-fg-primary)';
const Y_TITLE_LINE = 12; // L3 line height
const Y_TITLE_GAP = 12; // spacing-3: title row ↔ plot area
/** Grid `top` with a title row (24). With a value y-axis, containLabel adds
 *  the top tick label's upper half (16 / 2 = 8) — which is exactly Figma's
 *  8px plot top pad, so the first gridline lands at 32. A category y-axis
 *  (horizontal) has no overhang, so its plot starts at 24, as in 43930:15267. */
export const Y_AXIS_TITLE_ROW = Y_TITLE_LINE + Y_TITLE_GAP;
/** Canvas font for the title. The loaded web font is `Inter Variable` (see echarts-theme.ts). */
const Y_TITLE_FONT = `600 12px 'Inter Variable', Inter, sans-serif`;
/** Theme grid left/right (src/lib/echarts-theme.ts `grid`) — 0, per 43930:9943. */
const THEME_GRID_SIDE = 0;

/**
 * Graphic elements for the y-axis title row. `leftInset` / `rightInset` = the
 * grid's left / right (the outer edge of the y-label column under containLabel).
 * Spread the result into the option's `graphic.elements` and set `grid.top` to
 * `Y_AXIS_TITLE_ROW`.
 */
export function yAxisTitleElements(args: {
  left?: string;
  right?: string;
  leftInset?: number;
  rightInset?: number;
}): Record<string, unknown>[] {
  // A `var()` token, NOT a resolved color: <Chart> resolves `var(--…)` strings
  // at every apply, so a cached option still follows a theme flip (a value read
  // here was frozen to the mode the option was built in, e.g. a light-mode
  // near-black "RPM" title on a dark chart).
  const style = (text: string) => ({ text, fill: AXIS_TITLE_FG, font: Y_TITLE_FONT, lineHeight: Y_TITLE_LINE });
  const out: Record<string, unknown>[] = [];
  if (args.left) out.push({ type: 'text', id: 'y-title-left', left: args.leftInset ?? 0, top: 0, style: style(args.left) });
  if (args.right) out.push({ type: 'text', id: 'y-title-right', right: args.rightInset ?? 0, top: 0, style: style(args.right) });
  return out;
}

/**
 * `{ grid, graphic }` partial for a hand-written option that uses the theme
 * grid (left/right 16). Spread into the option; drop the axes' `name`.
 */
export function yAxisTitleOption(args: { left?: string; right?: string }): EChartsCoreOption {
  const elements = yAxisTitleElements({ ...args, leftInset: THEME_GRID_SIDE, rightInset: THEME_GRID_SIDE });
  return elements.length ? { grid: { top: Y_AXIS_TITLE_ROW }, graphic: { elements } } : {};
}

/* ──────────────────────────────────────────────────────────────────────
 * X-axis title row — Figma `_X Axis Label` (e.g. 43930:9989 / 43930:15267:
 * the x-axis frame = labels 16 · gap 12 · title 12, title spans the plot
 * width, centered). C3 Bold/Label/L3 — 600 12/12, basic/fg-primary.
 * Rendered as the axis `name` with nameLocation 'middle' so eCharts centers
 * it on the PLOT. Its top sits label margin (8) + label line (16) + gap (12)
 * below the axis line. containLabel only wraps the tick labels, so the
 * caller's grid `bottom` must reserve X_AXIS_TITLE_ROW for it.
 * ──────────────────────────────────────────────────────────────────── */
export const X_AXIS_TITLE_ROW = 12 + 12; // gap + L3 line height

export function xAxisTitleProps(name?: string): Record<string, unknown> {
  if (!name) return {};
  return {
    name,
    nameLocation: 'middle',
    nameGap: 8 + 16 + 12,
    nameTextStyle: {
      color: AXIS_TITLE_FG, // resolved per theme by <Chart> (see yAxisTitleElements)
      fontFamily: `'Inter Variable', Inter, sans-serif`,
      fontSize: 12,
      fontWeight: 600,
      lineHeight: Y_TITLE_LINE,
      verticalAlign: 'top',
    },
  };
}

/**
 * Horizontal value x-axis: the last tick label is right-aligned to its tick
 * so it ends at the plot edge instead of overhanging it. Without this,
 * containLabel adds the half-label overhang ON TOP of the node's 16px right
 * pad (measured 26–29px vs Figma 16). `textMargin` 0: eCharts 6 pads each
 * label box 3px horizontally for containLabel (default [0, 3]), which would
 * leave 19px. Approved deviation: Figma centers every label on its tick
 * (43930:9989 / 43930:15267); only the max label differs.
 */
export const HORIZONTAL_VALUE_AXIS_LABEL = { alignMaxLabel: 'right', textMargin: [0, 0] } as const;
