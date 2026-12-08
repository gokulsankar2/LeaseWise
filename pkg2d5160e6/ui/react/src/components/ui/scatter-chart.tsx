import type { ReactNode } from "react"

import { cn } from "@/lib/utils"
import { Chart, type ChartProps } from "./chart"
import { scatterChartOption, scatterSizeExtent } from "./chart-options"
import { ScatterSizeSelector } from "./scatter-size-selector"
import { useControllableState } from "@/lib/use-controllable-state"

/* =============================================================================
   ScatterChart — Figma "Scatter Plot Chart" (set 43930:14715) + plot types
   `_scatterPlotType` (43930:14837). Composes <Chart> with `scatterChartOption`
   and, when `sizeSelector` is on, the `_sizeSelector` range filter
   (ScatterSizeSelector, 43930:15172) centered above the chart, 12px gap
   (the set's VERTICAL itemSpacing spacing/space04 = 12).

   Figma → code:
     x-axis zoom {false,true}  → xZoom
     y-axis zoom {false,true}  → yZoom (drawn only with x zoom)
     size selector (BOOLEAN)   → sizeSelector
     version (plot type)       → data + options: normal = categorized
       bubbles; filtered = `filter` / the size selector (out-of-filter points
       chart/neutral); no size selector / no category = one series with a
       `color`; single size with trend line = no sizes + `trendLine`;
       single size range = no sizes + `ranges`.
   The option builder alone (`<Chart option={scatterChartOption(…)} />`) covers
   every plot type; use ScatterChart when the size selector is needed.
   ============================================================================= */

type ScatterOptionArgs = Parameters<typeof scatterChartOption>[0]
type Range = [number, number]

export interface ScatterChartProps extends Omit<ScatterOptionArgs, "sizeFilter"> {
  /** Canvas height (px). Default 320. The legend / size selector add to it. */
  height?: ChartProps["height"]
  className?: string
  legend?: ChartProps["legend"]
  /** Figma `size selector` — the bubble-size range filter above the chart. Default false. */
  sizeSelector?: boolean
  /** Size selector title (Figma `text`). Default "Size selector title". */
  sizeSelectorTitle?: ReactNode
  /** Size selector `Show Labels`. Default false. */
  showSizeLabels?: boolean
  /** Controlled size filter `[low, high]` (size units). */
  sizeFilter?: Range
  /** Uncontrolled initial size filter. Default: the full size extent. */
  defaultSizeFilter?: Range
  onSizeFilterChange?: (range: Range) => void
}

export function ScatterChart({
  height,
  className,
  legend,
  sizeSelector = false,
  sizeSelectorTitle,
  showSizeLabels,
  sizeFilter: sizeFilterProp,
  defaultSizeFilter,
  onSizeFilterChange,
  ...optionArgs
}: ScatterChartProps) {
  const extent = scatterSizeExtent(optionArgs.series)
  const [sizeFilter, setSizeFilter] = useControllableState<Range | undefined>(
    sizeFilterProp,
    defaultSizeFilter ?? extent ?? undefined,
    onSizeFilterChange as ((next: Range | undefined) => void) | undefined,
  )
  const showSelector = sizeSelector && !!extent

  const option = scatterChartOption({ ...optionArgs, sizeFilter: showSelector ? sizeFilter : undefined })
  // Structural changes remount a fresh chart; data / filter changes merge into it.
  const structure = [
    optionArgs.series.length,
    optionArgs.xZoom,
    optionArgs.yZoom,
    optionArgs.trendLine,
    optionArgs.ranges?.length ?? 0,
    !!optionArgs.xAxisName,
    !!optionArgs.yAxisName,
  ].join("|")

  return (
    <div data-slot="scatter-chart" className={cn("flex w-full flex-col gap-[var(--c3-style-spacing-12)]", className)}>
      {showSelector && extent && (
        <div className="flex w-full justify-center">
          <ScatterSizeSelector
            title={sizeSelectorTitle}
            min={extent[0]}
            max={extent[1]}
            value={sizeFilter ?? extent}
            onValueChange={setSizeFilter}
            showLabels={showSizeLabels}
          />
        </div>
      )}
      {/* Merge (not replace) so a size-filter drag keeps the data-zoom window + legend toggles. */}
      <Chart key={structure} option={option} height={height} legend={legend} notMerge={false} />
    </div>
  )
}
