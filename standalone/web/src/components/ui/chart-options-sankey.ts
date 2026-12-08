// Sankey chart.
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';

/* ──────────────────────────────────────────────────────────────────────
 * Sankey chart — Figma `Sankey Chart` set 44523:4513 (version = version5
 * 44523:4514 / single-source tiered 44523:4574 / single-source process
 * 44523:4611 / before after 44523:4645) + node label `_sankeyChartLabel`
 * 44523:4802. Every version is the SAME component with different data; the
 * `version` axis is a gallery of topologies, not a styling axis, so it is
 * not a prop — the stories reproduce each one.
 *
 * Read from the nodes:
 *   Frame 900×600, padding right 180 (room for the last column's labels),
 *   top/bottom space/space05 = 16, left 0 → series box left 0 / right 180 /
 *   top 16 / bottom 16.
 *   Node bar: 8px wide fill, one color per node (chart/* tokens, per node).
 *   Link: filled band in the SOURCE node's color at opacity 0.2
 *   (0.25 in `before after`), no stroke.
 *   Label (44523:4802): to the right of the bar, left edge 24px from the
 *   bar's left (= 16px after the 8px bar), vertically centered on it.
 *   Box bg opacity/primary/10 (#0a0a0a1a), radius 4 (rounded-selector),
 *   padding spacing-2 = 8, gap spacing-1 = 4, min-w 120 / max-w 160.
 *   Title C3 Regular/Label/L3 (500 12/12) basic/fg/primary, row h 15.
 *   Value C3 Regular/Body/P3 (400 12/16) basic/fg/secondary, row h 15.
 *   Both rows truncate with an ellipsis. Box height 8+15+4+15+8 = 50.
 *
 * Approximations (eCharts lays the graph out from data; Figma's versions are
 * hand-placed illustrations with no layout spec):
 *   - Columns are evenly spaced across the box (Figma spaces them unevenly).
 *   - `nodeGap` (default 32) is the minimum gap between bars in a column,
 *     measured from version5's packed columns (30–34px); Figma's sparser
 *     columns (before after, tiered) spread wider.
 *   - `layoutIterations` defaults to 0 so nodes keep the data order, top to
 *     bottom (every version draws a fixed order). Raise it (eCharts' own
 *     default is 32) to let eCharts spread and reorder columns.
 *   - Hover = the library-wide Ion ChartPopover (item trigger); Figma draws
 *     no Sankey hover state, so emphasis is left at eCharts' default
 *     (hovered link → opacity 0.5). Node dragging is off.
 * ──────────────────────────────────────────────────────────────────── */

/** Chart token a Sankey node may use. Resolves to `--c3-style-chart-<…>`. */
export type SankeyColor =
  | 'chart-1'
  | 'chart-2'
  | 'chart-3'
  | 'chart-4'
  | 'chart-5'
  | 'chart-6'
  | 'chart-7'
  | 'chart-8'
  | 'accent'
  | 'danger'
  | 'success'
  | 'warning'
  | 'info'
  | 'neutral';

export interface SankeyNode {
  /** Unique id — links reference it. Shown as the label title unless `label` is set. */
  name: string;
  /** Label title (L3). Default `name`. */
  label?: string;
  /** Label value line (P3). Default: the node's flow total through `valueFormatter`. */
  valueLabel?: string;
  /** Bar + outgoing-link color. Default: the theme palette by node order. */
  color?: SankeyColor;
  /** Force the node into a column (0 = leftmost). Default: from the links. */
  depth?: number;
}

export interface SankeyLink {
  source: string;
  target: string;
  value: number;
}

/** `--c3-style-chart-chart-1` for `chart-1`, `--c3-style-chart-accent` for `accent`. */
export const sankeyColorVar = (c: SankeyColor): string => `var(--c3-style-chart-${c})`;

const SANKEY_NODE_WIDTH = 8; // bar width, 44523:4542
const SANKEY_LABEL_DISTANCE = 16; // label left 24 from bar left − 8 bar
const SANKEY_LABEL_PAD = 8; // spacing-2
const SANKEY_LABEL_GAP = 4; // spacing-1
const SANKEY_LABEL_ROW = 15; // title / value row height (44523:4803 / 4804)
const SANKEY_LABEL_MIN = 120 - SANKEY_LABEL_PAD * 2; // content width at min-w 120
const SANKEY_LABEL_MAX = 160 - SANKEY_LABEL_PAD * 2; // content width at max-w 160
const SANKEY_FONT_FAMILY = `'Inter Variable', Inter, sans-serif`;

let measureCtx: CanvasRenderingContext2D | null | undefined;
function measureText(text: string, weight: number): number {
  if (measureCtx === undefined) {
    measureCtx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  }
  if (!measureCtx) return 0;
  measureCtx.font = `${weight} 12px ${SANKEY_FONT_FAMILY}`;
  return measureCtx.measureText(text).width;
}

/** Content width of a label box: hug the longer row, clamped to min-w 120 / max-w 160. */
export function sankeyLabelContentWidth(title: string, value: string): number {
  const w = Math.ceil(Math.max(measureText(title, 500), measureText(value, 400)));
  return Math.min(SANKEY_LABEL_MAX, Math.max(SANKEY_LABEL_MIN, w));
}

/** Rich-text tokens can't contain `{`, `}` or `|` unescaped — strip them. */
const richSafe = (s: string) => s.replace(/[{}|]/g, '');

/** Truncate to `maxW` px with a trailing ellipsis (labels cap at max-w 160). */
function truncateToWidth(text: string, weight: number, maxW: number): string {
  if (measureText(text, weight) <= maxW) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measureText(`${text.slice(0, mid)}…`, weight) <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return `${text.slice(0, lo)}…`;
}

/**
 * Label box — Figma `_sankeyChartLabel` 44523:4802: fill
 * `opacity/primary-inverse/50`, 1px INSIDE stroke `basic/border/border`,
 * radius 4, padding 8, rows title 15 / gap 4 / value 15 → 50 tall.
 *
 * zrender can't draw that directly: with both a label fill and border it
 * strokes first at 2× width and fills over the inner half, which a
 * translucent fill doesn't hide (a 2px-looking border). So the parts split:
 *   - the label box draws ONLY the border (true 1px), padding 0.5 so the
 *     ring covers the 1px just outside the rows;
 *   - the five rich rows (7px top spacer, title 15, gap 4, value 15, 7px
 *     bottom spacer) draw the fill, padded 7 horizontally (= 8 − the 1px
 *     ring) so they tile the interior (content + 14) × 48 with no overlap.
 * Outer bounds = content + 16 wide × 50 tall, content 8px inside the ring.
 */
const SANKEY_ROW_PAD = SANKEY_LABEL_PAD - 1;
const SANKEY_FILL = 'var(--c3-style-opacity-primary-inverse-50)';
const SANKEY_INNER_R = 3; // outer radius 4 − 1px ring

function sankeyLabelRich(contentW: number) {
  // zrender ignores vertical token padding, so the 7px top / bottom insets are
  // their own fill-only rows (like `gap`). Horizontal padding does apply.
  const row = { width: contentW, backgroundColor: SANKEY_FILL, padding: [0, SANKEY_ROW_PAD] };
  const spacer = (h: number) => ({ ...row, fontSize: 1, lineHeight: h, height: h });
  const text = (weight: number, color: string) => ({
    ...row,
    fontFamily: SANKEY_FONT_FAMILY,
    fontSize: 12,
    fontWeight: weight,
    lineHeight: SANKEY_LABEL_ROW,
    height: SANKEY_LABEL_ROW,
    color,
  });
  return {
    pt: { ...spacer(SANKEY_ROW_PAD), borderRadius: [SANKEY_INNER_R, SANKEY_INNER_R, 0, 0] },
    title: text(500, 'var(--c3-style-basic-fg-primary)'),
    gap: spacer(SANKEY_LABEL_GAP),
    value: text(400, 'var(--c3-style-basic-fg-secondary)'),
    pb: { ...spacer(SANKEY_ROW_PAD), borderRadius: [0, 0, SANKEY_INNER_R, SANKEY_INNER_R] },
  };
}

export function sankeyChartOption(args: {
  nodes: SankeyNode[];
  links: SankeyLink[];
  /** Formats the label value line and the hover value. Default `toLocaleString()`. */
  valueFormatter?: (value: number) => string;
  /** Link band opacity. Default 0.2 (Figma version5 / tiered / process); before after draws 0.25. */
  linkOpacity?: number;
  /** Minimum vertical gap between bars in a column, px. Default 32. */
  nodeGap?: number;
  /** Column placement for nodes without `depth`. Default `left` (sinks stay at their depth, as every Figma version draws). */
  nodeAlign?: 'left' | 'right' | 'justify';
  /**
   * eCharts' relaxation passes that reorder nodes to shorten links. Default 0:
   * nodes keep the order you pass them, top to bottom, as every Figma version
   * draws a fixed order (e.g. before after pairs row N left with row N right).
   */
  layoutIterations?: number;
  /**
   * Let users drag nodes to reposition them; links follow. Default `true`.
   * Code-only (Figma draws no drag interaction). Dragged positions live in
   * the chart instance, so a new `option` or a theme flip resets the layout.
   */
  draggable?: boolean;
}): EChartsCoreOption {
  const fmt = args.valueFormatter ?? ((v: number) => v.toLocaleString());

  // Flow total per node (max of in / out), as eCharts computes it — needed up
  // front so each label box can be sized to its own text.
  const inSum = new Map<string, number>();
  const outSum = new Map<string, number>();
  for (const l of args.links) {
    outSum.set(l.source, (outSum.get(l.source) ?? 0) + l.value);
    inSum.set(l.target, (inSum.get(l.target) ?? 0) + l.value);
  }
  const total = (name: string) => Math.max(inSum.get(name) ?? 0, outSum.get(name) ?? 0);

  return {
    // No formatter: <Chart> renders the Ion ChartPopover.
    tooltip: { trigger: 'item', valueFormatter: (v: unknown) => fmt(Number(v)) },
    series: [
      {
        type: 'sankey',
        left: 0,
        top: 16,
        right: 180,
        bottom: 16,
        nodeWidth: SANKEY_NODE_WIDTH,
        nodeGap: args.nodeGap ?? 32,
        nodeAlign: args.nodeAlign ?? 'left',
        layoutIterations: args.layoutIterations ?? 0,
        draggable: args.draggable ?? true,
        lineStyle: { color: 'source', opacity: args.linkOpacity ?? 0.2, curveness: 0.5 },
        itemStyle: { borderWidth: 0 },
        label: {
          show: true,
          position: 'right',
          // +0.5: the box's 1px ring is centered on its edge, so its outer edge sits 16px from the bar.
          distance: SANKEY_LABEL_DISTANCE + 0.5,
          // Border only — the fill lives on the rich rows (see sankeyLabelRich).
          borderColor: 'var(--c3-style-basic-border-border)',
          borderWidth: 1,
          borderRadius: 4,
          padding: 0.5,
          fontFamily: SANKEY_FONT_FAMILY,
        },
        // Labels sit above the links (Figma draws them over the bands).
        z: 2,
        data: args.nodes.map((n) => {
          const contentW = sankeyLabelContentWidth(n.label ?? n.name, n.valueLabel ?? fmt(total(n.name)));
          const title = truncateToWidth(n.label ?? n.name, 500, contentW);
          const value = truncateToWidth(n.valueLabel ?? fmt(total(n.name)), 400, contentW);
          return {
            name: n.name,
            depth: n.depth,
            itemStyle: n.color ? { color: sankeyColorVar(n.color) } : undefined,
            label: {
              // Row box = content + 2 × 7 padding; the label hugs the rows.
              width: contentW + SANKEY_ROW_PAD * 2,
              rich: sankeyLabelRich(contentW),
              formatter: `{pt| }\n{title|${richSafe(title)}}\n{gap| }\n{value|${richSafe(value)}}\n{pb| }`,
            },
          };
        }),
        links: args.links.map((l) => ({ ...l })),
      },
    ],
  };
}
