// Gauge option builder and arc geometry (rendered by `ui/gauge.tsx`).
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).
// `import type`: an inline `{ type … }` keeps a side-effect import that loads eCharts eagerly.
import type { EChartsCoreOption } from '@/lib/echarts';
import { cssVarReader } from '@/lib/css-var';

/* ──────────────────────────────────────────────────────────────────────
 * Gauge chart — single-value arc indicator. Mirrors the Figma "Gauge Chart"
 * component set (node 45843:6379). Three arc shapes (Full Circle / Half Circle
 * / 240 Circle) render via the eCharts gauge series here; the linear
 * `Horizontal` shape is a token-driven div (see <GaugeBar /> in `ui/gauge.tsx`).
 *
 * Figma binds the progress fill to `chart/accent` (→ --c3-style-chart-accent)
 * and the track to `basic-border-border`. The Ticker style paints the whole
 * axis in colored zones (chart/success → warning → danger) with a bold pointer
 * at the value; Default paints a single accent progress arc with a thin ruler
 * of ticks and a small threshold tick at an independent `threshold` value.
 *
 * Deviations from Figma (approved — eCharts approximation, recorded in the
 * parity registry):
 *   - Progress caps are flat in code (roundCap:false) to match Figma's
 *     square-capped arcs; eCharts still renders anti-aliased arc ends.
 *   - The ruler is NOT drawn by eCharts: it is an SVG tick overlay in
 *     `ui/gauge.tsx` (<GaugeArcRuler>), one 1px radial line per Figma dash, so
 *     every tick renders at identical weight (canvas axisTick antialiasing made
 *     ticks vary in thickness by angle).
 *   - The threshold "current value" tick is drawn with the eCharts pointer,
 *     styled to the node's small rectangle (fg-secondary tick / fg-primary on
 *     Ticker) rather than a swapped instance.
 * ──────────────────────────────────────────────────────────────────── */

export type GaugeShape = 'full' | 'half' | 'arc-240';
export type GaugeStyle = 'default' | 'ticker';

/** A colored zone for the Ticker style: fill the axis up to `to` (in the
 *  gauge's own units) with `color` (a resolved CSS color / token value). */
export interface GaugeSegment {
  to: number;
  color: string;
}

const GAUGE_ANGLES: Record<GaugeShape, { startAngle: number; endAngle: number }> = {
  // eCharts angles run counter-clockwise from 3-o'clock. The half
  // gauge spans the TOP half (180° → 0° = left → right).
  half: { startAngle: 180, endAngle: 0 },
  // 240° arc with a wedge missing at the BOTTOM (Figma "240 Circle":
  // arc opens downward).
  'arc-240': { startAngle: 210, endAngle: -30 },
  // Full ring starting at the TOP and sweeping clockwise.
  full: { startAngle: 90, endAngle: -270 },
};

/**
 * Shared radial geometry for the arc gauges, so the eCharts band (track /
 * progress / threshold) and the SVG ruler overlay in `ui/gauge.tsx` share one
 * center. Everything is keyed to the square canvas (chartPx).
 *
 * The band is drawn by eCharts' axisLine: its width extends INWARD from the
 * `radius`, so the band spans [radiusPx − stroke, radiusPx]. Figma's `Value
 * track` ellipse fills the frame (x 0, width = chartPx, strokeAlign INSIDE) on
 * every arc variant of 45843:6379, so the band's outer edge is FLUSH with the
 * frame — no inset. (A former ~5px inset pushed the band inward until it
 * touched the ruler, closing Figma's band→ruler gap.)
 */
export function gaugeArcGeometry(canvasPx: number) {
  const half = canvasPx / 2;
  return {
    center: half,
    /** Band OUTER radius (flush with the frame). */
    radiusPx: half,
  };
}

/** Start / end angles (eCharts convention: degrees, counter-clockwise from
 *  3 o'clock; arcs sweep clockwise from start to end). */
export function gaugeArcAngles(shape: GaugeShape) {
  return GAUGE_ANGLES[shape];
}

export function gaugeChartOption(args: {
  /** Current value, in the same units as min/max. */
  value: number;
  /** Bottom of the range. Default 0. */
  min?: number;
  /** Top of the range. Default 100. */
  max?: number;
  /** Arc shape. Default `half`. */
  shape?: GaugeShape;
  /** `default` = single accent arc; `ticker` = colored zones + bold pointer. */
  style?: GaugeStyle;
  /** Track + progress stroke width, in pixels (per-size, from the node). */
  strokeWidth: number;
  /** The square canvas size (px) the arc is inscribed in — used to place the
   *  threshold tick at the band centerline in exact pixels. */
  canvasPx?: number;
  /** Show the value threshold tick (Figma `showThresholdSingle`). */
  showThreshold?: boolean;
  /** Default style only: where the threshold tick sits (in min/max units),
   *  independent of `value`. Omitted → no tick. Ticker ignores it (its
   *  pointer marks the value). */
  threshold?: number;
  /** Threshold tick length (px) — the small rectangle's long side. */
  thresholdLength?: number;
  /** Threshold tick width (px). */
  thresholdWidth?: number;
  /** Ticker zones. When omitted the Ticker style falls back to a single
   *  accent arc (i.e. behaves like Default). */
  segments?: GaugeSegment[];
}): EChartsCoreOption {
  const min = args.min ?? 0;
  const max = args.max ?? 100;
  const shape = args.shape ?? 'half';
  const style = args.style ?? 'default';
  const stroke = args.strokeWidth;
  const { startAngle, endAngle } = GAUGE_ANGLES[shape];

  const readVar = cssVarReader();
  // Track = Figma basic-border-border (#e5e5e5). Progress = Figma chart/accent
  // (→ --c3-style-chart-accent, #2563eb light / blue-300 dark).
  const trackColor = readVar('--c3-style-basic-border-border', '#e5e5e5');
  const accent = readVar('--c3-style-chart-accent', '#2563eb');
  // Threshold tick: fg-secondary on Default, fg-primary on Ticker (per node).
  const thresholdColor =
    style === 'ticker'
      ? readVar('--c3-style-basic-fg-primary', '#0a0a0a')
      : readVar('--c3-style-basic-fg-secondary', '#737373');

  // Build the axisLine color stops. Ticker = colored zones; Default = a full
  // track (the accent fill is drawn by `progress`).
  const axisLineColor: [number, string][] =
    style === 'ticker' && args.segments && args.segments.length
      ? args.segments.map((s) => [
          Math.max(0, Math.min(1, (s.to - min) / (max - min))),
          s.color,
        ])
      : [[1, trackColor]];

  // The eCharts canvas is a SQUARE (chartPx × chartPx) for every arc shape so
  // that eCharts' radius (keyed to min(width,height)) is always the full
  // diameter — the wrapper crops the unused portion for half / 240. Center the
  // arc in that square; the wrapper's overflow-hidden reveals the right band.
  const center: [string, string] = ['50%', '50%'];

  // ── Radial geometry (pixel-exact, consistent across all sizes) ───────────
  // Shared with the SVG ruler overlay in `ui/gauge.tsx` via gaugeArcGeometry,
  // so the band, threshold, and ruler always scale together.
  const { radiusPx } = gaugeArcGeometry(args.canvasPx ?? 320);
  const radius = radiusPx; // eCharts accepts px number
  const bandCenter = radiusPx - stroke / 2; // band centerline radius

  // The threshold tick — a rectangle the FULL height of the stroke, centered
  // on the band's centerline so it straddles the band (flush with the inner and
  // outer edges), matching the Figma Indicator (a stroke-tall × 4px bar).
  // Geometry in exact px: centerline Rc = R − stroke/2. A `rect` pointer of
  // radial length = len, offset out by (Rc − len/2), is centered on Rc.
  const thresholdPointer = () => {
    const len = args.thresholdLength ?? stroke;
    return {
      show: true,
      icon: 'rect',
      length: len,
      width: args.thresholdWidth ?? 4,
      offsetCenter: [0, -(bandCenter - len / 2)],
      // 1px border-border hairline = the Figma Indicator's white-gap outline
      // against the colored track.
      itemStyle: {
        color: thresholdColor,
        borderColor: readVar('--c3-style-basic-border-border', '#e5e5e5'),
        borderWidth: 1,
      },
    };
  };

  // Base gauge: track + progress fill + threshold pointer. The ruler is NOT
  // drawn here — it is an SVG overlay in `ui/gauge.tsx` (<GaugeArcRuler>),
  // stacked above the canvas so it paints over the fill like Figma's tick ring.
  const series: Record<string, unknown>[] = [
    {
      type: 'gauge',
      startAngle,
      endAngle,
      min,
      max,
      center,
      radius,
      // Track behind the progress arc (Ticker paints zones here).
      axisLine: {
        lineStyle: {
          width: stroke,
          color: axisLineColor,
        },
      },
      // Default draws its accent fill via `progress`; Ticker's fill is the
      // colored axisLine itself, so no progress arc there.
      progress: {
        show: style !== 'ticker',
        width: stroke,
        roundCap: false,
        itemStyle: { color: accent },
      },
      // Ticker: the pointer marks the current value (on this series).
      // Default: the threshold is independent of the value, so it's drawn by
      // its own series below (eCharts drives a series' pointer AND progress
      // from the same datum, so it can't live here).
      pointer: style === 'ticker' && args.showThreshold ? thresholdPointer() : { show: false },
      anchor: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { show: false },
      title: { show: false },
      detail: { show: false },
      data: [{ value: args.value }],
    },
  ];

  // Default style: the threshold marker sits at `args.threshold`, independent
  // of the value/progress fill. Transparent axisLine, no progress — only the
  // pointer paints. Rendered only when a threshold is supplied.
  if (style !== 'ticker' && args.showThreshold && args.threshold != null) {
    series.push({
      type: 'gauge',
      startAngle,
      endAngle,
      min,
      max,
      center,
      radius,
      z: 6,
      axisLine: { show: false },
      progress: { show: false },
      pointer: thresholdPointer(),
      anchor: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { show: false },
      title: { show: false },
      detail: { show: false },
      data: [{ value: Math.max(min, Math.min(max, args.threshold)) }],
    });
  }

  return { series };
}
