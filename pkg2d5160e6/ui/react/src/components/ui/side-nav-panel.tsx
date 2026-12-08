import * as React from "react"
import { ArrowLeft, PanelLeftClose, PanelLeftOpen } from "lucide-react"

import { cn } from "@/lib/utils"
import { useResizeHandle } from "@/lib/use-resize-handle"
import { useControllableState } from "@/lib/use-controllable-state"
import { Header } from "./header"
import { Button } from "./button"
import { TextInputSizeProvider } from "./text-input"
import {
  SideNavPanelContext,
  type SideNavPanelContextValue,
  SideNavPanelLayoutContext,
} from "./side-nav-panel-context"
import {
  SideNavPanelGroup,
  SideNavPanelItem,
  SideNavPanelSection,
  type SideNavPanelGroupProps,
  type SideNavPanelItemProps,
  type SideNavPanelSectionProps,
} from "./side-nav-panel-items"
import {
  SideNavPanelTransition,
  type SideNavPanelTransitionProps,
  type SideNavPanelTransitionDirection,
} from "./side-nav-panel-transition"
import {
  SideNavPanelAutoCollapse,
  type SideNavPanelAutoCollapseProps,
} from "./side-nav-panel-auto-collapse"
import "./side-nav-panel.scss"

/**
 * c3 SideNavPanel — verified against Figma node 46461-59762
 * ("Left Side Navigation Panel"): container set 46148-10768 (Side Navigation
 * Base), item set 46148-10606 (Side Navigation Item), section 48645-94998
 * (Nav Accordion).
 *
 * The next-generation left navigation that MERGES the two legacy components
 * (SideNavBar icon rail + SideNavPanel tree) into a single collapsible surface:
 *
 *   expanded  → 256px labeled tree   (header + optional search + sections /
 *               collapsible folder groups / leaf items + optional footer)
 *   collapsed → 48px icon-only rail  (expand toggle + a centered column of
 *               icons — the INVERSE of the legacy SideNavBar, which stays wide
 *               to fit text). Leaf icons show a Tooltip with their label;
 *               folder icons open a DropdownMenu flyout (menu semantics —
 *               role="menu"/"menuitem") listing their children.
 *
 * Authored by composition (mirroring SideNavPanel): nest SideNavPanelSection,
 * SideNavPanelGroup, and SideNavPanelItem as children. Single-choice
 * selection is panel-owned via context (controlled `value` + `onValueChange`,
 * or uncontrolled `defaultValue`). Each child reads `collapsed` from context and
 * renders its expanded or icon-only form itself.
 *
 * Color / row state live in side-nav-panel.scss; Tailwind owns layout. Rows
 * recolor via inherited `color`, so icon + label + chevron follow the row color.
 *
 * TOKEN NOTES (documented per repo rule 1):
 *  - Expanded width 256px and collapsed width 48px are RAW values — no
 *    `--c3-style-width-*` token reaches either (scale tops out at w-80 / 80px;
 *    there is no w-48). Set in side-nav-panel.scss. The 32px collapsed
 *    row uses the real `--c3-style-width-w-32` token.
 *  - RESIZE (Figma 46148-10768): every Expanded=Yes / N/A variant (46148:10769,
 *    46148:10991, 46148:11099, 52984:55498, 48630:85326) is 256px wide with minWidth 200 and
 *    maxWidth 356. The collapsed rail variants (46148:10752, 47100:21636) are a
 *    fixed 48px (maxWidth 48), so only the expanded panel is resizable. The
 *    drag handle sits on the right border, mirroring SidePanel's handle.
 *  - Figma header padding is 10px (spacing/2,5); there is no 10px token, so the
 *    header uses `--c3-style-spacing-8`. All other spacing maps 1:1 by pixel.
 */

// Context lives in ./side-nav-panel-context so content-slot children (e.g.
// Steps) can detect the panel without importing this module. The row parts
// (Item / Group / Section) live in ./side-nav-panel-items and are re-exported
// below, so consumers keep importing everything from "./side-nav-panel".

type SideNavPanelProps = React.ComponentProps<"nav"> & {
  /** Full labeled tree (256px) vs icon-only rail (48px). Controlled; omit to
   *  let the panel's own toggle manage it (seeded from `defaultExpanded`). */
  expanded?: boolean
  /** Initial expanded state when uncontrolled. Default `true`. */
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
  /** Header title. Omit to hide the title block (Figma "Has Title=No"). */
  title?: React.ReactNode
  /** Header subtitle. Only shown when expanded and a title is present. */
  subtitle?: React.ReactNode
  /** Render a back arrow at the header's start (Figma "Has Back Arrow=Yes"). */
  showBackArrow?: boolean
  onBack?: () => void
  /** Show the expand/collapse toggle. Default `true`. Set `false` for a panel
   *  with no collapse control (Figma "Expanded=N/A", node 48630-85326); with no
   *  title and no back arrow this yields a headerless panel that starts at the
   *  search/content. */
  showToggle?: boolean
  /**
   * Header search — a <SearchInput/> in the header row, beside the collapse
   * toggle (Figma "Type=No Title w/ Search", 46148:11099: search flex-1 at x=16,
   * 28px / `size="sm"`, toggle right-aligned). The DEFAULT for app-level (home)
   * navigation. Text inputs inside default to `sm`. Only rendered when expanded
   * and no `title` is set (Figma has no Has Title + header-search variant).
   */
  headerSearch?: React.ReactNode
  /** Inputs slot below the header — e.g. a <SearchInput/> (Has Title / Search
   *  w/o Collapse) or a <Combobox/> (No Title variants). Hidden when collapsed. */
  search?: React.ReactNode
  /** Selected item value (controlled). */
  value?: string
  /** Initial selected item value (uncontrolled). */
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Footer slot — e.g. Settings / profile rows. Rendered in both states. */
  footer?: React.ReactNode
  /**
   * When true, the right border of the EXPANDED panel is a drag handle so the
   * user can widen/narrow it, clamped to [`minWidth`, `maxWidth`]. Default
   * `true`. The collapsed 48px rail is never resizable (Figma 46148:10752).
   * Pass `resizable={false}` for a fixed 256px panel.
   */
  resizable?: boolean
  /** Initial (uncontrolled) expanded width in px. Default 256. */
  defaultWidth?: number
  /** Controlled expanded width in px; use with `onWidthChange`. */
  width?: number
  /** Fired on every resize with the new (clamped) width in px. */
  onWidthChange?: (width: number) => void
  /** Fired once when a drag/keyboard resize gesture ends, with the final width. */
  onResizeEnd?: (width: number) => void
  /** Min expanded width in px. Default 200 (Figma minWidth). */
  minWidth?: number
  /** Max expanded width in px. Default 356 (Figma maxWidth). */
  maxWidth?: number
}

// Figma 46148-10768: Expanded=Yes/N/A variants are 256 wide, min 200, max 356.
const DEFAULT_WIDTH = 256
const DEFAULT_MIN_WIDTH = 200
const DEFAULT_MAX_WIDTH = 356
/** Step (px) for keyboard arrow resize on the drag handle (same as SidePanel). */
const KEYBOARD_STEP = 16

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

function SideNavPanel({
  className,
  expanded: expandedProp,
  defaultExpanded = true,
  onExpandedChange,
  title,
  subtitle,
  showBackArrow = false,
  onBack,
  showToggle = true,
  headerSearch,
  search,
  value,
  defaultValue,
  onValueChange,
  footer,
  resizable = true,
  defaultWidth = DEFAULT_WIDTH,
  width,
  onWidthChange,
  onResizeEnd,
  minWidth = DEFAULT_MIN_WIDTH,
  maxWidth = DEFAULT_MAX_WIDTH,
  style,
  children,
  ...props
}: SideNavPanelProps) {
  const [selectedValue, setSelectedValue] = useControllableState(value, defaultValue)
  const selectValue = (next: string) => {
    setSelectedValue(next)
    onValueChange?.(next)
  }

  const [expanded, setExpanded] = useControllableState(expandedProp, defaultExpanded, onExpandedChange)

  // Expanded width: controlled when `width` is passed, else uncontrolled from
  // `defaultWidth`. The collapsed rail ignores it and stays 48px (SCSS).
  const isWidthControlled = width != null
  const [internalWidth, setInternalWidth] = React.useState(() =>
    clamp(defaultWidth, minWidth, maxWidth),
  )
  const currentWidth = clamp(
    isWidthControlled ? width : internalWidth,
    minWidth,
    maxWidth,
  )

  // Auto-collapse (SideNavPanelAutoCollapse / AppShell): `expanded` stays the
  // person's preference; what's SHOWN is derived. Too narrow = the expanded nav
  // would leave the page under `minPageWidth`. Measured against the expanded
  // width, so it doesn't flip while the rail animates. Expanding the rail while
  // too narrow (`forcedOpen`) keeps it open until the room crosses the
  // threshold again (adjusted during render, no effect).
  const layout = React.useContext(SideNavPanelLayoutContext)
  const measuredNarrow =
    layout?.availableWidth != null && layout.availableWidth - currentWidth < layout.minPageWidth
  const [narrow, setNarrow] = React.useState(measuredNarrow)
  const [forcedOpen, setForcedOpen] = React.useState(false)
  const [resizingNow, setResizingNow] = React.useState(false)
  // A drag-resize never collapses the panel out from under the pointer.
  if (measuredNarrow !== narrow && !resizingNow) {
    setNarrow(measuredNarrow)
    setForcedOpen(false)
  }
  const autoCollapsed = expanded && narrow && !forcedOpen
  const collapsed = !expanded || autoCollapsed
  const canResize = resizable && !collapsed

  // No collapse animation on load: AppShell's first measurement forces a
  // layout at the expanded width, so the jump to the rail would animate.
  // `settling` turns the width transition off (SCSS) until that first reading
  // has painted: flush styles while it is on, then drop it on the next frame.
  const measured = layout?.availableWidth != null
  const [settled, setSettled] = React.useState(layout == null || measured)
  const settling = !settled
  React.useLayoutEffect(() => {
    if (settled || !measured) return
    void document.documentElement.offsetWidth
    const id = requestAnimationFrame(() => setSettled(true))
    return () => cancelAnimationFrame(id)
  }, [settled, measured])

  const applyWidth = (next: number) => {
    const clamped = clamp(next, minWidth, maxWidth)
    if (!isWidthControlled) setInternalWidth(clamped)
    onWidthChange?.(clamped)
    return clamped
  }

  // The nav pins to the LEFT, so its handle is the right border: moving the
  // pointer right (positive dx) widens it. While dragging (`resizing`) the
  // width transition is suppressed so the edge tracks the pointer 1:1.
  const handle = useResizeHandle({
    size: currentWidth,
    min: minWidth,
    max: maxWidth,
    axis: "x",
    direction: 1,
    growKey: "ArrowRight",
    shrinkKey: "ArrowLeft",
    step: KEYBOARD_STEP,
    enabled: canResize,
    apply: applyWidth,
    onResizeEnd,
  })
  const resizing = handle.resizing
  // Drag ended with the page now too narrow: the person chose that width, so
  // keep the panel open (as if they had expanded it) until the room changes.
  if (resizing !== resizingNow) {
    setResizingNow(resizing)
    if (!resizing && measuredNarrow && !narrow) {
      setNarrow(true)
      setForcedOpen(true)
    }
  }

  // The header/rail-top band exists only if it has something to show: a title,
  // a back arrow, or the collapse toggle. When all three are absent the panel is
  // headerless (Figma "Expanded=N/A", 48630-85326) and starts at the search.
  // Header search (Figma Type=No Title w/ Search) only exists without a title.
  const showHeaderSearch = headerSearch != null && !title
  const hasHeader = Boolean(title) || showBackArrow || showToggle || showHeaderSearch

  const ctx: SideNavPanelContextValue = { inPanel: true, collapsed, selectedValue, selectValue }

  const toggle = (
    <Button
      variant="ghost"
      appearance="neutral"
      size="icon-sm"
      aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
      aria-expanded={!collapsed}
      onClick={() => {
        if (collapsed) {
          if (!expanded) setExpanded(true)
          // Expanding while too narrow is the person's call: stay open.
          if (narrow) setForcedOpen(true)
        } else {
          setExpanded(false)
          setForcedOpen(false)
        }
      }}
    >
      {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
    </Button>
  )

  return (
    <SideNavPanelContext.Provider value={ctx}>
      <nav
        data-slot="side-nav-panel"
        data-expanded={!collapsed}
        data-auto-collapsed={autoCollapsed ? "" : undefined}
        data-settling={settling ? "" : undefined}
        // Read by SideNavPanelTransition's "auto" direction (entering a nav with
        // a back arrow = forward, leaving one = back).
        data-back-arrow={showBackArrow ? "" : undefined}
        data-resizable={canResize ? "" : undefined}
        data-resizing={resizing ? "" : undefined}
        aria-label={typeof title === "string" ? title : "Side navigation"}
        className={cn(
          "side-nav-panel relative flex h-full flex-col",
          collapsed ? "side-nav-panel--collapsed" : "",
          className,
        )}
        // Expanded + resizable → the inline width drives it; collapsed keeps the
        // SCSS 48px (an inline width would override the rail class).
        style={canResize ? { ...style, width: currentWidth } : style}
        {...props}
      >
        {/* Drag handle on the right border (Figma min 200 / max 356). A 6px hit
            area just inside the edge — the nav clips x-overflow (for the width
            animation), so it can't straddle the border like SidePanel's does.
            Keyboard-resizable via arrow keys / Home / End (role="separator" +
            aria-valuenow), same affordance as SidePanel. */}
        {canResize ? (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize navigation"
            aria-valuenow={currentWidth}
            aria-valuemin={minWidth}
            aria-valuemax={maxWidth}
            tabIndex={0}
            data-slot="side-nav-panel-resize-handle"
            onPointerDown={handle.onPointerDown}
            onKeyDown={handle.onKeyDown}
            className={cn(
              "group absolute right-0 top-0 z-10 h-full w-[6px] cursor-col-resize touch-none select-none",
              "outline-none focus-visible:bg-[var(--c3-style-basic-border-accent)]/40",
            )}
          >
            {/* Grip line hugging the border, shown on hover/focus. */}
            <span
              aria-hidden
              className={cn(
                "absolute inset-y-0 right-0 w-px bg-transparent transition-colors",
                "group-hover:bg-[var(--c3-style-basic-border-accent)] group-focus-visible:bg-[var(--c3-style-basic-border-accent)]",
              )}
            />
          </div>
        ) : null}
        {collapsed ? (
          hasHeader ? (
            // Collapsed rail-top. Left-aligned at the 10px inset (pl-25 + items-start)
            // so the toggle stays pinned at x=10 through the width animation instead
            // of centering in the still-wide panel and sliding left. With a back arrow
            // (Figma 47100-21636, "Header Actions") the expand toggle is FIRST (47100:21639
            // @y=0) and the back button stacks BELOW it (47100:21638 @y=36) — gap-8,
            // both at 10px; without it, just the toggle. A 28px button
            // at the 10px inset matches Figma's centered position in the 48px rail.
            // pt-10/pb-8 mirror the expanded header's vertical padding so the toggle
            // band is the SAME height in both states (46px) — otherwise the first nav
            // row jumps up 8px on collapse from the missing bottom padding.
            <div
              className={cn(
                "side-nav-panel__rail-top flex shrink-0 flex-col items-start gap-[var(--c3-style-spacing-8)] pb-[var(--c3-style-spacing-8)] pl-[var(--spacing-25)] pt-[var(--spacing-25)]",
              )}
            >
              {showToggle ? toggle : null}
              {showBackArrow ? (
                <Button
                  variant="ghost"
                  appearance="neutral"
                  size="icon-sm"
                  aria-label="Back"
                  onClick={onBack}
                >
                  <ArrowLeft />
                </Button>
              ) : null}
            </div>
          ) : null
        ) : hasHeader ? (
          <div
            className={cn(
              // Header left inset (Figma Side Navigation Panel set 46148-10768,
              // re-read 2026-10-17 09:22):
              //  • back arrow → pl-10 (spacing-2,5), arrow/toggle at 10px (46237-8786).
              //  • no back arrow, WITH title → pl-16 (spacing-4), title at x=16 (46237-8845).
              //  • Type=No Title w/ Search (46237-8965) → pl-8, search at x=8 (204px),
              //    gap-8, items-center, toggle right-aligned at x=220.
              //  • Type=No Title w/o Search (toggle only, 52984-55499) → pl-10,
              //    toggle LEFT-aligned at 10px (not pushed right).
              // Top 10px, right/bottom 8px are the same for all.
              "side-nav-panel__header flex shrink-0 pb-[var(--c3-style-spacing-8)] pr-[var(--c3-style-spacing-8)] pt-[var(--spacing-25)]",
              showHeaderSearch
                ? "items-center gap-[var(--c3-style-spacing-8)]"
                : "items-start gap-[var(--spacing-05)]",
              showBackArrow || (!title && !showHeaderSearch)
                ? "pl-[var(--spacing-25)]"
                : showHeaderSearch
                  ? "pl-[var(--c3-style-spacing-8)]"
                  : "pl-[var(--c3-style-spacing-16)]",
            )}
          >
            {showBackArrow ? (
              <Button
                variant="ghost"
                appearance="neutral"
                size="icon-sm"
                aria-label="Back"
                onClick={onBack}
              >
                <ArrowLeft />
              </Button>
            ) : null}
            {title ? (
              <Header
                size="md"
                title={title}
                subtitle={subtitle}
                className="min-w-px flex-1"
              />
            ) : showHeaderSearch ? (
              // Type=No Title w/ Search (46148:11099): Search Input 52981:5011 is
              // flex-1, 28px tall (= TextInput `sm`, py-4 px-12).
              <div data-slot="side-nav-panel-header-search" className="side-nav-panel__header-search min-w-0 flex-1">
                <TextInputSizeProvider size="sm">{headerSearch}</TextInputSizeProvider>
              </div>
            ) : showToggle ? (
              // No title: the toggle is left-aligned at the 10px inset (Figma
              // 52984-55499), not right-aligned.
              toggle
            ) : null}
            {/* Toggle is TOP-aligned with the title row (Figma 46237-8851 sits in
                the "Top Level" row at y=0, beside the title — NOT centered against
                the title+subtitle block). Rendered as a sibling of <Header> in this
                items-start row so a subtitle growing the title block doesn't drag it
                down; the Header's own `actions` slot center-aligns, so it is not used
                here. */}
            {(title || showHeaderSearch) && showToggle ? toggle : null}
          </div>
        ) : null}

        {search ? (
          <div
            className={cn(
              // Inputs slot. Stays mounted in both states; collapses via a
              // grid 1fr→0fr row animation (see .scss) so the field shrinks
              // smoothly to 0 without squishing or spilling, and rows below
              // don't jump during the width transition.
              "side-nav-panel__search",
              collapsed && "side-nav-panel__search--collapsed",
            )}
            // Collapsed = visually gone: `inert` also removes the field from
            // the tab order (aria-hidden alone left it focusable).
            aria-hidden={collapsed || undefined}
            inert={collapsed || undefined}
          >
            {/* Clip layer: zero padding + min-h-0 so the grid 0fr row can fully
                collapse it to 0. The padding lives one level deeper so it doesn't
                impose a min-content floor on the clipped element. */}
            <div className="side-nav-panel__search-inner">
              <div
                className={cn(
                  // Inputs slot (Figma re-read 2026-10-17 09:22): px-8 pb-8; pt-8 under a
                  // header (46149-2377 / 46149-2417: field x=8, 240 wide, 44px slot),
                  // pt-16 headerless (Search w/o Collapse 48630-89561: 52px slot).
                  "side-nav-panel__search-pad px-[var(--c3-style-spacing-8)] pb-[var(--c3-style-spacing-8)]",
                  hasHeader
                    ? "pt-[var(--c3-style-spacing-8)]"
                    : "pt-[var(--c3-style-spacing-16)]",
                )}
              >
                {/* Figma 46149-2348 / 46149-2418 / 48630-89562: the slot's Search
                    Input / Combobox is 28px = `sm`. Text inputs inside default to sm. */}
                <TextInputSizeProvider size="sm">{search}</TextInputSizeProvider>
              </div>
            </div>
          </div>
        ) : null}

        <div
          className={cn(
            // py-8 is shared by both states so the first row (item or icon) sits
            // consistently below the header/rail-top whether expanded or collapsed
            // — the expanded header and the collapsed rail-top both inset the
            // toggle at pt-10 (Figma spacing-2.5 = 10px), so the first row must not
            // shift vertically when toggling.
            "side-nav-panel__content flex min-h-px flex-1 flex-col gap-[var(--c3-style-spacing-4)] overflow-y-auto px-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-8)]",
          )}
        >
          {children}
        </div>

        {footer ? (
          <div
            className={cn(
              "side-nav-panel__footer flex shrink-0 flex-col gap-[var(--c3-style-spacing-4)] px-[var(--c3-style-spacing-8)] pb-[var(--c3-style-spacing-16)] pt-[var(--c3-style-spacing-16)]",
            )}
          >
            {footer}
          </div>
        ) : null}
      </nav>
    </SideNavPanelContext.Provider>
  )
}


export {
  SideNavPanel,
  SideNavPanelItem,
  SideNavPanelGroup,
  SideNavPanelSection,
  SideNavPanelTransition,
  SideNavPanelAutoCollapse,
}
export type {
  SideNavPanelProps,
  SideNavPanelAutoCollapseProps,
  SideNavPanelTransitionProps,
  SideNavPanelTransitionDirection,
  SideNavPanelItemProps,
  SideNavPanelGroupProps,
  SideNavPanelSectionProps,
}
