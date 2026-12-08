import * as React from "react"
import { EyeOff, Info } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * c3 Legend Label — Figma component set 43930-9845 ("Legend Label").
 *
 * One series entry in a legend: a colored marker + a label. It is a toggle —
 * clicking it hides / shows the series (Figma `State=inactive`).
 *
 * Figma axes: State {Default, hover, inactive, inactive-hover, focus} +
 * boolean `info icon` (default off). Read from each symbol (re-read 2026-10-05):
 *   all     row, items-center, gap spacing/4, py spacing/0, px spacing/0,
 *           height HUG = 16 (label line-height; was fixed h-5 20 + py 2 before
 *           2026-10-05), no fill, label C3 Regular/Body/P3
 *           basic/fg/primary in EVERY state (no typography swap).
 *   Default (43930:9846)  marker _Legend Icon type=circle · radius border radius/0.
 *   hover   (43930:9850)  1px OUTSIDE bottom stroke basic/border/neutral (#525252);
 *                         radius 0 (its basic/bg/hover fill is present but HIDDEN → no fill).
 *   inactive (43930:9854) opacity 0.5 (opacity/opacity-50); marker swapped for
 *                         _Legend Icon type=Icon with lucide eye-off (fg-primary); radius 0.
 *   inactive-hover (43930:9858) opacity 1; eye-off marker; 1px OUTSIDE bottom stroke
 *                         basic/fg/neutral (same #525252 — border-neutral aliases
 *                         fg-neutral in both modes); radius 0.
 *   focus   (43930:9862)  2px OUTSIDE stroke `shadow ring/accent`, radius border radius/2.
 *   info icon             trailing lucide info 12px, basic/fg/primary.
 *
 * Marker = subcomponent `_Legend Icon` (43930-9869), 12×12 box, fill chart/chart-1:
 *   circle      10×10, fully rounded          rectangle   10×10, radius 2
 *   triangle    12×10 polygon, apex top, r1    line        10×2, radius 2
 *   dotted-line three 3×2 dashes, gap 1, radius 2
 *   Icon        any 12px glyph (instance-swap) → `icon` prop
 */

type LegendShape = "circle" | "triangle" | "rectangle" | "line" | "dotted-line"

const DASH = "h-0.5 w-[3px] rounded-[var(--c3-style-border-radius-2)] bg-current"

function LegendMarker({
  shape = "circle",
  icon,
  color,
  className,
  style,
  ...props
}: Omit<React.ComponentProps<"span">, "color"> & {
  shape?: LegendShape
  icon?: React.ReactNode
  color?: string
}) {
  return (
    <span
      data-slot="legend-label-marker"
      data-shape={icon ? "icon" : shape}
      aria-hidden
      {...props}
      style={color ? { ...style, color } : style}
      className={cn("flex size-3 shrink-0 items-center justify-center [&_svg]:size-3", className)}
    >
      {icon ??
        (shape === "circle" ? (
          <span className="size-2.5 rounded-full bg-current" />
        ) : shape === "rectangle" ? (
          <span className="size-2.5 rounded-[var(--c3-style-border-radius-2)] bg-current" />
        ) : shape === "line" ? (
          <span className="h-0.5 w-2.5 rounded-[var(--c3-style-border-radius-2)] bg-current" />
        ) : shape === "dotted-line" ? (
          <span className="flex gap-px">
            <span className={DASH} />
            <span className={DASH} />
            <span className={DASH} />
          </span>
        ) : (
          // triangle: Figma Polygon 1 — path M6 0 L12 10 L0 10 Z in a 12×10 box,
          // cornerRadius 1 (arcs below are the r=1 fillets of those 3 corners).
          <svg viewBox="0 0 12 10" className="!h-2.5 !w-3 fill-current">
            <path d="M6.857 1.429L11.091 8.486A1 1 0 0 1 10.234 10L1.766 10A1 1 0 0 1 0.909 8.486L5.143 1.429A1 1 0 0 1 6.857 1.429Z" />
          </svg>
        ))}
    </span>
  )
}

type LegendLabelProps = Omit<React.ComponentProps<"button">, "color"> & {
  /** Marker color — any CSS color; use a chart token. Default `var(--c3-style-chart-chart-1)` (Figma default). */
  color?: string
  /** `_Legend Icon` type. Default `"circle"` (Figma default). Ignored when `icon` is set. */
  shape?: LegendShape
  /** `_Legend Icon` type=Icon — a 12px glyph used as the marker instead of a shape. */
  icon?: React.ReactNode
  /** Figma `info icon` boolean — trailing 12px lucide `info`. Default false. */
  showInfo?: boolean
  /** Controlled Figma `State=inactive` (series hidden). */
  inactive?: boolean
  /** Uncontrolled initial inactive state. Default false. */
  defaultInactive?: boolean
  /** Fires with the next inactive value on click. */
  onInactiveChange?: (inactive: boolean) => void
}

// React 19: ref flows through React.ComponentProps<"button"> + spread — no forwardRef.
function LegendLabel({
  color = "var(--c3-style-chart-chart-1)",
  shape = "circle",
  icon,
  showInfo = false,
  inactive: inactiveProp,
  defaultInactive = false,
  onInactiveChange,
  onClick,
  className,
  children,
  ...props
}: LegendLabelProps) {
  const [inactiveState, setInactiveState] = React.useState(defaultInactive)
  const inactive = inactiveProp ?? inactiveState

  return (
    <button
      type="button"
      data-slot="legend-label"
      data-state={inactive ? "inactive" : "active"}
      // aria-pressed = "series shown"; the visible label names the series.
      aria-pressed={!inactive}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented) return
        if (inactiveProp === undefined) setInactiveState(!inactive)
        onInactiveChange?.(!inactive)
      }}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center gap-[var(--c3-style-spacing-4)] rounded-[var(--c3-style-border-radius-0)] px-[var(--c3-style-spacing-0)] py-[var(--c3-style-spacing-0)] text-left text-[var(--c3-style-basic-fg-primary)] outline-none",
        // inactive → 50% opacity; inactive-hover → back to 100%.
        "data-[state=inactive]:opacity-50 data-[state=inactive]:hover:opacity-100",
        // hover / inactive-hover: 1px OUTSIDE bottom stroke (box-shadow → no layout shift).
        // basic/border/neutral (hover) = basic/fg/neutral (inactive-hover): same token chain.
        "hover:shadow-[0_1px_0_0_var(--c3-style-basic-border-neutral)]",
        // focus: 2px OUTSIDE ring `shadow ring/accent`, radius border radius/2.
        "focus-visible:rounded-[var(--c3-style-border-radius-2)] focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-accent)]",
        "disabled:pointer-events-none",
        className,
      )}
      {...props}
    >
      {inactive ? (
        // inactive: _Legend Icon type=Icon with eye-off in fg-primary (inherited).
        <LegendMarker shape={shape} icon={<EyeOff />} />
      ) : (
        // Shapes take the series color; an `icon` marker stays fg-primary (Figma type=Icon).
        <LegendMarker shape={shape} icon={icon} color={icon ? undefined : color} />
      )}
      <span data-slot="legend-label-text" className="min-w-0 truncate text-c3-regular-body-p3">
        {children}
      </span>
      {showInfo ? <Info aria-hidden className="size-3 shrink-0" /> : null}
    </button>
  )
}

// `LegendMarker` = the `_Legend Icon` subcomponent (43930-9869) on its own —
// reused by ChartPopover's rows (52692:135510), which draw the same marker.
export { LegendLabel, LegendMarker }
export type { LegendLabelProps, LegendShape }
