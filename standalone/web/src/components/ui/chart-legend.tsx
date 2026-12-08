import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * c3 Chart Legend — Figma component set 43930-9760 ("Chart Legend").
 *
 * A titled group of `LegendLabel`s (43930-9845). Read from each symbol:
 *   props   `group title` boolean (default on) · `Chart Items` SLOT ·
 *           type {linear} · layout {horizontal, vertical}
 *   all     column, gap spacing/2 = 8 (title → items), no fill / stroke / padding.
 *   title   C3 Regular/Label/L3 (500 12/12), basic/fg/secondary. Horizontal: hug;
 *           vertical: fills the legend width.
 *   horizontal (43930:9761)  Chart Items row, WRAP, itemSpacing spacing/3 = 12,
 *                            counterAxisSpacing spacing/2 = 8.
 *   vertical   (43930:9776)  Chart Items column, itemSpacing spacing/8 = 8 (was 4
 *                            before 2026-10-05).
 *
 * Placement (Chart Examples 47508:41759): every chart example stacks the chart and
 * a horizontal Chart Legend in a column, gap 16, left-aligned. `<Chart>` does that
 * for you — see `legend` on `ui/chart.tsx`.
 */

type ChartLegendLayout = "horizontal" | "vertical"

type ChartLegendProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Figma `group title` text. Omit to hide the title (Figma `group title=false`). */
  title?: React.ReactNode
  /** Figma `layout`. Default `"horizontal"` (Figma default). */
  layout?: ChartLegendLayout
}

function ChartLegend({
  title,
  layout = "horizontal",
  className,
  children,
  ...props
}: ChartLegendProps) {
  const titleId = React.useId()
  const hasTitle = title != null && title !== false && title !== ""

  return (
    <div
      role="group"
      aria-labelledby={hasTitle ? titleId : undefined}
      data-slot="chart-legend"
      data-layout={layout}
      className={cn(
        "flex w-fit max-w-full flex-col items-start gap-[var(--c3-style-spacing-8)]",
        className,
      )}
      {...props}
    >
      {hasTitle ? (
        <div
          id={titleId}
          data-slot="chart-legend-title"
          className={cn(
            "text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-secondary)]",
            layout === "vertical" && "self-stretch",
          )}
        >
          {title}
        </div>
      ) : null}
      <div
        data-slot="chart-legend-items"
        className={cn(
          "flex items-start",
          layout === "horizontal"
            ? "flex-wrap gap-x-[var(--c3-style-spacing-12)] gap-y-[var(--c3-style-spacing-8)]"
            : "flex-col gap-[var(--c3-style-spacing-8)]",
        )}
      >
        {children}
      </div>
    </div>
  )
}

export { ChartLegend }
export type { ChartLegendProps, ChartLegendLayout }
