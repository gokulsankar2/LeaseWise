import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * c3 Circular Progress Indicator — a 16px pie-style progress glyph
 * (Figma set "Circular Progress Indicator" 52762-57982, page "Progress Bar").
 *
 * Figma (read 2026-10-10): one axis `Percentage` {0%, 25%, 50%, 75%, 100%}
 * (52762:56778 / 52762:57983 / 52762:58012 / 52762:58018 / 52762:58014). Every
 * variant is the same geometry:
 *   frame  16×16, radius 9999 (rounded-full), 1px INSIDE stroke basic/fg/secondary,
 *          padding 1, no fill.
 *   Circle ELLIPSE 12×12 at (2,2) — fill basic/fg/accent, arc starting at
 *          3π/2 (12 o'clock) sweeping clockwise by Percentage (0 → empty, 100 → full).
 *
 * Like `Progress`, the discrete Figma symbols are sampled points of a continuous
 * meter: `value` is 0–100 (clamped) and the pie sweeps value% — a superset that
 * reproduces all five Figma variants exactly.
 *
 * Drawn as an inline SVG (the arc is a runtime value, not a token); colors are
 * role-layer tokens via Tailwind arbitrary values. The sweep animates (500ms
 * ease-out, grows from 0 on mount; off under prefers-reduced-motion) — code-only
 * motion, matching Progress (Figma defines no motion for this node).
 */

type CircularProgressIndicatorProps = Omit<React.ComponentProps<"svg">, "children"> & {
  /** Figma `Percentage`. 0–100, clamped. Default 0. */
  value?: number
}

// React 19: ref flows through React.ComponentProps<"svg"> + spread — no forwardRef.
function CircularProgressIndicator({
  className,
  value = 0,
  ...props
}: CircularProgressIndicatorProps) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <svg
      data-slot="circular-progress-indicator"
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      viewBox="0 0 16 16"
      fill="none"
      className={cn("size-4 shrink-0", className)}
      {...props}
    >
      {/* Ring — the frame's 1px INSIDE stroke (outer edge at r=8 → stroke centered at r=7.5). */}
      <circle
        data-slot="circular-progress-indicator-track"
        cx="8"
        cy="8"
        r="7.5"
        strokeWidth="1"
        className="stroke-[var(--c3-style-basic-fg-secondary)]"
      />
      {/* Pie — the 12px ELLIPSE (r=6). Drawn as a circle of r=3 with a 6px stroke
          (covers radius 0→6), rotated to start at 12 o'clock and dashed to pct%
          (pathLength=100). A dash is CSS-transitionable where a path `d` isn't:
          the sweep grows in from 0 on mount (`starting:` = @starting-style) and
          eases to each new value, like Progress's fill. Reduced motion → none. */}
      <circle
        data-slot="circular-progress-indicator-fill"
        cx="8"
        cy="8"
        r="3"
        strokeWidth="6"
        pathLength={100}
        transform="rotate(-90 8 8)"
        className="stroke-[var(--c3-style-basic-fg-accent)] [stroke-dasharray:var(--cpi-value)_100] transition-[stroke-dasharray] duration-500 ease-out starting:[stroke-dasharray:0_100] motion-reduce:transition-none"
        style={{ "--cpi-value": pct } as React.CSSProperties}
      />
    </svg>
  )
}

export { CircularProgressIndicator }
export type { CircularProgressIndicatorProps }
