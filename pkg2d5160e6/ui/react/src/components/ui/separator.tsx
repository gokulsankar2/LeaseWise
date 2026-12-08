import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * c3 Separator — Figma node 44561-10909 (component name "Separator").
 *
 * A 1px horizontal line for separating sections / list items / panel zones.
 * Figma's only axis is `Padding` (None | 2px | 4px), which is vertical padding
 * wrapping the line — use it to add breathing room around the rule without
 * extra layout markup. The rule itself is always 1px, full-width, horizontal.
 *
 * Figma Separator has NO vertical orientation and NO decorative/role toggle —
 * neither exists in the source node, so neither is a prop here (see registry
 * parity notes). For a one-off vertical rule, override via `className`
 * (e.g. `className="h-6 w-px"`); it remains a layout-level exception, not a
 * component capability.
 */

type SeparatorPadding = "none" | "2px" | "4px"

type SeparatorProps = React.HTMLAttributes<HTMLDivElement> & {
  /**
   * Vertical padding wrapping the 1px rule. Maps to Figma's `Padding` axis.
   * Default `"none"`. `"2px"` → py-[2px]; `"4px"` → py-[4px].
   */
  padding?: SeparatorPadding
}

function Separator({
  padding = "none",
  className,
  ...props
}: SeparatorProps) {
  return (
    <div
      {...props}
      role="separator"
      aria-orientation="horizontal"
      data-slot="separator"
      data-padding={padding}
      className={cn(
        "flex w-full flex-col items-stretch",
        padding === "2px" ? "py-[2px]" : padding === "4px" ? "py-[4px]" : "py-0",
        className,
      )}
    >
      <div className="h-px w-full shrink-0 bg-[var(--c3-style-basic-border-border)]" />
    </div>
  )
}

export { Separator }
export type { SeparatorProps, SeparatorPadding }
