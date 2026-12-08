import { cn } from "@/lib/utils"
import { Chart, type ChartProps } from "./chart"
import { sankeyChartOption } from "./chart-options"

/* =============================================================================
   SankeyChart — Figma "Sankey Chart" set (44523:4513) + node label
   `_sankeyChartLabel` (44523:4802). Composes <Chart> with `sankeyChartOption`.

   Figma → code:
     version {version5, single-source tiered, single-source process, before after}
       → data topologies (nodes + links), not a prop — one story each
     node bar color (chart/* tokens)                      → nodes[].color
     _sankeyChartLabel title / value                      → nodes[].label / valueLabel
   The option builder alone (`<Chart option={sankeyChartOption(…)} />`) is
   equivalent; this component is the typed convenience.
   ============================================================================= */

type SankeyOptionArgs = Parameters<typeof sankeyChartOption>[0]

export interface SankeyChartProps extends SankeyOptionArgs {
  /** Canvas height (px). Default 320. Figma version frames in 44523:4513 are 600. */
  height?: ChartProps["height"]
  /** Extra classes for the wrapper `<div>`. */
  className?: string
}

// engineering-ignore E6 -- the rest object is the eCharts option args (passed to the builder), not DOM props
export function SankeyChart({ height, className, ...optionArgs }: SankeyChartProps) {
  return (
    <div data-slot="sankey-chart" className={cn("w-full", className)}>
      {/* The Sankey set draws no legend. */}
      <Chart option={sankeyChartOption(optionArgs)} height={height} legend={false} />
    </div>
  )
}
