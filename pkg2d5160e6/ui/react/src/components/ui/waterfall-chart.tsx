import { cn } from "@/lib/utils"
import { Chart, type ChartProps } from "./chart"
import { waterfallChartOption } from "./chart-options"

/* =============================================================================
   WaterfallChart — Figma "Waterfall Chart" (44523:5821) + chart types
   `_waterfallChartType` (44523:5890) + blocks `_waterfall Block` (45833:2127).
   Composes <Chart> with `waterfallChartOption`.

   Figma → code:
     _waterfallChartType version {standard, positive} → version
     _waterfallChartType labels (BOOLEAN)             → labels
     Data SLOT columns                                → data (steps)
     _waterfall Block First / Last / Increase / Decrease
       → derived: First = first step, Last = a `total` step,
         Increase / Decrease = the step's sign
   The option builder alone (`<Chart option={waterfallChartOption(…)} />`)
   is equivalent; this component is the typed convenience.
   ============================================================================= */

type WaterfallOptionArgs = Parameters<typeof waterfallChartOption>[0]

export interface WaterfallChartProps extends WaterfallOptionArgs {
  /** Canvas height (px). Default 320. Figma frame 44523:5821 is 486. */
  height?: ChartProps["height"]
  className?: string
}

export function WaterfallChart({ height, className, ...optionArgs }: WaterfallChartProps) {
  return (
    <div data-slot="waterfall-chart" className={cn("w-full", className)}>
      {/* Figma draws no legend for the waterfall. */}
      <Chart option={waterfallChartOption(optionArgs)} height={height} legend={false} />
    </div>
  )
}
