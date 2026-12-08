import * as React from "react"

import { cn } from "@/lib/utils"
import {
  ListItemGroupContext,
  type ListItemGroupContextValue,
} from "@/components/ui/list-item-group-context"

/**
 * c3 List Item Group — stacks <ListItem>s with a preset configuration
 * (Figma set 44562-27605).
 *
 * `type` presets the contained rows via context (same pattern as Tabs/TabsContext):
 *   compact      — horizontal (label left, value right-aligned) rows, value-emphasis
 *   normal       — stacked rows, value-emphasis
 *   with-avatar  — stacked rows, label-emphasis + muted value (pass an <Avatar/> per row)
 *   combo        — full List Item rows (badges/actions/selection); centered, taller
 * All Vertical presets give the rows a bottom border. Any prop set directly on a
 * child ListItem overrides the group default.
 *
 * `orientation` (Figma `Orientation`):
 *   vertical   — a stacked list (default)
 *   horizontal — a wrapping grid of cells (no borders; Figma lays out List Header cells)
 */

type ListItemGroupType = "compact" | "normal" | "with-avatar" | "combo"
type ListItemGroupOrientation = "vertical" | "horizontal"

type ListItemGroupProps = React.ComponentProps<"div"> & {
  type?: ListItemGroupType
  orientation?: ListItemGroupOrientation
  children: React.ReactNode
}

// Row presets per Figma Type. Emphasis maps to ListHeader's two axes.
const TYPE_DEFAULTS: Record<ListItemGroupType, ListItemGroupContextValue> = {
  // Compact: single-row key/value — label left, value right-aligned.
  compact: {
    orientation: "right",
    valueEmphasis: true,
    hasBorder: true,
    vSpacing: 12,
  },
  // Normal: stacked, value is the prominent line.
  normal: {
    orientation: "stacked",
    valueEmphasis: true,
    hasBorder: true,
    vSpacing: 12,
  },
  // With Avatar: stacked, label is prominent (L3 primary), value muted.
  // Rows are centered (Top Align=off): avatar y=14 in a 60px row (48926:102429).
  "with-avatar": {
    orientation: "stacked",
    labelEmphasis: true,
    valueEmphasis: false,
    hasBorder: true,
    vSpacing: 12,
  },
  // Combo: full rows with badges/actions/selection; centered (Top Align=off:
  // badges y=18, actions y=16 in a 60px row, 48926:102633) + taller.
  combo: {
    orientation: "stacked",
    labelEmphasis: true,
    valueEmphasis: false,
    hasBorder: true,
    vSpacing: 12,
  },
}

// Horizontal orientation drops per-row borders and lays cells out in a wrapping grid.
const HORIZONTAL_OVERRIDE: Partial<ListItemGroupContextValue> = {
  hasBorder: false,
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function ListItemGroup({
  className,
  type = "compact",
  orientation = "vertical",
  children,
  ...props
}: ListItemGroupProps) {
  const horizontal = orientation === "horizontal"
  const contextValue: ListItemGroupContextValue = {
    ...TYPE_DEFAULTS[type],
    ...(horizontal ? HORIZONTAL_OVERRIDE : null),
  }

  return (
    <ListItemGroupContext.Provider value={contextValue}>
      <div
        data-slot="list-item-group"
        data-type={type}
        data-orientation={orientation}
        className={cn(
          horizontal
            ? "flex w-full flex-wrap items-start gap-4"
            : "flex w-full flex-col overflow-hidden",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </ListItemGroupContext.Provider>
  )
}

export { ListItemGroup }
export type { ListItemGroupProps, ListItemGroupType, ListItemGroupOrientation }
