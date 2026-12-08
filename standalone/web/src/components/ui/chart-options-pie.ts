// Pie and donut charts (Figma `_pieChartType` 44523-6269).
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';
import { isDev } from './chart-options-dev';

/**
 * Pie color variants — Figma `_pieChartType` (44523-6269) axis `variant`.
 *   categorical           (44523:6270) → the C3 theme palette (chart-1..8), in data order.
 *   single hue sequential (45828:12333) → deco/indigo, dark → light.
 *   multi hue sequential  (45828:12339) → deco teal / indigo / orange / lime / rose fg.
 * Figma draws exactly five slices per variant, so the sequential palettes have
 * five steps; a sixth slice reuses the ramp from the start (dev warning).
 *
 * ORDER (pending designer confirmation, recorded in the registry): the Figma
 * variants are illustrations, so no slice order is specified. Single hue runs
 * darkest → lightest (fg, fg-weak, bg-strong, bg, bg-weak) so the first (usually
 * largest) slice is the strongest; multi hue follows the drawn clockwise order.
 */
export type PieChartVariant = 'categorical' | 'single-hue-sequential' | 'multi-hue-sequential';

const PIE_SEQUENTIAL_PALETTES: Record<Exclude<PieChartVariant, 'categorical'>, string[]> = {
  'single-hue-sequential': [
    'var(--c3-style-deco-indigo-fg)',
    'var(--c3-style-deco-indigo-fg-weak)',
    'var(--c3-style-deco-indigo-bg-strong)',
    'var(--c3-style-deco-indigo-bg)',
    'var(--c3-style-deco-indigo-bg-weak)',
  ],
  'multi-hue-sequential': [
    'var(--c3-style-deco-teal-fg)',
    'var(--c3-style-deco-indigo-fg)',
    'var(--c3-style-deco-orange-fg)',
    'var(--c3-style-deco-lime-fg)',
    'var(--c3-style-deco-rose-fg)',
  ],
};

/** Figma Pie Chart (45830:5999) pads the `_pieChartType` circle 48px
 *  (t--spacing-12) inside its frame, so radius = min(w, h) / 2 − 48 at any size. */
export const PIE_CHART_PADDING = 48;

/** Private pie-series key: inset (px) from the canvas edge to the pie. <Chart>
 *  turns it into `radius = min(w, h) / 2 − inset` (see `resolvePieInsets`). */
export const PIE_INSET_KEY = 'c3InsetPx';

/** Private pie-series key (boolean): the series draws outside labels, so the
 *  radius must leave each label horizontal room. Without it a canvas narrower
 *  than it is tall pushes side labels past the canvas and eCharts truncates
 *  them ("38%" → "3"). */
export const PIE_LABEL_ROOM_KEY = 'c3OutsideLabels';

/** Outside-label geometry (Figma `_pieChartLabel` 45829-5699). */
const PIE_LABEL_LINE = 15; // diagonal 'pointer front'
const PIE_LABEL_LINE2 = 16; // horizontal 'pointer'
const PIE_LABEL_GAP = 4; // spacing-1, pointer → text
const PIE_LABEL_BLEED = 0; // series bleedMargin: Figma's bottom-left label text sits at the frame edge (x 0)
/** L3 (Inter 500 12px) width of a whole-percent label — measured "38%" 27.0,
 *  "19%" 24.5, "100%" 32.4 → ≈ 7.7px per digit + 12px for "%", +1 safety. */
const pieLabelTextWidth = (pct: number) => String(pct).length * 7.7 + 13;

/** Largest radius at which every outside label (at its slice's mid-angle,
 *  startAngle 90° clockwise) still fits horizontally inside the canvas:
 *  |cos θ|·(r + line) + line2 + gap + text + bleed ≤ w / 2. */
function pieLabelRadiusLimit(data: unknown, width: number): number {
  const values = (Array.isArray(data) ? data : []).map((d) =>
    Math.max(0, Number((d as { value?: unknown })?.value ?? d) || 0),
  );
  const total = values.reduce((a, b) => a + b, 0);
  if (!total) return Infinity;
  let cum = 0;
  let limit = Infinity;
  for (const v of values) {
    const mid = ((90 - ((cum + v / 2) / total) * 360) * Math.PI) / 180;
    cum += v;
    const cos = Math.abs(Math.cos(mid));
    if (cos < 0.01 || !v) continue;
    const text = pieLabelTextWidth(Math.round((v / total) * 100));
    limit = Math.min(limit, (width / 2 - PIE_LABEL_LINE2 - PIE_LABEL_GAP - text - PIE_LABEL_BLEED) / cos - PIE_LABEL_LINE);
  }
  return limit;
}

/** Replace each pie series' radius with min(w, h) / 2 − inset, shrunk further
 *  when an outside label would not fit (PIE_LABEL_ROOM_KEY). Pure; series
 *  without PIE_INSET_KEY pass through. Returns the option unchanged when no
 *  series carries the key. */
export function resolvePieInsets(option: EChartsCoreOption, width: number, height: number): EChartsCoreOption {
  const raw = (option as { series?: unknown }).series;
  const list = (Array.isArray(raw) ? raw : raw ? [raw] : []) as Record<string, unknown>[];
  if (!list.some((s) => typeof s?.[PIE_INSET_KEY] === 'number') || !width || !height) return option;
  const series = list.map((s) => {
    const inset = s?.[PIE_INSET_KEY];
    if (typeof inset !== 'number') return s;
    let radius = Math.min(width, height) / 2 - inset;
    if (s[PIE_LABEL_ROOM_KEY]) radius = Math.min(radius, pieLabelRadiusLimit(s.data, width));
    return { ...s, radius: Math.max(0, Math.floor(radius)) };
  });
  return { ...option, series: Array.isArray(raw) ? series : series[0] };
}

function pieVariantData(
  data: { name: string; value: number }[],
  variant: PieChartVariant,
): { name: string; value: number; itemStyle?: { color: string } }[] {
  if (variant === 'categorical') return data;
  const palette = PIE_SEQUENTIAL_PALETTES[variant];
  if (isDev && data.length > palette.length) {
    console.warn(
      `[pieChartOption] variant '${variant}' has ${palette.length} colors (Figma 44523-6269); ` +
        `${data.length} slices — colors repeat.`,
    );
  }
  return data.map((d, i) => ({ ...d, itemStyle: { color: palette[i % palette.length] } }));
}

/**
 * Full pie chart — Figma "Pie Chart" (45830:5999). No inner cutout; labels
 * default to outside with pointer lines (`_pieChartLabel` 45829-5699).
 * Use `donutChartOption` for the ring variant (code-only — no Figma node).
 *
 * Token bindings: fills per `variant` (above); 2px basic-border-border slice
 * stroke, L3 label text and basic-border-neutral pointer come from the C3
 * eCharts theme (`pie` block in src/lib/echarts-theme.ts).
 */
export function pieChartOption(args: {
  data: { name: string; value: number }[];
  /** Color variant (Figma `_pieChartType` variant). Default 'categorical'. */
  variant?: PieChartVariant;
  /**
   * Label placement:
   *   'outside' — percentage with a pointer line (default; Figma `_pieChartLabel`).
   *   'inside'  — percentage rendered directly on the slice (code-only).
   */
  labelPosition?: 'outside' | 'inside';
  /** Show the legend (an Ion ChartLegend below the canvas). Default true. */
  showLegend?: boolean;
}): EChartsCoreOption {
  const outside = (args.labelPosition ?? 'outside') === 'outside';
  return {
    // No formatter: <Chart> renders the Ion ChartPopover (value + "(d%)").
    tooltip: { trigger: 'item' },
    legend: { show: args.showLegend !== false },
    series: [
      {
        type: 'pie',
        // Figma pads the pie 48px inside its frame → radius = min(w, h) / 2 − 48
        // (204px pie in a 300px frame). eCharts can't express "minus 48px", so
        // <Chart> resolves PIE_INSET_KEY to a px radius at every apply + resize;
        // '68%' (102 / 150, the 300px frame) is only the pre-measure fallback.
        // The layout box stays the full canvas so outside labels keep their room.
        radius: '68%',
        [PIE_INSET_KEY]: PIE_CHART_PADDING,
        // Outside labels sit left/right of the pie — keep room for them so a
        // narrow canvas shrinks the pie instead of truncating the text.
        [PIE_LABEL_ROOM_KEY]: outside,
        center: ['50%', '50%'],
        avoidLabelOverlap: true,
        // Figma label text is a whole percentage ("00%").
        percentPrecision: 0,
        label: {
          show: true,
          position: outside ? 'outside' : 'inside',
          formatter: '{d}%',
          // Figma: 4px gap (spacing-1) between the text and the pointer.
          distanceToLabelLine: PIE_LABEL_GAP,
          // eCharts default 10px; Figma lets label text reach the frame edge.
          bleedMargin: PIE_LABEL_BLEED,
        },
        // Figma pointer: diagonal 'pointer front' (12×9 → 15px in the label
        // component) + a 16px horizontal segment.
        labelLine: { show: outside, length: PIE_LABEL_LINE, length2: PIE_LABEL_LINE2 },
        data: pieVariantData(args.data, args.variant ?? 'categorical'),
      },
    ],
  };
}

export function donutChartOption(args: {
  data: { name: string; value: number }[];
  /** Inner / outer radius as percentages (default ['55%', '78%']). */
  radius?: [string, string];
  centerLabel?: string;
}): EChartsCoreOption {
  return {
    tooltip: { trigger: 'item' },
    legend: { show: true },
    series: [
      {
        type: 'pie',
        radius: args.radius ?? ['55%', '78%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: true,
        label: { show: false, position: 'center' },
        emphasis: {
          label: {
            show: !!args.centerLabel,
            fontSize: 16,
            fontWeight: 500,
            formatter: () => args.centerLabel ?? '',
          },
        },
        labelLine: { show: false },
        data: args.data,
      },
    ],
  };
}
