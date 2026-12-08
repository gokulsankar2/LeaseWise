import { cn } from "@/lib/utils"
import { Chart, type ChartProps } from "./chart"
import { areaChartOption } from "./chart-options"

/* =============================================================================
   AreaChart — Figma "Area Chart" (43930:15529) + chart types `_areaChartType`
   (43930:15873). Composes <Chart> with `areaChartOption`.

   Figma → code:
     two y-axes / x data zoom / y data zoom → twoYAxes / xZoom / yZoom
     show events (BOOLEAN)                  → events
     _areaChartType style 1–3 / 4 / 5       → type "stacked" / "percent" / "diverging"
     _areaChartType smooth                  → smooth ("stacked" only)
     the chart/danger line (styles 1–3)     → line
   The option builder alone (`<Chart option={areaChartOption(…)} />`) is
   equivalent; this component is the typed convenience.
   ============================================================================= */

type AreaOptionArgs = Parameters<typeof areaChartOption>[0]

export interface AreaChartProps extends AreaOptionArgs {
  /** Canvas height (px). Default 320. Figma frame 43930:15530 is 486. */
  height?: ChartProps["height"]
  /** Ion ChartLegend below the chart. Default: shown when there are 2+ series. */
  legend?: ChartProps["legend"]
  className?: string
}

export function AreaChart({ height, legend, className, ...optionArgs }: AreaChartProps) {
  return (
    <div data-slot="area-chart" data-type={optionArgs.type ?? "stacked"} className={cn("w-full", className)}>
      <Chart option={areaChartOption(optionArgs)} height={height} legend={legend} />
    </div>
  )
}
