import * as React from "react"

/**
 * Shared between SideNavPanel (provider) and content that adapts to living in
 * its content slot (e.g. Steps). Lives in its own module so consumers don't
 * import the full SideNavPanel (scss, tooltip, dropdown) just to read this.
 *
 * `inPanel` is true only under a <SideNavPanel>; the default (no provider) is
 * `inPanel: false`, so components rendered elsewhere are unaffected.
 */
export type SideNavPanelContextValue = {
  /** True when rendered inside a <SideNavPanel>. */
  inPanel: boolean
  collapsed: boolean
  selectedValue: string | undefined
  selectValue: (value: string) => void
}

export const SideNavPanelContext = React.createContext<SideNavPanelContextValue>({
  inPanel: false,
  collapsed: false,
  selectedValue: undefined,
  selectValue: () => {},
})

/**
 * Room the shell gives region C + the page column, provided by
 * <SideNavPanelAutoCollapse> (AppShell). A SideNavPanel under it shows its
 * icon rail whenever the expanded nav would leave the page narrower than
 * `minPageWidth`. Default (no provider): never auto-collapses.
 */
export type SideNavPanelLayoutValue = {
  /** Width (px) shared by the nav and the page column; `null` = not measured yet. */
  availableWidth: number | null
  /** Narrowest page (px) the expanded nav may leave. */
  minPageWidth: number
}

export const SideNavPanelLayoutContext = React.createContext<SideNavPanelLayoutValue | null>(null)
