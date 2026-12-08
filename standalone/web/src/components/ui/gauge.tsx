import * as React from 'react';
import { Info } from 'lucide-react';
import { Chart } from '@/components/ui/chart';
import {
  gaugeArcAngles,
  gaugeArcGeometry,
  gaugeChartOption,
  type GaugeShape,
  type GaugeStyle,
  type GaugeSegment,
} from '@/components/ui/chart-options';
import { cn } from '@/lib/utils';
import { GAUGE_TICKER_SEGMENTS_DEFAULT } from '@/components/ui/gauge-constants';

/**
 * Ion Gauge Chart — single-value arc / bar indicator.
 *
 * Mirrors the Figma "Gauge Chart" component set (node 45843:6379), which has
 * THREE axes:
 *   Style: Default | Ticker            → `style`  (default | ticker)
 *   Shape: Full Circle | Half Circle | 240 Circle | Horizontal
 *                                       → `shape`  (full | half | arc-240 | horizontal)
 *   Size:  xl | lg | md | sm | xs | xxs → `size`
 *
 * The three arc shapes render via the eCharts gauge series (see
 * `gaugeChartOption`); the `Horizontal` shape is a token-driven bar rendered by
 * <GaugeBar> since eCharts gauges are arc-only. `<Gauge shape="horizontal">`
 * transparently delegates to <GaugeBar>.
 *
 * Anatomy (read from the node, per size):
 *   - Track   → basic-border-border (#e5e5e5)
 *   - Progress (Default) → chart/accent (--c3-style-chart-accent, #2563eb)
 *   - Ticker zones       → chart/success → warning → danger (a `segments` prop)
 *   - Value   → basic-fg-primary, Display/Heading per size (regular 400)
 *   - Upper "/N" → basic-fg-secondary, per size (xl/lg/md only)
 *   - Label   → basic-fg-secondary, Label L2/L3 (xl/lg/md only)
 *   - Ruler   → basic-border-neutral tick ring (xl/lg/md/sm only)
 *   - Threshold tick → fg-secondary (Default, at the independent `threshold`
 *     prop) / fg-primary (Ticker, at `value`)
 *
 * Figma → code name map: `Style` Default/Ticker → `style`; `Shape` Full
 * Circle/Half Circle/240 Circle/Horizontal → `shape` full/half/arc-240/horizontal;
 * `Size` xl…xxs → `size`; `showUpperNumber` → `showUpperNumber`; `showRuler`
 * → `showRuler`; `showThresholdSingle` → `showThreshold`; the per-size
 * `Indicator` instance-swap is drawn by the chart pointer.
 *
 * Approved deviations (eCharts approximation; see registry parity.notes):
 *   - flat-but-antialiased arc caps; threshold drawn with the eCharts pointer
 *     styled to the node tick. The arc ruler is an SVG overlay
 *     (<GaugeArcRuler>), not eCharts axisTick.
 */

export type GaugeSize = 'xl' | 'lg' | 'md' | 'sm' | 'xs' | 'xxs';

/* Per-size specification, read from the Figma nodes:
 *   stroke  — arc band width (Full Circle `border-N`): xl24 lg16 md12 sm8 xs6 xxs4
 *   value   — value text style (regular 400 except xxs = label medium 500)
 *   upper   — the "/N" upper number style (null → not shown at this size)
 *   label   — the caption style (null → not shown at this size)
 *   ruler   — whether the tick ruler is present
 *   rulerTick — ruler tick length (px). Figma draws the ruler as a `Ruler track`
 *             ellipse, strokeAlign INSIDE, dashPattern [1, 9] → each tick is
 *             1px wide and exactly strokeWeight long: xl4 lg3 md2 sm2
 *             (xl 45843:6373, lg/md/sm Default Full/Half/240 nodes). 0 = no ruler.
 *   rulerRadius — the `Ruler track` ellipse radius = the ticks' OUTER radius:
 *             xl 131 (262px @ x29) · lg 100 (200 @ x20) · md 65 (130 @ x15) ·
 *             sm 50 (100 @ x10), identical on every arc shape. The band's inner
 *             edge is chartPx/2 − stroke (136 / 104 / 68 / 52), so Figma leaves a
 *             GAP between band and ticks: xl 5 · lg 4 · md 3 · sm 2 px.
 *   barRulerTick — Horizontal ruler tick height (px), Figma `Ruler track`
 *             (border-top dashed [1, 9]) height: xl8 lg8 md4 sm4 xs2 xxs2
 *             (45864:615 / 45872:2259 / 2262 / 2292 / 2326 / 2360).
 *   thresholdLength/Width — the threshold tick rectangle (arc shapes)
 */
interface GaugeSizeSpec {
  stroke: number;
  chartPx: number;
  valueClass: string;
  upperClass: string | null;
  labelClass: string | null;
  ruler: boolean;
  rulerTick: number;
  rulerRadius: number;
  barRulerTick: number;
  thresholdLength: number;
  thresholdWidth: number;
}

// chartPx = the Full Circle frame size at each step (xl 320 → xxs 36); the arc
// shapes share the same band geometry. Used as the default square canvas.
const GAUGE_SIZES: Record<GaugeSize, GaugeSizeSpec> = {
  xl: {
    stroke: 24,
    chartPx: 320,
    valueClass: 'text-c3-regular-display-d2', // 48 / normal
    upperClass: 'text-c3-regular-heading-h3', // 20 / 28
    labelClass: 'text-c3-regular-label-l2', // 14 / 16
    ruler: true,
    rulerTick: 4,
    rulerRadius: 131,
    barRulerTick: 8,
    thresholdLength: 24,
    thresholdWidth: 4,
  },
  lg: {
    stroke: 16,
    chartPx: 240,
    valueClass: 'text-c3-regular-display-d3', // 36 / 40
    upperClass: 'text-c3-regular-body-p1', // 16 / 24
    labelClass: 'text-c3-regular-label-l2', // 14 / 16
    ruler: true,
    rulerTick: 3,
    rulerRadius: 100,
    barRulerTick: 8,
    thresholdLength: 16,
    thresholdWidth: 4,
  },
  md: {
    stroke: 12,
    chartPx: 160,
    valueClass: 'text-c3-regular-heading-h1', // 30 / 36
    upperClass: 'text-c3-regular-body-p2', // 14 / 20
    labelClass: 'text-c3-regular-label-l3', // 12 / 12
    ruler: true,
    rulerTick: 2,
    rulerRadius: 65,
    barRulerTick: 4,
    thresholdLength: 12,
    thresholdWidth: 2,
  },
  sm: {
    stroke: 8,
    chartPx: 120,
    valueClass: 'text-c3-regular-heading-h2', // 24 / 32
    upperClass: null,
    labelClass: null,
    ruler: true,
    rulerTick: 2,
    rulerRadius: 50,
    barRulerTick: 4,
    thresholdLength: 8,
    thresholdWidth: 2,
  },
  xs: {
    stroke: 6,
    chartPx: 80,
    valueClass: 'text-c3-regular-heading-h3', // 20 / 28
    upperClass: null,
    labelClass: null,
    ruler: false,
    rulerTick: 0,
    rulerRadius: 0,
    barRulerTick: 2,
    thresholdLength: 6,
    thresholdWidth: 2,
  },
  xxs: {
    stroke: 4,
    chartPx: 36,
    valueClass: 'text-c3-regular-label-l3', // 12 / 12 (medium 500)
    upperClass: null,
    labelClass: null,
    ruler: false,
    rulerTick: 0,
    rulerRadius: 0,
    barRulerTick: 2,
    thresholdLength: 4,
    thresholdWidth: 2,
  },
};

// Half arc is half as tall as its square canvas; 240 arc is 3/4. Full = square.
const SHAPE_HEIGHT_RATIO: Record<GaugeShape, number> = {
  full: 1,
  half: 0.5,
  'arc-240': 0.75,
};

export interface GaugeProps {
  /** `default` = single accent arc; `ticker` = colored zones. Default `default`. */
  style?: GaugeStyle;
  /** Arc shape. `horizontal` delegates to <GaugeBar>. Default `half`. */
  shape?: GaugeShape | 'horizontal';
  /** Size step. Default `xl`. */
  size?: GaugeSize;
  /** Current value, in the same units as min/max. */
  value: number;
  /** Bottom of the range. Default 0. */
  min?: number;
  /** Top of the range. Default 100. */
  max?: number;
  /** Caption below the value. Shown only at xl/lg/md. */
  label?: React.ReactNode;
  /** Show the "/max" upper number beside the value. Shown only at xl/lg/md. Default true. */
  showUpperNumber?: boolean;
  /** Show the tick ruler. Available at xl/lg/md/sm. Default true. */
  showRuler?: boolean;
  /** Show the threshold tick. Default true. */
  showThreshold?: boolean;
  /**
   * Default style only: where the threshold tick sits, in min/max units —
   * independent of `value` (Figma draws the Indicator separately from the
   * Value track). Omitted → no tick. Ticker ignores it (its tick marks `value`).
   */
  threshold?: number;
  /** When true, render an info-circle next to the label. */
  showInfo?: boolean;
  /** Tooltip / aria-label on the info icon. */
  infoLabel?: string;
  /** Override the displayed value text (e.g. for percentage formatting). */
  valueFormatter?: (value: number) => React.ReactNode;
  /** Ticker zones (resolved colors). Defaults to the Figma success/warning/danger split. */
  segments?: GaugeSegment[];
  className?: string;
}

export function Gauge({
  shape = 'half',
  ...props
}: GaugeProps) {
  // Horizontal shape is a bar, not an arc — delegate. This dispatch happens
  // BEFORE any hooks so both branches keep a stable hook order (the arc body
  // lives in <GaugeArc>, which always runs its hooks unconditionally).
  if (shape === 'horizontal') {
    return <GaugeBar {...props} />;
  }
  return <GaugeArc shape={shape} {...props} />;
}

/**
 * The arc gauge (full / half / 240). Split out of <Gauge> so its `React.useMemo`
 * is never called conditionally — <Gauge> does the horizontal-vs-arc dispatch,
 * and this component only ever renders for an arc shape.
 */
function GaugeArc({
  style = 'default',
  shape = 'half',
  size = 'xl',
  value,
  min = 0,
  max = 100,
  label,
  showUpperNumber = true,
  showRuler = true,
  showThreshold = true,
  threshold,
  showInfo,
  infoLabel,
  valueFormatter,
  segments,
  className,
}: Omit<GaugeProps, 'shape'> & { shape?: GaugeShape }) {
  const spec = GAUGE_SIZES[size];
  const arcShape = shape as GaugeShape;
  // The eCharts canvas is a SQUARE (chartPx × chartPx) so the arc renders at
  // full diameter (eCharts keys radius to min(width,height)). The visible
  // wrapper is cropped to the shape's height and reveals the relevant band:
  //   full   → full square
  //   half   → top half (the 180°→0° arc bulges up from the vertical center)
  //   arc-240→ top three-quarters (the wedge opens downward)
  const canvas = spec.chartPx;
  const height = Math.round(canvas * SHAPE_HEIGHT_RATIO[arcShape]);
  const width = canvas;

  // Where the value/label header sits inside the visible (cropped) box. Full &
  // 240 center it; half sits it at the bottom (the semicircle's flat edge /
  // interior), matching Figma's value-under-the-arc placement.
  const headerPositionClass =
    arcShape === 'half' ? 'inset-x-0 bottom-1 justify-end' : 'inset-0 justify-center';

  const resolvedSegments =
    style === 'ticker'
      ? segments ??
        GAUGE_TICKER_SEGMENTS_DEFAULT.map((s) => ({
          to: min + ((max - min) * s.toPct) / 100,
          color: `var(${s.token})`, // a token: <Chart> / CSS resolve it per theme
        }))
      : undefined;

  const option = gaugeChartOption({
    value,
    min,
    max,
    shape: arcShape,
    style,
    strokeWidth: spec.stroke,
    canvasPx: canvas,
    showThreshold,
    threshold,
    thresholdLength: spec.thresholdLength,
    thresholdWidth: spec.thresholdWidth,
    segments: resolvedSegments,
  })

  return (
    <div
      data-slot="gauge"
      data-style={style}
      data-shape={arcShape}
      data-size={size}
      className={cn('relative mx-auto overflow-hidden', className)}
      style={{ height, width, maxWidth: '100%' }}
    >
      {/* Square canvas — cropped by the wrapper for half / 240. */}
      <div className="absolute inset-x-0 top-0" style={{ height: canvas }}>
        <Chart option={option} height={canvas} />
      </div>
      {spec.ruler && showRuler ? (
        <GaugeArcRuler shape={arcShape} size={size} canvas={canvas} spec={spec} />
      ) : null}
      <GaugeText
        headerPosition={headerPositionClass}
        spec={spec}
        max={max}
        value={valueFormatter ? valueFormatter(value) : value}
        label={label}
        showUpperNumber={showUpperNumber}
        showInfo={showInfo}
        infoLabel={infoLabel}
      />
    </div>
  );
}

/**
 * Ruler tick INTERVALS per arc shape × size, counted from the Figma renders of
 * each `Ruler track` ellipse (dashPattern [1, 9], strokeAlign INSIDE). Figma
 * fits its dashes per path, so the count is NOT a fixed pitch rule — e.g. the
 * 240 arcs are denser than 2/3 of the full ring. Read, don't derive:
 *   full  (closed — N ticks):     xl 80 · lg 64 · md 48 · sm 32
 *         (45843:6954 · 45847:114 · 45848:120 · 45848:122)
 *   half  (open — N+1, both ends): xl 40 · lg 32 · md 24 · sm 16
 *         (45848:124 · 45848:126 · 45848:128 · 45848:130)
 *   240   (open):                  xl 56 · lg 40 · md 24 · sm 24 intervals
 *         (45848:175 · 45848:182 · 45848:189 · 45848:195). lg/md/sm draw a
 *         tick at both ends (N+1). xl draws only 56 ticks: Figma's dash run
 *         stops one pitch before the arc end (last tick ≈25.7°, arc ends at
 *         30°), so there is NO right-end tick — reproduced as-is.
 * xs / xxs have no ruler (spec.ruler = false).
 */
const GAUGE_RULER_INTERVALS: Record<GaugeShape, Partial<Record<GaugeSize, number>>> = {
  full: { xl: 80, lg: 64, md: 48, sm: 32 },
  half: { xl: 40, lg: 32, md: 24, sm: 16 },
  'arc-240': { xl: 56, lg: 40, md: 24, sm: 24 },
};

/** Tick count overrides where Figma's drawn count ≠ the default
 *  (closed: N, open: N+1). See GAUGE_RULER_INTERVALS. */
const GAUGE_RULER_COUNT_OVERRIDE: Partial<Record<GaugeShape, Partial<Record<GaugeSize, number>>>> = {
  'arc-240': { xl: 56 },
};

/**
 * Arc ruler — an SVG overlay on the square eCharts canvas. One 1px radial line
 * per Figma dash, from the `Ruler track` radius (spec.rulerRadius, which sits
 * a few px inside the band) inward by its strokeWeight (spec.rulerTick).
 *
 * Why SVG and not eCharts axisTick: canvas axisTick snaps some 1px lines to
 * the pixel grid (crisp + dark near 12/3/6/9 o'clock) and antialiases others
 * (soft + light), so ticks visibly varied in thickness around the ring. These
 * lines are deliberately NOT snapped — every tick gets the same sub-pixel
 * treatment, matching Figma's render (cardinal ticks at 50% coverage).
 * Color via currentColor → basic-border-neutral, so the .dark swap applies.
 */
function GaugeArcRuler({
  shape,
  size,
  canvas,
  spec,
}: {
  shape: GaugeShape;
  size: GaugeSize;
  canvas: number;
  spec: GaugeSizeSpec;
}) {
  const intervals = GAUGE_RULER_INTERVALS[shape][size];
  if (!intervals || spec.rulerTick <= 0) return null;

  const { center } = gaugeArcGeometry(canvas);
  // Outer radius read from the node (NOT the band's inner edge — Figma keeps a
  // band→ruler gap; see GaugeSizeSpec.rulerRadius).
  const rOuter = spec.rulerRadius;
  const rInner = rOuter - spec.rulerTick;
  const { startAngle, endAngle } = gaugeArcAngles(shape);
  const sweep = startAngle - endAngle; // clockwise sweep, degrees
  const closed = shape === 'full';
  const count =
    GAUGE_RULER_COUNT_OVERRIDE[shape]?.[size] ?? (closed ? intervals : intervals + 1);

  const ticks = Array.from({ length: count }, (_, i) => {
    // eCharts convention (CCW from 3 o'clock, y-up) → SVG (y-down).
    const rad = ((startAngle - (sweep * i) / intervals) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
      x1: center + rOuter * cos,
      y1: center - rOuter * sin,
      x2: center + rInner * cos,
      y2: center - rInner * sin,
    };
  });

  return (
    <svg
      data-slot="gauge-ruler"
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 text-[color:var(--c3-style-basic-border-neutral)]"
      width={canvas}
      height={canvas}
      viewBox={`0 0 ${canvas} ${canvas}`}
      shapeRendering="geometricPrecision"
    >
      <g stroke="currentColor" strokeWidth={1} strokeLinecap="butt">
        {ticks.map((t, i) => (
          <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />
        ))}
      </g>
    </svg>
  );
}

/**
 * Centered value + "/max" upper number + label overlay positioned absolutely
 * over the gauge. Typography + which lines show is driven by the per-size spec.
 */
function GaugeText({
  headerPosition,
  spec,
  max,
  value,
  label,
  showUpperNumber,
  showInfo,
  infoLabel,
}: {
  headerPosition: string;
  spec: GaugeSizeSpec;
  max: number;
  value: React.ReactNode;
  label?: React.ReactNode;
  showUpperNumber?: boolean;
  showInfo?: boolean;
  infoLabel?: string;
}) {
  return (
    <div
      data-slot="gauge-header"
      aria-hidden={false}
      className={cn(
        'pointer-events-none absolute flex flex-col items-center gap-[var(--c3-style-spacing-2)] text-center',
        headerPosition,
      )}
    >
      <div className="flex items-end justify-center gap-[var(--c3-style-spacing-2)] font-sans">
        <span
          data-slot="gauge-value"
          className={cn(spec.valueClass, 'tabular-nums text-[color:var(--c3-style-basic-fg-primary)]')}
        >
          {value}
        </span>
        {spec.upperClass && showUpperNumber ? (
          <span
            data-slot="gauge-upper"
            className={cn(
              'flex items-center gap-[var(--c3-style-spacing-2)] pb-[var(--c3-style-spacing-2)] tabular-nums',
              spec.upperClass,
              'text-[color:var(--c3-style-basic-fg-secondary)]',
            )}
          >
            <span>/</span>
            <span>{max}</span>
          </span>
        ) : null}
      </div>
      {spec.labelClass && label != null ? (
        <span
          data-slot="gauge-label"
          className={cn(
            'inline-flex items-center gap-[var(--c3-style-spacing-2)] overflow-hidden font-sans text-ellipsis',
            spec.labelClass,
            'text-[color:var(--c3-style-basic-fg-secondary)]',
          )}
        >
          {label}
          {showInfo ? (
            <Info
              aria-label={infoLabel ?? undefined}
              className="size-3.5 shrink-0 text-[color:var(--c3-style-basic-fg-secondary)]"
            />
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────
 * Horizontal shape — Figma "Shape=Horizontal". A fat horizontal track with a
 * value fill (Default) or colored zones (Ticker), a threshold tick, an
 * optional dashed ruler, and the same value + label header below.
 * ──────────────────────────────────────────────────────────────────── */

// Bar track height per size (Figma Track-horizontal height): the arc stroke
// doubles as the bar thickness. xl24 lg16 md12 sm8 xs6 xxs4.
export interface GaugeBarProps {
  style?: GaugeStyle;
  size?: GaugeSize;
  value: number;
  min?: number;
  max?: number;
  label?: React.ReactNode;
  showUpperNumber?: boolean;
  showRuler?: boolean;
  showThreshold?: boolean;
  /** Default style only: threshold tick position (min/max units), independent of `value`. Omitted → no tick. */
  threshold?: number;
  showInfo?: boolean;
  infoLabel?: string;
  valueFormatter?: (value: number) => React.ReactNode;
  segments?: GaugeSegment[];
  className?: string;
}

export function GaugeBar({
  style = 'default',
  size = 'xl',
  value,
  min = 0,
  max = 100,
  label,
  showUpperNumber = true,
  showRuler = true,
  showThreshold = true,
  threshold,
  showInfo,
  infoLabel,
  valueFormatter,
  segments,
  className,
}: GaugeBarProps) {
  const spec = GAUGE_SIZES[size];
  const barHeight = spec.stroke;
  const range = max - min || 1;
  const pct = Math.max(0, Math.min(1, (value - min) / range));

  const ticker = style === 'ticker';
  // Ticker's tick marks the value; Default's tick is an independent threshold.
  const thresholdPct = ticker
    ? pct
    : threshold != null
      ? Math.max(0, Math.min(1, (threshold - min) / range))
      : null;
  const resolvedSegments: GaugeSegment[] | undefined = ticker
    ? segments ??
      GAUGE_TICKER_SEGMENTS_DEFAULT.map((s) => ({
        to: min + (range * s.toPct) / 100,
        color: `var(${s.token})`, // a token: <Chart> / CSS resolve it per theme
      }))
    : undefined;

  // Threshold tick color per node: fg-primary (Ticker) / fg-secondary (Default).
  return (
    <div
      data-slot="gauge-bar"
      data-style={style}
      data-size={size}
      className={cn('flex w-full flex-col items-center gap-[var(--c3-style-spacing-4)]', className)}
    >
      {/* Track */}
      <div
        data-slot="gauge-bar-track"
        className="relative w-full overflow-hidden bg-[var(--c3-style-basic-border-border)]"
        style={{ height: barHeight }}
      >
        {ticker && resolvedSegments ? (
          // Colored zones stacked left → right (widest first so each shorter
          // zone paints over it), matching the Figma layered value tracks.
          resolvedSegments
            .slice()
            .reverse()
            .map((seg, i) => (
              <div
                key={i}
                className="absolute inset-y-0 left-0"
                style={{
                  width: `${Math.max(0, Math.min(1, (seg.to - min) / range)) * 100}%`,
                  backgroundColor: seg.color,
                }}
              />
            ))
        ) : (
          <div
            data-slot="gauge-bar-fill"
            className="absolute inset-y-0 left-0 bg-[var(--c3-style-chart-accent)]"
            style={{ width: `${pct * 100}%` }}
          />
        )}
        {showThreshold && thresholdPct != null ? (
          <div
            data-slot="gauge-bar-threshold"
            className={cn(
              // Ticker: tick at the value. Default: tick at `threshold`,
              // independent of the fill. 1px border-border hairline gives the
              // white-gap outline against the colored track.
              'absolute inset-y-0 border border-[var(--c3-style-basic-border-border)]',
              ticker
                ? 'bg-[var(--c3-style-basic-fg-primary)]'
                : 'bg-[var(--c3-style-basic-fg-secondary)]',
            )}
            style={{ left: `${thresholdPct * 100}%`, width: spec.thresholdWidth, transform: 'translateX(-50%)' }}
          />
        ) : null}
      </div>

      {/* Ruler: a row of evenly-spaced 1px vertical ticks spanning the track
          width, bounded by left/right end caps. Figma's node markup is
          `border-t-8 border-dashed`, but Chrome scales dash length to the 8px
          border thickness (fat dashes), which doesn't match Figma's fine
          fixed-pitch dashes. A repeating-linear-gradient tiles from x=0 and
          leaves a ragged partial cell at the right (and doubles the first tick
          onto the left cap) because the bar width is fluid (w-full) and never an
          exact multiple of the pitch — that produced the "bunched at the start,
          uneven at the right" artifact. Instead lay out a FIXED tick count with
          flex `justify-between`: the first tick pins to the left cap, the last
          to the right cap, and every gap is mathematically equal at ANY width.
          TICK_COUNT=26 → 25 gaps ≈ the arc half-gauge cadence; the gap scales
          with the bar but stays uniform (≥ the 12px arc minimum at normal
          widths). The first/last ticks ARE the end caps (Figma "Ruler Space"
          45872:2253 draws 1px border-l/r caps with the dashes inset by one
          pitch, so the caps are never doubled) — do not add border-x here, or
          a 1px border lands beside the edge tick and the ends render 2px. */}
      {spec.ruler && showRuler ? (
        <div
          data-slot="gauge-bar-ruler"
          className="flex w-full items-start justify-between"
        >
          {Array.from({ length: 26 }, (_, i) => (
            <span
              key={i}
              className="w-px bg-[var(--c3-style-basic-border-neutral)]"
              style={{ height: spec.barRulerTick }}
            />
          ))}
        </div>
      ) : null}

      {/* Header */}
      <div className="flex w-full flex-col items-center gap-[var(--c3-style-spacing-2)] text-center">
        <div className="flex items-end justify-center gap-[var(--c3-style-spacing-2)] font-sans">
          <span
            data-slot="gauge-value"
            className={cn(spec.valueClass, 'tabular-nums text-[color:var(--c3-style-basic-fg-primary)]')}
          >
            {valueFormatter ? valueFormatter(value) : value}
          </span>
          {spec.upperClass && showUpperNumber ? (
            <span
              data-slot="gauge-upper"
              className={cn(
                'flex items-center gap-[var(--c3-style-spacing-2)] pb-[var(--c3-style-spacing-2)] tabular-nums',
                spec.upperClass,
                'text-[color:var(--c3-style-basic-fg-secondary)]',
              )}
            >
              <span>/</span>
              <span>{max}</span>
            </span>
          ) : null}
        </div>
        {spec.labelClass && label != null ? (
          <span
            data-slot="gauge-label"
            className={cn(
              'inline-flex items-center gap-[var(--c3-style-spacing-2)] overflow-hidden font-sans text-ellipsis',
              spec.labelClass,
              'text-[color:var(--c3-style-basic-fg-secondary)]',
            )}
          >
            {label}
            {showInfo ? (
              <Info
                aria-label={infoLabel ?? undefined}
                className="size-3.5 shrink-0 text-[color:var(--c3-style-basic-fg-secondary)]"
              />
            ) : null}
          </span>
        ) : null}
      </div>
    </div>
  );
}
