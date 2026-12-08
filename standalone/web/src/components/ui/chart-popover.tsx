import * as React from "react"

import { cn } from "@/lib/utils"
import { Header } from "@/components/ui/header"
import { LegendMarker } from "@/components/ui/legend-label"
import { ListItem } from "@/components/ui/list-item"
import { ListItemGroup } from "@/components/ui/list-item-group"
import {
  PopoverSurface,
  PopoverSurfaceBody,
  PopoverSurfaceHeader,
} from "@/components/ui/popover"
import type { ChartPopoverItem } from "@/components/ui/chart-options"

/**
 * c3 Chart Popover — the hover popover on every `<Chart>` (Figma 52692:135510).
 *
 * `<Chart>` renders this automatically for the chart's eCharts tooltip (axis or
 * item trigger); you rarely compose it directly. It is a static surface — eCharts
 * owns hit-testing and positioning, this owns the look.
 *
 * Composition, read from the node:
 *   Popover (instance 52692:134717) — Size-Spacing 12-SM, Content Width
 *     Contained, Overflow No; bg basic/bg/overlay, 1px basic/border/border,
 *     radius border radius/rounded-field (6), Shadow/default/lg; width 202.
 *     → the shipped `.popover-content` chrome + `<PopoverSurface size="sm">`.
 *     Width: 202 is the MINIMUM — the popover grows to fit long series names /
 *     values instead of clipping them (approved deviation 2026-10-09).
 *   Header (52692:134731) — title C3 Regular/Heading/H6 14/20, Title min-h 28,
 *     py 4 → `<Header size="md">` (NOT the sm Header PopoverSurfaceHeader maps
 *     a sm surface to, so it is passed as children). Left actions / decoration /
 *     avatar / info / badges are hidden on the node. The `right actions` slot is
 *     an empty 28px placeholder → not rendered.
 *   List Item Group (52692:134736) → List Items: py 4, px 0, gap 8, no bottom
 *     border (Border hidden), centered; `_Legend Icon` circle (10px, chart color)
 *     in the 16px leading-icon slot; label P3 fg-secondary, value P3 fg-primary
 *     right-aligned → `<ListItemGroup type="compact">` + `<ListItem vSpacing={4}
 *     hasBorder={false} leftIcon={<LegendMarker/>}>`.
 */

type ChartPopoverProps = React.ComponentProps<"div"> & {
  /** Header title — the hovered axis label (axis trigger) or series name (item trigger). Omit to hide the header. */
  title?: React.ReactNode
  /** One row per series (axis trigger) or the hovered item (item trigger). */
  items: ChartPopoverItem[]
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function ChartPopover({ className, title, items, ...props }: ChartPopoverProps) {
  return (
    <div
      data-slot="chart-popover"
      // `.popover-content` = the shipped Popover surface chrome (popover.scss):
      // bg-overlay, border-border, radius-6, shadow-default-lg.
      className={cn("popover-content w-max min-w-[202px] text-left", className)}
      {...props}
    >
      <PopoverSurface size="sm" contentWidth="contained" overflow="no">
        {title != null && title !== "" ? (
          <PopoverSurfaceHeader>
            <Header size="md" alignment="header" title={title} />
          </PopoverSurfaceHeader>
        ) : null}
        <PopoverSurfaceBody>
          <ListItemGroup type="compact">
            {items.map((item) => (
              <ListItem
                key={item.id}
                vSpacing={4}
                hSpacing={0}
                hasBorder={false}
                leftIcon={<LegendMarker shape="circle" color={item.color} />}
                label={item.label}
                value={item.value}
              />
            ))}
          </ListItemGroup>
        </PopoverSurfaceBody>
      </PopoverSurface>
    </div>
  )
}

export { ChartPopover }
export type { ChartPopoverProps }
