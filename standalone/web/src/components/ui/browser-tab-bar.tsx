import * as React from "react"
import { ChevronLeft, ChevronRight, List, Plus, Shapes, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Indicator } from "./badge"
import { Button } from "./button"
import { Separator } from "./separator"
import { Spinner } from "./spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip"

/**
 * c3 Browser Tab Bar — a browser-style row of closable document tabs.
 *
 * FIGMA (C3-Ion-Library---9.x):
 *   - Browser Tab Bar  set 45755-19334 — axes `Tab Type` {Chat Tabs, Editor Tabs} ×
 *     `Overflow?` {No, Yes}; slots `Browser Tabs`, `Tab Action` (+ `Show Tab Action`
 *     boolean, default on), `Overflow Actions`.
 *   - _Chat Tabs       set 45629-290   — `State` {Selected, Unselected, Hover} ×
 *     `Loading State` {Idle, Loading, With Indicator}; `Close Button` boolean.
 *   - _Editor Tabs     set 45818-137   — same axes + `Close Button` boolean.
 *
 * Figma → code:
 *   - Bar `Tab Type` → which tab component you slot as children (`ChatTab` vs
 *     `EditorTab`). The bar chrome is identical in both Tab Type variants
 *     (45755:4998 vs 45818:1147), so it is NOT a bar prop.
 *   - Bar `Overflow?` → `overflow`. `Show Tab Action` → `showTabAction`.
 *     `Tab Action` / `Overflow Actions` slots → `tabAction` / `overflowActions`.
 *   - Tab `State` Selected/Unselected → `selected`; `Hover` → CSS :hover.
 *   - Tab `Loading State` → `loadingState` idle | loading | with-indicator.
 *   - Tab `Close Button` → `closeButton`.
 *   - `onTabMove` (drag / Ctrl+Shift+←/→ reorder) → CODE-ONLY: no drag state is
 *     drawn in any of the three sets. While dragging, the real tab follows the
 *     pointer with the Selected surface (browser-style; user, 2026-10-12).
 *
 * Tailwind-only (no SCSS, no cva). Composes Button (ghost/neutral icon-sm = Figma
 * Ghost Icon Button sm 46764:59354), Badge `indicator` (Figma Indicator 323-390),
 * Spinner (Spinner/Icon Circle 45367-5338) and Separator (44561-10909).
 */

type BrowserTabLoadingState = "idle" | "loading" | "with-indicator"

/* -------------------------------------------------------------------------- */
/* Reorder context (bar → tabs; never exported)                                */
/* -------------------------------------------------------------------------- */

type BrowserTabBarContextValue = {
  /** True when the bar was given `onTabMove` → tabs are draggable + keyboard-movable. */
  reorderable: boolean
  /** Move `tab` one slot left (-1) or right (+1). Returns true if it moved. */
  moveTabBy: (tab: HTMLElement, delta: -1 | 1) => boolean
}

const BrowserTabBarContext = React.createContext<BrowserTabBarContextValue | null>(null)

const TAB_SELECTOR = '[data-slot="browser-tab"]'
/** Private drag type so a bar only reacts to drags of its OWN tabs. */
const REORDER_MIME = "application/x-ion-browser-tab"

/**
 * A 1×1 transparent image used as the native drag image, so the browser's faded
 * snapshot of the tab is hidden and the real tab (moved by the bar) is what the
 * user sees. Lazily created; `null` outside the browser.
 */
let blankDragImage: HTMLImageElement | null = null
function getBlankDragImage() {
  if (typeof Image === "undefined") return null
  if (!blankDragImage) {
    blankDragImage = new Image()
    blankDragImage.src =
      "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
  }
  return blankDragImage
}

/* -------------------------------------------------------------------------- */
/* Tab (shared by ChatTab + EditorTab)                                         */
/* -------------------------------------------------------------------------- */

type BrowserTabBaseProps = Omit<React.ComponentProps<"div">, "children" | "onSelect"> & {
  /** Tab label (Figma text "Chat" / "Editor Tab"). Truncates with an ellipsis. */
  children: React.ReactNode
  /** Figma `State=Selected`. Default `false` (`State=Unselected`). Hover is CSS. */
  selected?: boolean
  /** Figma `Loading State`. Default `"idle"`. */
  loadingState?: BrowserTabLoadingState
  /** Figma `Close Button` boolean. Default `true`. Shown on Selected + Hover only. */
  closeButton?: boolean
  /** Fired when the tab is activated (click / Enter / Space). */
  onSelect?: () => void
  /** Fired by the close button (or Delete / Backspace on the focused tab). */
  onClose?: () => void
  /** Accessible name for the close button. Default `"Close Tab"`. */
  closeLabel?: string
  /**
   * Full tab name shown in a hover tooltip (the label is truncated with an
   * ellipsis, so the tooltip surfaces the complete name — see the text-overflow
   * rule). Defaults to `children` when it is a plain string; pass explicitly when
   * `children` is not a string. Omit/empty → no tooltip.
   */
  tooltipLabel?: string
}

type BrowserTabInternalProps = BrowserTabBaseProps & {
  tabType: "chat" | "editor"
  leading: React.ReactNode
}

function BrowserTab({
  tabType,
  leading,
  children,
  selected = false,
  loadingState = "idle",
  closeButton = true,
  onSelect,
  onClose,
  closeLabel = "Close Tab",
  tooltipLabel,
  className,
  ...props
}: BrowserTabInternalProps) {
  const bar = React.useContext(BrowserTabBarContext)
  const reorderable = !!bar?.reorderable

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === "Delete" || e.key === "Backspace") && closeButton && onClose) {
      e.preventDefault()
      onClose()
      return
    }
    // Keyboard reorder (code-only a11y counterpart of drag): Ctrl/⌘ + Shift + ←/→.
    if (
      reorderable &&
      (e.ctrlKey || e.metaKey) &&
      e.shiftKey &&
      (e.key === "ArrowLeft" || e.key === "ArrowRight")
    ) {
      const button = e.currentTarget
      const tabEl = button.closest<HTMLElement>(TAB_SELECTOR)
      if (!tabEl) return
      e.preventDefault()
      if (bar.moveTabBy(tabEl, e.key === "ArrowLeft" ? -1 : 1)) {
        // React re-inserts the keyed node; restore focus in case the move blurred it.
        requestAnimationFrame(() => button.focus())
      }
    }
  }

  // The full name surfaced on hover (label is ellipsis-truncated — text-overflow
  // rule). Falls back to `children` when it's a plain string.
  const resolvedTooltip =
    tooltipLabel ?? (typeof children === "string" ? children : undefined)

  const tab = (
    <div
      data-slot="browser-tab"
      data-tab-type={tabType}
      data-state={selected ? "selected" : "unselected"}
      data-loading-state={loadingState}
      // Reorderable bar → native HTML5 drag (a caller's own `draggable` /
      // `onDragStart` in `...props` still wins and composes with it).
      draggable={reorderable || undefined}
      className={cn(
        // Figma tab (45629:291 / 45815:15465): preferred 164w, min-w 120, max-w 164,
        // × 40h, pl-16 pr-12, gap-8, items-center. The frame shrinks from its 164px
        // preferred width down to the 120px floor when the strip is crowded (not
        // `shrink-0`); past the floor the bar overflows instead of compressing further.
        "group/browser-tab relative isolate flex h-[40px] w-[164px] min-w-[120px] max-w-[164px] shrink items-center",
        "gap-[var(--c3-style-spacing-8)] pl-[var(--c3-style-spacing-16)] pr-[var(--c3-style-spacing-12)]",
        selected
          ? [
              // Selected: bg-primary + 1px border-border on left/right, stroke OUTSIDE
              // (45629:291) — drawn as an overlay 1px beyond each edge so it takes
              // no layout space, exactly like a Figma outside stroke.
              "bg-[var(--c3-style-basic-bg-primary)] text-[var(--c3-style-basic-fg-primary)]",
              "before:pointer-events-none before:absolute before:inset-y-0 before:-inset-x-px before:content-['']",
              "before:border-x before:border-solid before:border-[var(--c3-style-basic-border-border)]",
            ]
          : [
              // Unselected (45629:311): no fill, radius 4/4/0/0, fg-secondary.
              // Hover (45629:331): no fill; text + icon go fg-primary.
              "rounded-t-[var(--c3-style-border-radius-4)] text-[var(--c3-style-basic-fg-secondary)]",
              "hover:text-[var(--c3-style-basic-fg-primary)] focus-within:text-[var(--c3-style-basic-fg-primary)]",
              // While being dragged (bar-set `data-dragging`), an unselected tab takes the
              // Selected surface (45629:291) so the whole tab — not just its text + icon —
              // visibly travels along the strip, the way a browser tab does.
              "data-[dragging]:rounded-none data-[dragging]:bg-[var(--c3-style-basic-bg-primary)] data-[dragging]:text-[var(--c3-style-basic-fg-primary)]",
              "data-[dragging]:before:pointer-events-none data-[dragging]:before:absolute data-[dragging]:before:inset-y-0 data-[dragging]:before:-inset-x-px data-[dragging]:before:content-['']",
              "data-[dragging]:before:border-x data-[dragging]:before:border-solid data-[dragging]:before:border-[var(--c3-style-basic-border-border)]",
            ],
        className,
      )}
      {...props}
    >
      <button
        type="button"
        role="tab"
        aria-selected={selected}
        aria-busy={loadingState === "loading" || undefined}
        aria-keyshortcuts={
          reorderable ? "Control+Shift+ArrowLeft Control+Shift+ArrowRight" : undefined
        }
        onClick={onSelect}
        onKeyDown={handleKeyDown}
        className={cn(
          // The whole tab is the hit area (after: overlay); the close button sits above it.
          "flex min-w-0 flex-1 items-center gap-[var(--c3-style-spacing-8)] self-stretch text-left outline-none",
          "after:absolute after:inset-0 after:content-['']",
          // Focus: not drawn in Figma — a11y addition (see browser-tab-bar.md Constraints).
          "focus-visible:after:shadow-[inset_0_0_0_2px_var(--c3-style-shadow-ring-accent)]",
        )}
      >
        <span
          data-slot="browser-tab-icon"
          className="relative flex size-4 shrink-0 items-center justify-center [&_svg]:size-4"
        >
          {loadingState === "loading" ? (
            // Spinner/Icon Circle at 16px; color inherits the tab text color
            // (fg-primary selected/hover, fg-secondary unselected — 45629:295/315/335).
            <Spinner variant="circle" size="inherit" tone="inherit" aria-hidden="true" />
          ) : (
            leading
          )}
        </span>
        <span
          data-slot="browser-tab-label"
          className="min-w-0 flex-1 truncate font-sans text-c3-regular-label-l3"
        >
          {children}
        </span>
      </button>

      {closeButton && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={closeLabel}
          onClick={(e) => {
            e.stopPropagation()
            onClose?.()
          }}
          className={cn(
            // Figma `Lucide Icons/x` 16px, fill fg-neutral (45629:5961). Bare icon — no chrome.
            // engineering-ignore E3 -- tabIndex={-1}, never keyboard-focused; keyboard closes via Delete/Backspace on the ringed tab
            "relative z-10 size-4 shrink-0 items-center justify-center text-[var(--c3-style-basic-fg-neutral)] outline-none [&>svg]:size-4",
            selected
              ? "flex"
              : "hidden group-hover/browser-tab:flex group-focus-within/browser-tab:flex group-data-[dragging]/browser-tab:flex",
          )}
        >
          <X aria-hidden="true" />
        </button>
      )}

      {!selected && (
        // Unselected-only divider (45629:6013): Separator rotated 90° → 1×12px,
        // pinned to the right edge, vertically centred. Hidden on Hover (45629:331).
        <span
          aria-hidden="true"
          data-slot="browser-tab-separator"
          className="pointer-events-none absolute right-0 top-1/2 flex h-[12px] w-px -translate-y-1/2 items-center justify-center group-hover/browser-tab:hidden group-focus-within/browser-tab:hidden group-data-[dragging]/browser-tab:hidden"
        >
          <Separator className="w-[12px] shrink-0 rotate-90" aria-hidden="true" />
        </span>
      )}
    </div>
  )

  // No label → render the tab plainly (no tooltip). Otherwise wrap it so hovering
  // the tab reveals the full name. `asChild` keeps the tab's own <div> as the
  // trigger (no extra wrapper element that would disturb the strip's flex layout).
  if (!resolvedTooltip) return tab
  return (
    <Tooltip>
      <TooltipTrigger asChild>{tab}</TooltipTrigger>
      <TooltipContent>{resolvedTooltip}</TooltipContent>
    </Tooltip>
  )
}

/* -------------------------------------------------------------------------- */
/* ChatTab                                                                     */
/* -------------------------------------------------------------------------- */

type ChatTabProps = BrowserTabBaseProps

/**
 * Chat tab (Figma _Chat Tabs 45629-290). Leading slot = an 8px status dot centred
 * in a 16px box: Indicator `Secondary` (bg-neutral) when idle, `Accent` when
 * `loadingState="with-indicator"`; a 16px Spinner when loading.
 */
function ChatTab({ loadingState = "idle", ...props }: ChatTabProps) {
  return (
    <BrowserTab
      tabType="chat"
      loadingState={loadingState}
      leading={
        <Indicator
          appearance={loadingState === "with-indicator" ? "accent" : "neutral"}
          aria-hidden="true"
        />
      }
      {...props}
    />
  )
}

/* -------------------------------------------------------------------------- */
/* EditorTab                                                                   */
/* -------------------------------------------------------------------------- */

type EditorTabProps = BrowserTabBaseProps & {
  /**
   * Leading 16px icon. Default `<Shapes />` (Figma `Lucide Icons/shapes`, every
   * variant of 45818-137). Overridable — an APPROVED code-only extension (Figma
   * has no instance-swap property here). Color is inherited from the tab text.
   */
  icon?: React.ReactNode
}

/**
 * Editor tab (Figma _Editor Tabs 45818-137). Leading slot = a 16px icon; a 16px
 * Spinner when loading; with an 8px accent dot overlaid on the icon's top-right
 * corner (Indicator Frame 45818:724 → dot 2px past the icon's top + right edges)
 * when `loadingState="with-indicator"`.
 */
function EditorTab({ icon, loadingState = "idle", ...props }: EditorTabProps) {
  return (
    <BrowserTab
      tabType="editor"
      loadingState={loadingState}
      leading={
        <>
          {icon ?? <Shapes aria-hidden="true" />}
          {loadingState === "with-indicator" && (
            <Indicator
              appearance="accent"
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5"
            />
          )}
        </>
      }
      {...props}
    />
  )
}

/* -------------------------------------------------------------------------- */
/* BrowserTabBar                                                               */
/* -------------------------------------------------------------------------- */

type BrowserTabBarProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The tabs — `ChatTab`s OR `EditorTab`s (Figma `Browser Tabs` slot). Don't mix. */
  children?: React.ReactNode
  /**
   * Figma `Overflow?`. `true` wraps the tab strip in chevron scroll buttons and
   * makes it horizontally scrollable (45755:19335); `false` lets the strip hug
   * its tabs (45755:19309).
   *
   * **Omitted = auto** (code-only behavior; Figma has only No/Yes): the bar
   * measures its tabs against the available width and switches overflow on only
   * while they don't fit, off while they do. Pass `true`/`false` to force a mode.
   */
  overflow?: boolean
  /** Figma `Show Tab Action`. Default `true`. */
  showTabAction?: boolean
  /** Figma `Tab Action` slot. Default: ghost icon button with `Plus` (45755:19397). */
  tabAction?: React.ReactNode
  /** Click handler for the DEFAULT tab action (ignored when `tabAction` is passed). */
  onTabAction?: () => void
  /** Figma `Overflow Actions` slot. Default: ghost icon button with `List` (45755:4978). */
  overflowActions?: React.ReactNode
  /** Click handler for the DEFAULT overflow action (ignored when `overflowActions` is passed). */
  onOverflowAction?: () => void
  /** Accessible name for the tablist. Default `"Tabs"`. */
  tabListLabel?: string
  /**
   * Makes the tabs reorderable (code-only behavior; Figma draws no drag state).
   * Drag a tab along the strip (the other tabs slide aside to preview the new
   * order) or press Ctrl/⌘ + Shift + ←/→ on a focused tab. Fired on drop with
   * the tab's current index and its index AFTER the move — reorder your tab
   * array to match (the bar is controlled; it never reorders children itself).
   * Omit → tabs are not draggable by the bar.
   */
  onTabMove?: (fromIndex: number, toIndex: number) => void
}

function BrowserTabBar({
  children,
  overflow: overflowProp,
  showTabAction = true,
  tabAction,
  onTabAction,
  overflowActions,
  onOverflowAction,
  tabListLabel = "Tabs",
  onTabMove,
  className,
  ...props
}: BrowserTabBarProps) {
  const stripRef = React.useRef<HTMLDivElement>(null)

  // `overflow` omitted → auto-detect: measure the tabs against the available
  // width and only switch overflow on while they don't fit. An explicit
  // `true`/`false` forces the mode and skips measurement.
  const auto = overflowProp === undefined
  const [autoOverflowing, setAutoOverflowing] = React.useState(false)
  const overflow = auto ? autoOverflowing : overflowProp

  const scrollBy = (direction: -1 | 1) => {
    const strip = stripRef.current
    if (!strip) return
    const firstTab = strip.querySelector<HTMLElement>('[data-slot="browser-tab"]')
    const step = firstTab?.offsetWidth ?? strip.clientWidth / 2
    strip.scrollBy({ left: direction * step, behavior: "smooth" })
  }

  /* ---- Overflow scroll bar (Ion Scroll Bar sm, 46416:50869) ---------------- */
  const SCROLLBAR_INSET = 2 // track padding spacing/2 on each side
  const [thumb, setThumb] = React.useState<{ size: number; offset: number } | null>(null)

  const updateThumb = () => {
    const strip = stripRef.current
    if (!overflow || !strip) return setThumb(null)
    const { scrollWidth, clientWidth, scrollLeft } = strip
    if (scrollWidth <= clientWidth + 1) return setThumb(null)
    const track = clientWidth - SCROLLBAR_INSET * 2
    const size = (track * clientWidth) / scrollWidth
    const offset = ((track - size) * scrollLeft) / (scrollWidth - clientWidth)
    setThumb((prev) =>
      prev && Math.abs(prev.size - size) < 0.5 && Math.abs(prev.offset - offset) < 0.5
        ? prev
        : { size, offset },
    )
  }
  // Effects/observers re-measure through an effect event so they needn't
  // re-subscribe whenever `updateThumb` is recreated.
  const syncThumb = React.useEffectEvent(() => updateThumb())

  // Re-measure after every render (tabs added/removed/relabelled).
  React.useLayoutEffect(() => {
    syncThumb()
  })

  React.useEffect(() => {
    const strip = stripRef.current
    if (!overflow || !strip) return
    const ro = new ResizeObserver(() => syncThumb())
    ro.observe(strip)
    for (const child of Array.from(strip.children)) ro.observe(child)
    // A plain vertical mouse wheel scrolls the strip sideways (trackpads already
    // send horizontal deltas). Non-passive so the page doesn't scroll instead.
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      const max = strip.scrollWidth - strip.clientWidth
      if (max <= 0) return
      const next = Math.min(max, Math.max(0, strip.scrollLeft + e.deltaY))
      if (next === strip.scrollLeft) return
      e.preventDefault()
      strip.scrollLeft = next
    }
    strip.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      ro.disconnect()
      strip.removeEventListener("wheel", onWheel)
    }
  }, [overflow, children])

  /* ---- Auto overflow detection (code-only; Figma has only No/Yes) ----------- */
  // When `overflow` is omitted, decide the mode by comparing the tabs' FLOOR
  // width total to the room available in the tabs host. We read the REAL strip
  // (no hidden duplicate of the children): each tab's floor is its `min-width`
  // (120px) — in overflow mode the strip pins tabs to that same 120px, and in
  // non-overflow mode `min-width` is still 120px even while a tab renders wider,
  // so the floor total is layout-independent either way. Hysteresis keeps it from
  // flip-flopping at the boundary.
  const measureOverflow = React.useEffectEvent(() => {
    if (!auto) return
    const strip = stripRef.current
    const host = strip?.closest<HTMLElement>('[data-slot="browser-tab-bar-tabs"]')
    if (!strip || !host) return
    // Tabs compress from 164px preferred down to a 120px floor before the bar
    // overflows (nodes 45629:291 / 45815:15465 → `min-w-120 max-w-164`). Overflow
    // must trigger on the FLOOR total (sum of each tab's min-width) — not the
    // natural width — so the tabs can compress to fit before scrolling kicks in.
    const tabs = Array.from(
      strip.querySelectorAll<HTMLElement>('[data-slot="browser-tab"]'),
    )
    const tabsFloor = tabs.reduce((sum, tab) => {
      const min = parseFloat(getComputedStyle(tab).minWidth)
      return sum + (Number.isFinite(min) ? min : tab.offsetWidth)
    }, 0)
    // Room available to the tabs = the host width minus the slots that share it:
    // the Tab Action (`+`, always present) and — ONLY while overflowing — the two
    // chevron frames (24px each). We must account for the chevrons so the measure
    // is MODE-INDEPENDENT: comparing `tabsFloor` to the SAME effective room in
    // both states. Omitting them made `available` jump when overflow toggled,
    // which (with an every-render measure) oscillated on↔off forever and crashed
    // with "Maximum update depth exceeded" when a tab was removed near the
    // boundary (user, 2026-10-06). The Overflow Actions slot lives OUTSIDE the
    // host, so it is never subtracted.
    const CHEVRONS = 48
    const tabAction = host.querySelector<HTMLElement>(
      '[data-slot="browser-tab-bar-tab-action"]',
    )
    const reserved = (tabAction?.offsetWidth ?? 0) + CHEVRONS
    const available = host.clientWidth - reserved
    // Hysteresis: turn ON as soon as the tabs' floor won't fit beside the `+`
    // button (tabsFloor > available); once ON, only turn back OFF when there is a
    // comfortable margin of free space, so sitting right at the boundary doesn't
    // flip-flop every resize tick. The functional updater also RETURNS THE SAME
    // reference when the decision is unchanged, so React bails out (no re-render,
    // no loop).
    const MARGIN = 16
    setAutoOverflowing((on) => {
      const next = on ? tabsFloor > available - MARGIN : tabsFloor > available
      return next === on ? on : next
    })
  })

  // Measure once after mount and whenever the tab set changes. NOT on every
  // render (an unconditional every-render measure that calls setState is the
  // classic infinite-loop shape) — size-driven re-measures come from the
  // ResizeObserver below.
  React.useLayoutEffect(() => {
    measureOverflow()
  }, [auto, children])

  React.useEffect(() => {
    if (!auto) return
    const strip = stripRef.current
    const host = strip?.closest<HTMLElement>('[data-slot="browser-tab-bar-tabs"]')
    if (!strip || !host) return
    // Re-measure when the host resizes or the strip's tabs change size/number.
    const ro = new ResizeObserver(() => measureOverflow())
    ro.observe(host)
    ro.observe(strip)
    for (const child of Array.from(strip.children)) ro.observe(child)
    return () => ro.disconnect()
  }, [auto, children])


  // Drag the handle to scroll.
  const drag = React.useRef<{ x: number; scrollLeft: number } | null>(null)

  // Auto-hide (overlay-scrollbar behavior): the handle fades in on scroll, on
  // pointer activity over the strip, and while hovered/dragged; it fades out
  // SCROLLBAR_HIDE_DELAY ms after the last activity.
  const SCROLLBAR_HIDE_DELAY = 1000
  const [scrollbarVisible, setScrollbarVisible] = React.useState(false)
  const hideTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const handleHovered = React.useRef(false)
  const scheduleHide = React.useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => {
      if (!drag.current && !handleHovered.current) setScrollbarVisible(false)
    }, SCROLLBAR_HIDE_DELAY)
  }, [])
  const revealScrollbar = React.useCallback(() => {
    setScrollbarVisible(true)
    scheduleHide()
  }, [scheduleHide])
  React.useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
    },
    [],
  )
  const onStripScroll = () => {
    updateThumb()
    revealScrollbar()
  }

  const onThumbPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const strip = stripRef.current
    if (!strip) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, scrollLeft: strip.scrollLeft }
    setScrollbarVisible(true)
  }
  const onThumbPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const strip = stripRef.current
    if (!drag.current || !strip || !thumb) return
    const track = strip.clientWidth - SCROLLBAR_INSET * 2
    const ratio = (strip.scrollWidth - strip.clientWidth) / Math.max(1, track - thumb.size)
    strip.scrollLeft = drag.current.scrollLeft + (e.clientX - drag.current.x) * ratio
  }
  const onThumbPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    scheduleHide()
  }
  const onThumbPointerEnter = () => {
    handleHovered.current = true
    setScrollbarVisible(true)
  }
  const onThumbPointerLeave = () => {
    handleHovered.current = false
    scheduleHide()
  }

  /* ---- Tab reorder (code-only; Figma draws no drag state) ------------------ */
  // Native HTML5 drag, delegated on the tabs host so it composes with a caller's
  // own tab drag (e.g. C3 Code dragging a tab OUT to another Panel): the bar only
  // reacts to drags that STARTED in its own strip (`reorder.current` set), and
  // ignores everything else.
  //
  // Browser-style (user, 2026-10-12): the browser's own drag image (a faded
  // snapshot — for an unselected tab just its text + icon) is suppressed, and the
  // ACTUAL tab slides along the strip under the pointer (clamped to the strip,
  // raised above its neighbours, painted with the Selected surface) while the
  // other tabs slide aside to preview the order the drop will commit. On drop it
  // settles into its slot. Dragged OUT of the strip (only possible when the
  // caller has its own drag, e.g. C3 Code), the tab's slot is held empty and a
  // floating copy of the full tab follows the pointer instead.
  const reorder = React.useRef<{
    from: number
    to: number
    /** Tab left edges / widths in strip-content coordinates, captured at dragstart. */
    lefts: number[]
    widths: number[]
    /** The dragged tab element and where the pointer grabbed it (px from its top-left). */
    tab: HTMLElement
    grabX: number
    grabY: number
    /** True when a caller's own drag (other dataTransfer types) can leave the strip. */
    external: boolean
    /** Pointer currently outside the tabs host (external drags only). */
    outside: boolean
    /** Floating copy shown while the pointer is outside the strip. */
    floating: HTMLElement | null
    cleanup: () => void
  } | null>(null)

  // Preload the transparent drag image so even the first drag hides the
  // browser's snapshot.
  React.useEffect(() => {
    if (onTabMove) getBlankDragImage()
  }, [onTabMove])

  const stripTabs = () =>
    Array.from(stripRef.current?.querySelectorAll<HTMLElement>(TAB_SELECTOR) ?? [])

  const paintPreview = (to: number) => {
    const r = reorder.current
    if (!r) return
    r.to = to
    const tabs = stripTabs()
    const order = r.lefts.map((_, i) => i).filter((i) => i !== r.from)
    order.splice(to, 0, r.from)
    const gap = r.lefts.length > 1 ? r.lefts[1] - (r.lefts[0] + r.widths[0]) : 0
    let x = r.lefts[0]
    for (const i of order) {
      const el = tabs[i]
      const dx = x - r.lefts[i]
      // The dragged tab is positioned by the pointer (`trackPointer`), not here.
      if (el && i !== r.from) el.style.transform = Math.abs(dx) < 0.5 ? "" : `translateX(${dx}px)`
      x += r.widths[i] + gap
    }
  }

  /** Move the dragged tab (or its floating copy) to the pointer + update the preview. */
  const trackPointer = (clientX: number, clientY: number) => {
    const r = reorder.current
    const strip = stripRef.current
    const host = strip?.closest<HTMLElement>('[data-slot="browser-tab-bar-tabs"]')
    if (!r || !strip || !host) return
    const hr = host.getBoundingClientRect()
    // A bar-only reorder keeps the tab in the strip wherever the pointer goes
    // (horizontal axis only); a caller's drag can carry it out of the strip.
    const outside =
      r.external &&
      (clientX < hr.left || clientX > hr.right || clientY < hr.top || clientY > hr.bottom)

    if (outside) {
      if (!r.outside) {
        r.outside = true
        r.tab.style.transform = ""
        r.tab.style.visibility = "hidden"
        paintPreview(r.from)
        const rect = r.tab.getBoundingClientRect()
        const copy = r.tab.cloneNode(true) as HTMLElement
        copy.setAttribute("aria-hidden", "true")
        copy.dataset.dragging = ""
        Object.assign(copy.style, {
          position: "fixed",
          left: "0px",
          top: "0px",
          width: `${rect.width}px`,
          height: `${rect.height}px`,
          margin: "0",
          visibility: "visible",
          transition: "none",
          pointerEvents: "none",
          zIndex: "2147483647",
          boxShadow: "var(--c3-style-shadow-default-md)",
        })
        document.body.appendChild(copy)
        r.floating = copy
      }
      if (r.floating) {
        r.floating.style.transform = `translate(${clientX - r.grabX}px, ${clientY - r.grabY}px)`
      }
      return
    }

    if (r.outside) {
      r.outside = false
      r.floating?.remove()
      r.floating = null
      r.tab.style.visibility = ""
    }
    const sr = strip.getBoundingClientRect()
    // Overflowing strip: nudge-scroll while the pointer sits near either end.
    if (strip.scrollWidth > strip.clientWidth + 1) {
      const EDGE = 24
      if (clientX < sr.left + EDGE) strip.scrollLeft -= 8
      else if (clientX > sr.right - EDGE) strip.scrollLeft += 8
    }
    // The tab's left edge follows the pointer, clamped to the strip's tab run.
    const w = r.widths[r.from]
    const last = r.lefts.length - 1
    const min = r.lefts[0]
    const max = r.lefts[last] + r.widths[last] - w
    const left = Math.min(max, Math.max(min, clientX - sr.left + strip.scrollLeft - r.grabX))
    r.tab.style.transform = `translateX(${left - r.lefts[r.from]}px)`
    // Final index, judged by the dragged tab's LEADING edge: a tab to its right
    // swaps once the dragged tab's right edge passes that tab's midpoint; a tab
    // to its left swaps once the left edge passes it. (Using the centre tied
    // exactly with the last tab's midpoint at the clamp, so the right-most slot
    // was unreachable — user, 2026-10-12.)
    const right = left + w
    let to = 0
    for (let i = 0; i < r.lefts.length; i++) {
      if (i === r.from) continue
      const mid = r.lefts[i] + r.widths[i] / 2
      if (i < r.from ? left >= mid : right > mid) to += 1
    }
    if (to !== r.to) paintPreview(to)
  }

  const endReorder = (commit: boolean) => {
    const r = reorder.current
    if (!r) return
    reorder.current = null
    r.cleanup()
    const tab = r.tab
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    // Released outside the strip: wait one frame (a caller's drop — C3 Code
    // moving the tab to another Panel — has re-rendered by then). Tab still
    // mounted → nothing took it, so glide the floating copy straight back into
    // the tab's slot (150ms), then reveal the tab. Tab gone → just drop the copy.
    const floating = r.floating
    if (floating) {
      requestAnimationFrame(() => {
        if (reduceMotion || !tab.isConnected) {
          floating.remove()
          tab.style.visibility = ""
          return
        }
        const slot = tab.getBoundingClientRect()
        floating.style.transition = "transform 150ms cubic-bezier(0.2, 0, 0, 1)"
        floating.style.transform = `translate(${slot.left}px, ${slot.top}px)`
        let done = false
        const land = () => {
          if (done) return
          done = true
          floating.remove()
          tab.style.visibility = ""
        }
        floating.addEventListener("transitionend", land, { once: true })
        setTimeout(land, 200)
      })
    } else {
      tab.style.visibility = ""
    }
    // Where the dragged tab is drawn right now (null = it was out of the strip).
    const fromLeft = r.outside ? null : tab.getBoundingClientRect().left
    // Snap (no transition) so the committed DOM order doesn't animate from the
    // preview offsets, then hand transitions back on the next frame.
    const tabs = stripTabs()
    for (const el of tabs) {
      el.style.transition = "none"
      el.style.transform = ""
    }
    if (commit && r.to !== r.from) onTabMove?.(r.from, r.to)
    const finish = () => {
      tab.style.transition = ""
      tab.style.transform = ""
      tab.style.zIndex = ""
      delete tab.dataset.dragging
    }
    requestAnimationFrame(() => {
      for (const el of tabs) el.style.transition = ""
      // Settle: slide the released tab from where it was dropped into its
      // (possibly new) slot — React has re-ordered the keyed DOM by now.
      const dx = fromLeft == null || !tab.isConnected ? 0 : fromLeft - tab.getBoundingClientRect().left
      if (reduceMotion || Math.abs(dx) < 0.5) return finish()
      tab.style.transition = "none"
      tab.style.transform = `translateX(${dx}px)`
      void tab.offsetWidth // flush so the transition starts from `dx`
      tab.style.transition = "transform 150ms cubic-bezier(0.2, 0, 0, 1)"
      tab.style.transform = ""
      tab.addEventListener("transitionend", finish, { once: true })
      setTimeout(finish, 250)
    })
  }

  const onHostDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    const strip = stripRef.current
    if (!onTabMove || !strip) return
    const tab = (e.target as HTMLElement).closest?.<HTMLElement>(TAB_SELECTOR)
    if (!tab || !strip.contains(tab)) return
    const tabs = stripTabs()
    const from = tabs.indexOf(tab)
    // A lone tab has nowhere to move — don't claim the drag (an outer drop target
    // such as C3 Code's panel grid still gets it).
    if (from === -1 || tabs.length < 2) return
    // A caller's own drag (its `onDragStart` on the tab ran first and set its
    // data) may legitimately leave the strip.
    const external = Array.from(e.dataTransfer.types).some((t) => t !== REORDER_MIME)
    e.dataTransfer.setData(REORDER_MIME, "")
    if (e.dataTransfer.effectAllowed === "uninitialized" || e.dataTransfer.effectAllowed === "all") {
      e.dataTransfer.effectAllowed = "move"
    }
    // Hide the browser's drag snapshot — the real tab is what moves.
    const blank = getBlankDragImage()
    if (blank) e.dataTransfer.setDragImage(blank, 0, 0)
    const sr = strip.getBoundingClientRect()
    const rects = tabs.map((t) => t.getBoundingClientRect())
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    for (const t of tabs) {
      t.style.transition =
        t === tab || reduceMotion ? "none" : "transform 150ms cubic-bezier(0.2, 0, 0, 1)"
    }
    // Lift the tab on the next frame: restyling the source element inside
    // `dragstart` itself can make some browsers abort the drag.
    requestAnimationFrame(() => {
      if (reorder.current?.tab !== tab) return
      tab.dataset.dragging = ""
      tab.style.zIndex = "1"
    })
    // Track the pointer anywhere in the document (`dragover` only reaches the
    // host while the pointer is over it). The whole document accepts the drop
    // for the duration of THIS drag: a release over a non-target (e.g. C3 Code's
    // chat panel) otherwise makes the browser play its slow "drag cancelled"
    // fly-back (~0.5s, invisible here since the drag image is blank) before
    // `dragend`, so the floating tab froze in place (user, 2026-10-12). Accepted,
    // the release ends at once. Real drop targets (C3 Code's grid) still run
    // their own handlers. A bar-only reorder commits wherever it's released; Esc
    // still cancels.
    const onWindowDragOver = (ev: DragEvent) => {
      const r = reorder.current
      if (!r) return
      ev.preventDefault()
      if (!r.external && ev.dataTransfer) ev.dataTransfer.dropEffect = "move"
      trackPointer(ev.clientX, ev.clientY)
    }
    // A drop elsewhere (another bar / panel) or a cancelled drag must still reset
    // this strip — the source tab may even unmount, so don't rely on its dragend.
    const onWindowDrop = (ev: DragEvent) => {
      const r = reorder.current
      if (!r) return
      ev.preventDefault()
      endReorder(!r.external)
    }
    const onWindowEnd = () => endReorder(false)
    window.addEventListener("dragover", onWindowDragOver, true)
    window.addEventListener("drop", onWindowDrop)
    window.addEventListener("dragend", onWindowEnd, true)
    reorder.current = {
      from,
      to: from,
      lefts: rects.map((rc) => rc.left - sr.left + strip.scrollLeft),
      widths: rects.map((rc) => rc.width),
      tab,
      grabX: e.clientX - rects[from].left,
      grabY: e.clientY - rects[from].top,
      external,
      outside: false,
      floating: null,
      cleanup: () => {
        window.removeEventListener("dragover", onWindowDragOver, true)
        window.removeEventListener("drop", onWindowDrop)
        window.removeEventListener("dragend", onWindowEnd, true)
      },
    }
  }

  const onHostDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const r = reorder.current
    if (!r || r.outside) return
    // Accept the drop here; positioning happens in the window `dragover` listener.
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
  }

  const onHostDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!reorder.current) return
    e.preventDefault()
    e.stopPropagation() // handled here — don't let an outer drop target act on it too
    endReorder(true)
  }

  React.useEffect(
    () => () => {
      reorder.current?.cleanup()
      reorder.current?.floating?.remove()
    },
    [],
  )

  const moveTabBy = (tab: HTMLElement, delta: -1 | 1) => {
    if (!onTabMove) return false
    const tabs = stripTabs()
    const from = tabs.indexOf(tab)
    const to = from + delta
    if (from === -1 || to < 0 || to >= tabs.length) return false
    onTabMove(from, to)
    return true
  }

  const reorderContext: BrowserTabBarContextValue = {
    reorderable: !!onTabMove,
    moveTabBy,
  }
  const tabsWithContext = (
    <BrowserTabBarContext.Provider value={reorderContext}>{children}</BrowserTabBarContext.Provider>
  )

  // Figma Overflow frame (45755:19377 / 45755:19370): px-4, full height, holding a
  // Ghost Icon Button sm forced to 16px wide (`width/w-4`) → 16×28.
  const overflowButton = (direction: -1 | 1) => (
    <Button
      variant="ghost"
      appearance="neutral"
      size="icon-sm"
      aria-label={direction === -1 ? "Scroll Tabs Left" : "Scroll Tabs Right"}
      onClick={() => scrollBy(direction)}
      className="w-4"
    >
      {direction === -1 ? <ChevronLeft /> : <ChevronRight />}
    </Button>
  )

  return (
    <div
      data-slot="browser-tab-bar"
      data-overflow={overflow || undefined}
      className={cn(
        // Figma bar (45755:4998): 40h, bg-secondary, a real 1px border-border bottom
        // border, and `overflow-clip` so the frame clips its content. The bar now
        // clips the tabs and draws the bottom border across its full width — the
        // selected tab no longer bleeds past the bottom edge (user design change,
        // node re-read 45755-19334).
        "relative flex h-[40px] w-full items-start overflow-clip bg-[var(--c3-style-basic-bg-secondary)]",
        "border-b border-solid border-[var(--c3-style-basic-border-border)]",
        className,
      )}
      {...props}
    >
      {/* Tabs frame (45755:4974): fill width, 1px border-border right stroke INSIDE. */}
      <div
        data-slot="browser-tab-bar-tabs"
        onDragStart={onTabMove ? onHostDragStart : undefined}
        onDragOver={onTabMove ? onHostDragOver : undefined}
        onDrop={onTabMove ? onHostDrop : undefined}
        className={cn(
          "relative flex h-[40px] min-w-0 flex-1 items-center",
          "shadow-[inset_-1px_0_0_0_var(--c3-style-basic-border-border)]",
        )}
      >
        {overflow && (
          <div
            data-slot="browser-tab-bar-overflow"
            className={cn(
              "flex h-full shrink-0 items-center justify-center overflow-hidden px-[var(--c3-style-spacing-4)]",
              // Left Overflow frame: right stroke INSIDE.
              "shadow-[inset_-1px_0_0_0_var(--c3-style-basic-border-border)]",
            )}
          >
            {overflowButton(-1)}
          </div>
        )}

        {overflow ? (
          // Overflow?=Yes strip (45755:19337): fills, scrolls horizontally, clipped.
          // The native scrollbar is hidden and replaced by the Ion Scroll Bar
          // (`Size=sm - component`, 46416:50870) overlaid along the bottom edge, so
          // the bar keeps its 40px height.
          <div
            data-slot="browser-tab-bar-scroll"
            onPointerMove={thumb ? revealScrollbar : undefined}
            className="relative h-[40px] min-w-0 flex-1"
          >
            <div
              ref={stripRef}
              role="tablist"
              aria-label={tabListLabel}
              aria-orientation="horizontal"
              data-slot="browser-tab-bar-strip"
              onScroll={onStripScroll}
              // In overflow mode the tabs scroll instead of compressing further.
              // Overflow triggers exactly when the 120px floor no longer fits, so
              // the tabs are already AT ~120px at the transition — pin them to that
              // floor width here (`w-120` + `shrink-0`) instead of letting them snap
              // back to their 164px base. This makes crossing into overflow seamless
              // (no width jump), unlike restoring the preferred width (user, 2026-10-06).
              className="flex h-full w-full items-start gap-[var(--c3-style-spacing-0)] overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&_[data-slot=browser-tab]]:w-[120px] [&_[data-slot=browser-tab]]:shrink-0"
            >
              {tabsWithContext}
            </div>
            {thumb && (
              // Scroll Bar sm: track padding spacing/2 (2px) → 8px tall; handle
              // _Scroll Bar Handle State=sm (46416:50866): 4px thick, radius rounded,
              // fill basic/bg/pressed (#0a0a0a @10%). Auto-hides when idle.
              <div
                aria-hidden="true"
                data-slot="browser-tab-bar-scrollbar"
                data-visible={scrollbarVisible || undefined}
                className={cn(
                  "pointer-events-none absolute inset-x-0 bottom-0 z-20 flex p-[var(--c3-style-spacing-2)]",
                  "transition-opacity motion-reduce:transition-none",
                  scrollbarVisible ? "opacity-100 duration-150" : "opacity-0 duration-300",
                )}
              >
                <div
                  data-slot="browser-tab-bar-scrollbar-handle"
                  onPointerDown={onThumbPointerDown}
                  onPointerMove={onThumbPointerMove}
                  onPointerUp={onThumbPointerUp}
                  onPointerCancel={onThumbPointerUp}
                  onPointerEnter={onThumbPointerEnter}
                  onPointerLeave={onThumbPointerLeave}
                  style={{ width: thumb.size, transform: `translateX(${thumb.offset}px)` }}
                  className={cn(
                    "h-1 shrink-0 cursor-default touch-none rounded-[var(--c3-style-border-radius-rounded)] bg-[var(--c3-style-basic-bg-pressed)]",
                    // Only grabbable while shown, so an invisible handle never eats clicks.
                    scrollbarVisible ? "pointer-events-auto" : "pointer-events-none",
                  )}
                />
              </div>
            )}
          </div>
        ) : (
          <div
            ref={stripRef}
            role="tablist"
            aria-label={tabListLabel}
            aria-orientation="horizontal"
            data-slot="browser-tab-bar-strip"
            // Overflow?=No strip (45755:19309): hugs its tabs, but lets them
            // compress from their 164px preferred width down to the 120px floor
            // (min-w-0 + flex-shrink on the tabs) before auto-overflow kicks in.
            // NOT `flex-1`: growing to fill the host would push the Tab Action
            // (`+`) slot to the far-right edge with empty space before it. `shrink`
            // + `min-w-0` lets the strip hug the tabs when there's room (so `+`
            // sits right after the last tab) and only compress them when crowded.
            className="flex h-[40px] min-w-0 shrink items-start gap-[var(--c3-style-spacing-0)]"
          >
            {tabsWithContext}
          </div>
        )}

        {overflow && (
          <div
            data-slot="browser-tab-bar-overflow"
            className={cn(
              "relative flex h-full shrink-0 items-center justify-center overflow-visible px-[var(--c3-style-spacing-4)]",
              // Right Overflow frame: left stroke OUTSIDE (45755:19370) → 1px overlay
              // just past the frame's left edge, taking no layout space.
              "before:pointer-events-none before:absolute before:inset-y-0 before:-left-px before:w-px before:content-['']",
              "before:bg-[var(--c3-style-basic-border-border)]",
            )}
          >
            {overflowButton(1)}
          </div>
        )}

        {showTabAction && (
          // Tab Action slot (45755:19396): p-6, gap-8.
          <div
            data-slot="browser-tab-bar-tab-action"
            className="flex shrink-0 items-center gap-[var(--c3-style-spacing-8)] p-[var(--c3-style-spacing-6)]"
          >
            {tabAction ?? (
              <Button
                variant="ghost"
                appearance="neutral"
                size="icon-sm"
                aria-label="New Tab"
                onClick={onTabAction}
              >
                <Plus />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Overflow Actions slot (45755:4977): full height, p-6, gap-8, centred. */}
      <div
        data-slot="browser-tab-bar-overflow-actions"
        className="flex h-[40px] shrink-0 items-center justify-center gap-[var(--c3-style-spacing-8)] overflow-hidden p-[var(--c3-style-spacing-6)]"
      >
        {overflowActions ?? (
          <Button
            variant="ghost"
            appearance="neutral"
            size="icon-sm"
            aria-label="All Tabs"
            onClick={onOverflowAction}
          >
            <List />
          </Button>
        )}
      </div>
    </div>
  )
}

export { BrowserTabBar, ChatTab, EditorTab }
export type { BrowserTabBarProps, ChatTabProps, EditorTabProps, BrowserTabLoadingState }
