import { cn } from "@/lib/utils"
import { Chart, type ChartProps } from "./chart"
import { pieChartOption } from "./chart-options"

/* =============================================================================
   PieChart — Figma "Pie Chart" (45830:5999) + color variants `_pieChartType`
   (44523:6269) + pointer labels `_pieChartLabel` (45829:5699). Composes
   <Chart> with `pieChartOption`.

   Figma → code:
     _pieChartType variant {categorical, single hue sequential, multi hue sequential}
                                                          → variant
     Top Left / Top Right / Bottom Left / Bottom Right Labels SLOTs
       → positional; eCharts places each slice's '00%' label in its quadrant
     slices (5 ELLIPSEs)                                  → data
   Chart Examples (46463:74755) stack the pie over an Ion ChartLegend, so
   `<Chart>` renders the legend unless `showLegend={false}`.
   The donut (`donutChartOption`) has no Figma node and stays a builder only.
   ============================================================================= */

type PieOptionArgs = Parameters<typeof pieChartOption>[0]

export interface PieChartProps extends PieOptionArgs {
  /** Canvas height (px). Default 320. Figma component 45830:5999 is 300. */
  height?: ChartProps["height"]
  /** Extra classes for the wrapper `<div>`. */
  className?: string
}

// engineering-ignore E6 -- the rest object is the eCharts option args (passed to the builder), not DOM props
export function PieChart({ height, className, ...optionArgs }: PieChartProps) {
  return (
    <div data-slot="pie-chart" className={cn("w-full", className)}>
      <Chart option={pieChartOption(optionArgs)} height={height} />
    </div>
  )
}
