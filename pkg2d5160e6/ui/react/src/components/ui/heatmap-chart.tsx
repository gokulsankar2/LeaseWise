import { cn } from "@/lib/utils"
import { Chart, type ChartProps } from "./chart"
import { heatmapChartOption } from "./chart-options"

/* =============================================================================
   HeatmapChart — Figma "Heat Map Chart" set (43930:14318) + tile set
   `_heatmapType` (43930:14329). Composes <Chart> with `heatmapChartOption`.

   Figma → code:
     x-axis zoom {false, true}                            → xZoom
     y-axis zoom {false, true}                            → yZoom
     _heatmapType variation {gradient 1, Mixed, Cyan, Grayscale}
                                                          → variation
     Heatmap Rows SLOT (rows of tile nodes)               → data[row][column]
   All four zoom combinations are drawn (43930:14325 / 44165:7107 /
   43930:14321 / 43930:14323). The option builder alone
   (`<Chart option={heatmapChartOption(…)} />`) is equivalent; this component
   is the typed convenience.
   ============================================================================= */

type HeatmapOptionArgs = Parameters<typeof heatmapChartOption>[0]

export interface HeatmapChartProps extends HeatmapOptionArgs {
  /** Canvas height (px). Default 320. Figma frames in 43930:14318 are 486. */
  height?: ChartProps["height"]
  /** Extra classes for the wrapper `<div>`. */
  className?: string
}

// engineering-ignore E6 -- the rest object is the eCharts option args (passed to the builder), not DOM props
export function HeatmapChart({ height, className, ...optionArgs }: HeatmapChartProps) {
  return (
    <div data-slot="heatmap-chart" className={cn("w-full", className)}>
      {/* Figma draws no legend or visual-map bar for the heat map. */}
      <Chart option={heatmapChartOption(optionArgs)} height={height} legend={false} />
    </div>
  )
}
