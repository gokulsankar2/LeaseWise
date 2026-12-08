import * as React from "react"

import type { ListSpacing } from "@/components/ui/list-item"
import type { ListHeaderOrientation } from "@/components/ui/list-header"

/**
 * Shared between ListItemGroup (provider) and ListItem (consumer). Lives in its
 * own module so the two components don't import each other circularly. A group
 * presets the row configuration (emphasis, orientation, border, spacing) for its
 * rows via context; an explicit prop on a ListItem still overrides these.
 */
export type ListItemGroupContextValue = {
  labelEmphasis?: boolean
  valueEmphasis?: boolean
  orientation?: ListHeaderOrientation
  hasBorder?: boolean
  topAlign?: boolean
  vSpacing?: ListSpacing
  hSpacing?: ListSpacing
}

export const ListItemGroupContext =
  React.createContext<ListItemGroupContextValue | null>(null)
