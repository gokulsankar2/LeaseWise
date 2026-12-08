import * as React from "react"

import { SideNavPanelLayoutContext } from "./side-nav-panel-context"

type SideNavPanelAutoCollapseProps = {
  /**
   * Width (px) the nav and the page column share — measure the region-C box
   * plus the page column (`<main>`), so open side panels (G / H) already
   * count against it. `null` until measured (nothing collapses).
   */
  availableWidth: number | null
  /**
   * Narrowest page (px) an expanded nav may leave. Below it every
   * SideNavPanel inside shows its 48px rail. Default `720`.
   */
  minPageWidth?: number
  children: React.ReactNode
}

/**
 * SideNavPanelAutoCollapse — lets every SideNavPanel inside collapse to its
 * icon rail when the screen gets too narrow (design request 2026-10-17, no
 * Figma responsive spec). The rule is page-width based, not a viewport
 * breakpoint: the nav collapses when `availableWidth - navWidth` would drop
 * below `minPageWidth` (720px default ≈ IBM Carbon's 1056px `lg` breakpoint
 * minus the 256px nav, and it also covers an open assistant panel).
 *
 * The person's choice wins: expanding the rail while it is auto-collapsed
 * keeps it open until the space crosses the threshold again, and a nav they
 * collapsed never re-expands on its own. Auto-collapse does NOT call
 * `onExpandedChange` — `expanded` stays the person's preference.
 * AppShell provides this for region C; see `navAutoCollapse`.
 */
function SideNavPanelAutoCollapse({
  availableWidth,
  minPageWidth = 720,
  children,
}: SideNavPanelAutoCollapseProps) {
  return (
    <SideNavPanelLayoutContext.Provider value={{ availableWidth, minPageWidth }}>
      {children}
    </SideNavPanelLayoutContext.Provider>
  )
}

export { SideNavPanelAutoCollapse }
export type { SideNavPanelAutoCollapseProps }
