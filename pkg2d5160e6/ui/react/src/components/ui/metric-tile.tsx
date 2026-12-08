import * as React from 'react';
import { ArrowDown, ArrowUp, Info, Minus } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { listHeaderLabelClass, listHeaderValueClass } from './list-header-classes';

/**
 * Ion MetricTile — a single-KPI display tile ("Metric Tile Base" in Figma,
 * node 43614:17489). It is a BARE, transparent block: a header (metric name +
 * optional info icon, then the value), an optional change/delta row, and an
 * optional visualization slot (a sparkline). It has NO surface of its own — no
 * border, no fill, no shadow, no padding, no interactive/hover behavior. Those
 * belong to the enclosing Container, not the tile.
 *
 * Two orientations:
 *   - `stacked` (default) — header block above the visualization (column).
 *   - `inline` — header block and visualization side-by-side (row, each flex-1).
 *
 * Composable subcomponents:
 *
 *   <MetricTile orientation="stacked">
 *     <MetricTileHeader>
 *       <MetricTileLabel>Metric Name</MetricTileLabel>
 *       <MetricTileInfo aria-label="About this metric" />
 *       <MetricTileValue>12,345</MetricTileValue>
 *       <MetricTileChange tone="positive" direction="up">10% (50)</MetricTileChange>
 *     </MetricTileHeader>
 *     <MetricTileVisualization>
 *       <MySparkline />
 *       <MetricTileAxis start="12 mo ago" end="Now" />
 *     </MetricTileVisualization>
 *   </MetricTile>
 *
 * Figma → code name map: Figma `Orientation` → `orientation`; `Truncate Title`
 * (Yes/No) → `truncate` boolean on the tile (drives MetricTileLabel truncation);
 * Figma `showChange` / `showVisualization` are expressed here by whether the
 * corresponding subcomponent is rendered.
 *
 * Text styles (all from the node): Label + Change = L3 12/12 medium; Value = H4
 * 18/28 medium; Axis labels = P3 12/16 regular. Colors: label/axis
 * basic-fg-secondary (#737373), value basic-fg-primary (#0a0a0a), change tone
 * (success = basic-fg-success #15803d — the only tone drawn in this node).
 */

/* ----------------------------- Root ----------------------------------- */

const tileVariants = cva('group/tile flex gap-2', {
  variants: {
    orientation: {
      stacked: 'flex-col',
      inline: 'flex-row items-start',
    },
  },
  defaultVariants: { orientation: 'stacked' },
});

export interface MetricTileProps
  extends React.ComponentProps<'div'>,
    VariantProps<typeof tileVariants> {
  /** Figma `Truncate Title=Yes` — lets MetricTileLabel truncate to one line. */
  truncate?: boolean;
}

export function MetricTile({
  className,
  orientation = 'stacked',
  truncate = false,
  ...props
}: MetricTileProps) {
  return (
    <div
      data-slot="metric-tile"
      data-orientation={orientation}
      data-truncate={truncate ? '' : undefined}
      className={cn(tileVariants({ orientation }), className)}
      {...props}
    />
  );
}

/* ---------------------------- Header ---------------------------------- */

/**
 * Header block: List Header (Label row + Value) plus an optional Change row.
 * Figma gap-0.5 (2px) between the List Header and the Change; List Header
 * itself is gap-1 (4px) between the Label row and the Value.
 * In `inline` orientation the header is flex-1 so the visualization gets the
 * remaining width.
 */
export function MetricTileHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="metric-tile-header"
      className={cn(
        // Figma: List Header (label→value) gap-1 (4px); Header→Change gap-0.5 (2px).
        // Uniform gap-1 gives the 4px; the change row pulls up 2px to reach 2px.
        'flex min-w-0 flex-col gap-1 group-data-[orientation=inline]/tile:flex-1',
        '[&>[data-slot=metric-tile-change]]:-mt-0.5',
        className,
      )}
      {...props}
    />
  );
}

/* ----------------------------- Label ---------------------------------- */

/**
 * Label row: the metric name (L3 12/12 medium, basic-fg-secondary) with an
 * optional trailing info/left-icon slot. Figma Label row = `gap-0.5` (2px),
 * items-center (List Header instance Label `I51483:22391;48910:87224` →
 * `gap-[var(--spacing-05,2px)]`, same as ListHeader's own label row). The name
 * text has py-0.5 (2px) inside the row.
 */
export function MetricTileLabel({ className, children, ...props }: React.ComponentProps<'div'>) {
  // The Figma Label row is `Label Text` (a string) + a `Left-icon` slot, laid
  // out with a 4px gap. So the metric NAME is the plain-text/number children,
  // and the info affordance is whatever element trails it — a bare
  // <MetricTileInfo/> OR, per the Icons foundation, a <Tooltip>-wrapped one
  // (<Tooltip><TooltipTrigger asChild><MetricTileInfo/></TooltipTrigger>…</Tooltip>).
  // Split on "text vs element", not on `type === MetricTileInfo` — the latter
  // misses the Tooltip wrapper and nests the icon INSIDE the text span, which
  // kills the 4px gap and lets truncation clip the icon.
  const kids = React.Children.toArray(children);
  const textKids = kids.filter((c) => !React.isValidElement(c));
  const iconKids = kids.filter((c) => React.isValidElement(c));

  return (
    <div
      data-slot="metric-tile-label"
      className={cn('flex items-center gap-0.5', className)}
      {...props}
    >
      <span
        data-slot="metric-tile-label-text"
        // Shares ListHeader's emphasized (L3 12/12 medium) label recipe, recolored to
        // fg-secondary — matching the Figma List Header instance override (51483:22391).
        className={cn(
          'inline-flex min-w-0 items-center font-sans',
          listHeaderLabelClass(true),
          'text-[color:var(--c3-style-basic-fg-secondary)]',
          'group-data-[truncate]/tile:flex-1 group-data-[truncate]/tile:truncate',
        )}
      >
        {textKids}
      </span>
      {iconKids}
    </div>
  );
}

/**
 * Optional info trigger next to the label. Figma models it as a 12px
 * instance-swap "Left-icon" slot; rendered here as a button for
 * popover/tooltip wiring. Default glyph is lucide `Info` at 12px (the slot's
 * drawn main component). Pass `aria-label`: the button has no text.
 */
export function MetricTileInfo({
  className,
  type = 'button',
  children,
  ...props
}: React.ComponentProps<'button'>) {
  return (
    <button
      type={type}
      data-slot="metric-tile-info"
      className={cn(
        'inline-flex size-3 shrink-0 items-center justify-center text-[color:var(--c3-style-basic-fg-secondary)] transition-colors',
        'hover:text-[color:var(--c3-style-basic-fg-primary)]',
        'focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-accent)] rounded-full',
        className,
      )}
      {...props}
    >
      {/* Figma Left-icon = `Lucide Icons/info` (I51483:22391;48910:87226), 12px,
          vector 11x11 = lucide's 2px stroke at 12/24 scale. */}
      {children ?? <Info className="size-3" aria-hidden focusable="false" />}
    </button>
  );
}

/* ----------------------------- Value ---------------------------------- */

/**
 * The primary metric value. Figma `C3 Regular/Heading/H4` 18/28 medium,
 * basic-fg-primary #0a0a0a. The text style sets no OpenType features, so no
 * `tabular-nums` (it widens Inter's digits away from the drawn H4).
 */
export function MetricTileValue({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="metric-tile-value"
      // Shares ListHeader's value recipe (primary color), with the text style swapped
      // to H4 18/28 — matching the Figma List Header instance's List/TextTypography=H4.
      className={cn(
        'w-full font-sans',
        listHeaderValueClass(true),
        'text-c3-regular-heading-h4',
        className,
      )}
      {...props}
    />
  );
}

/* ----------------------------- Change --------------------------------- */

type ChangeTone = 'positive' | 'negative' | 'neutral';
type ChangeDirection = 'up' | 'down' | 'neutral';

/**
 * Figma `_Change` set (43649:10946) binds the text/icon color per its `Color`
 * axis: Success → basic/fg/success, Danger → basic/fg/danger, Neutral →
 * basic/fg/neutral (e.g. variant 43649:10952).
 */
const CHANGE_TONE_COLOR: Record<ChangeTone, string> = {
  positive: 'var(--c3-style-basic-fg-success)',
  negative: 'var(--c3-style-basic-fg-danger)',
  neutral: 'var(--c3-style-basic-fg-neutral)',
};

export interface MetricTileChangeProps extends React.ComponentProps<'div'> {
  /**
   * Semantic color of the change. Default `positive` (the tone Figma draws).
   * MUST match the sibling `MetricTileSparkline color` on the same tile — they
   * are the same signal (positive↔success, negative↔danger, neutral↔neutral),
   * so a red change needs a red sparkline. See metric-tile.md → Constraints.
   */
  tone?: ChangeTone;
  /** Arrow glyph, independent of tone. Defaults to derive from tone. */
  direction?: ChangeDirection;
  /** Override the leading icon entirely. */
  icon?: React.ReactNode;
}

/**
 * Change/delta row: a 12px icon + L3 12/12 medium text, gap-1 (4px), py-0.5
 * (2px). Figma `_Change` `Trend` axis → icon: Up = lucide arrow-up, Down =
 * arrow-down, None = minus (43649:10952). `Color` and `Trend` are separate
 * axes in Figma, so tone and direction are decoupled here.
 */
export function MetricTileChange({
  className,
  tone = 'positive',
  direction,
  icon,
  style,
  children,
  ...props
}: MetricTileChangeProps) {
  const resolvedDir: ChangeDirection =
    direction ?? (tone === 'positive' ? 'up' : tone === 'negative' ? 'down' : 'neutral');
  const Icon = resolvedDir === 'up' ? ArrowUp : resolvedDir === 'down' ? ArrowDown : Minus;
  return (
    <div
      data-slot="metric-tile-change"
      data-tone={tone}
      data-direction={resolvedDir}
      style={{ color: CHANGE_TONE_COLOR[tone], ...style }}
      className={cn('flex items-center gap-1 py-0.5 font-sans text-c3-regular-label-l3', className)}
      {...props}
    >
      <span aria-hidden className="inline-flex shrink-0">
        {icon ?? <Icon className="size-3" strokeWidth={2} />}
      </span>
      {children}
    </div>
  );
}

/* ------------------------- Visualization slot ------------------------- */

/**
 * The optional visualization slot (Figma `Sparkline`). Height-reserving: 88px
 * tall in `stacked` orientation. In `inline` orientation it is flex-1 with an
 * 8px (pt-2) top padding and stretches to the header's height. Pass any
 * rendered chart plus an optional <MetricTileAxis/>.
 */
export interface MetricTileVisualizationProps extends React.ComponentProps<'div'> {
  /** Reserved height in px for the stacked orientation. Figma default 88. */
  height?: number;
}

export function MetricTileVisualization({
  className,
  height = 88,
  style,
  ...props
}: MetricTileVisualizationProps) {
  return (
    <div
      data-slot="metric-tile-visualization"
      style={{ '--metric-tile-viz-h': `${height}px`, ...style } as React.CSSProperties}
      className={cn(
        'flex w-full flex-col items-start gap-1',
        // stacked: fixed height; inline: flex-1, self-stretch, 8px top pad
        'h-[var(--metric-tile-viz-h)] group-data-[orientation=inline]/tile:h-auto group-data-[orientation=inline]/tile:min-w-0 group-data-[orientation=inline]/tile:flex-1 group-data-[orientation=inline]/tile:self-stretch group-data-[orientation=inline]/tile:pt-2',
        className,
      )}
      {...props}
    />
  );
}

/* ---------------------------- Sparkline ------------------------------- */

type SparklineColor = 'success' | 'danger' | 'neutral';

/**
 * Figma `_Sparkline Trends` (component set 43662:11067) `Color` axis → tokens.
 * Read from every variant: the line is a 2px stroke bound to `basic/fg/<color>`;
 * the area is the "Sparkline <Color> Gradient" fill style — a top→bottom linear
 * gradient from `opacity/<color>/30` to `opacity/<color>/0`.
 */
const SPARKLINE_COLOR: Record<SparklineColor, { stroke: string; from: string; to: string }> = {
  success: {
    stroke: 'var(--c3-style-basic-fg-success)',
    from: 'var(--c3-style-opacity-success-30)',
    to: 'var(--c3-style-opacity-success-0)',
  },
  danger: {
    stroke: 'var(--c3-style-basic-fg-danger)',
    from: 'var(--c3-style-opacity-danger-30)',
    to: 'var(--c3-style-opacity-danger-0)',
  },
  neutral: {
    stroke: 'var(--c3-style-basic-fg-neutral)',
    from: 'var(--c3-style-opacity-neutral-30)',
    to: 'var(--c3-style-opacity-neutral-0)',
  },
};

/** Figma `_Sparkline Trends` main-component frame (210×60). Instances scale it. */
const SPARK_W = 210;
const SPARK_H = 60;

export interface MetricTileSparklineProps extends Omit<React.ComponentProps<'svg'>, 'color'> {
  /**
   * The series, plotted left→right at even spacing. Fewer than 2 points renders
   * Figma's `Trend=None` empty state (a flat line at mid-height, no fill).
   */
  data?: readonly number[];
  /**
   * Figma `Color` axis. Default `success` (the Figma default). MUST match the
   * sibling `MetricTileChange tone` on the same tile — they are the same signal
   * (success↔positive, danger↔negative, neutral↔neutral), so a red change needs
   * a red sparkline. See metric-tile.md → Constraints.
   */
  color?: SparklineColor;
  /** Value at the bottom edge. Default `min(0, …data)` — the area sits on a zero baseline. */
  min?: number;
  /** Value at the top edge. Default the data max. */
  max?: number;
}

/**
 * The sparkline drawn in MetricTile's visualization slot — Figma
 * `_Sparkline Trends` (43662:11067), used only inside Metric Tile Base.
 * Straight segments (the Figma paths are M/L only — no smoothing), 2px stroke,
 * miter join, butt cap, gradient area below the line. It fills the remaining
 * height of `MetricTileVisualization` above `MetricTileAxis` (Figma `flex-[1_0_0]`).
 *
 * Figma `Trend` (Up/Down/Stable/Erratic/None) and `Variant` (1–7) only select
 * the drawn shape — in code the shape comes from `data`.
 */
export function MetricTileSparkline({
  data = [],
  color = 'success',
  min,
  max,
  className,
  style,
  ...props
}: MetricTileSparklineProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradientId = `metric-tile-sparkline-${uid}`;
  const c = SPARKLINE_COLOR[color];

  const lineProps = {
    fill: 'none',
    stroke: c.stroke,
    strokeWidth: 2,
    strokeLinejoin: 'miter' as const,
    strokeLinecap: 'butt' as const,
    // Keep the 2px Figma stroke when the 210×60 drawing is stretched to the slot.
    vectorEffect: 'non-scaling-stroke' as const,
  };

  let content: React.ReactNode;
  if (data.length < 2) {
    // Figma Trend=None (43662:11218): a 2px LINE at y=30, no fill.
    content = <line x1={0} y1={SPARK_H / 2} x2={SPARK_W} y2={SPARK_H / 2} {...lineProps} />;
  } else {
    const lo = min ?? Math.min(0, ...data);
    const hi = max ?? Math.max(...data);
    const span = hi - lo || 1;
    const points = data.map((v, i) => {
      const x = (i / (data.length - 1)) * SPARK_W;
      const y = SPARK_H - ((v - lo) / span) * SPARK_H;
      return `${x.toFixed(2)} ${y.toFixed(2)}`;
    });
    const line = `M${points.join(' L')}`;
    content = (
      <>
        <defs>
          {/* Figma gradient runs top→bottom across the area's bounding box. */}
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: c.from }} />
            <stop offset="1" style={{ stopColor: c.to }} />
          </linearGradient>
        </defs>
        <path d={`${line} L${SPARK_W} ${SPARK_H} L0 ${SPARK_H} Z`} fill={`url(#${gradientId})`} />
        <path d={line} {...lineProps} />
      </>
    );
  }

  return (
    <svg
      data-slot="metric-tile-sparkline"
      data-color={color}
      viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
      preserveAspectRatio="none"
      aria-hidden
      focusable="false"
      className={cn('block min-h-px w-full flex-[1_0_0] overflow-hidden', className)}
      style={style}
      {...props}
    >
      {content}
    </svg>
  );
}

/**
 * X-axis label row for the sparkline (P3 12/16 regular, basic-fg-secondary),
 * start label on the left, end label on the right.
 */
export interface MetricTileAxisProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  start?: React.ReactNode;
  end?: React.ReactNode;
}

export function MetricTileAxis({ className, start, end, ...props }: MetricTileAxisProps) {
  return (
    <div
      data-slot="metric-tile-axis"
      className={cn('flex w-full items-start justify-between', className)}
      {...props}
    >
      <span className="font-sans text-c3-regular-body-p3 text-[color:var(--c3-style-basic-fg-secondary)]">
        {start}
      </span>
      <span className="font-sans text-c3-regular-body-p3 text-[color:var(--c3-style-basic-fg-secondary)]">
        {end}
      </span>
    </div>
  );
}
