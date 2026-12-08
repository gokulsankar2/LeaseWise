/**
 * AiChat — scroll behaviors (hooks).
 *
 * Part of the Ion AiChat family. NOT a public API: these hooks are used only by
 * <AiChat> in ./ai-chat.tsx (registry `ai-chat` → code.parts). Consumers get the
 * behavior through AiChat's props (`stickToBottom`, `autoPinnedMessage`) — never
 * call these directly. Family overview, usage, and rules: ./ai-chat.md.
 *
 * SCROLL OWNERSHIP (user directive 2026-10-10): AiChat does NOT own a scroll
 * container. The HOST it sits in scrolls — the page when the chat is page
 * content, the SidePanel body when it's in a side panel — so the scrollbar is
 * the host's own scrollbar. AiChat grows to its content height (min = the
 * host's viewport), and pins its header (breadcrumbs / sticky section) and
 * footer (pending object + composer) with `position: sticky`. These hooks
 * therefore resolve the NEAREST SCROLLING ANCESTOR (`findScrollParent`) at
 * mount and attach to it; `scrollRef` holds that ancestor, not an AiChat node.
 *
 * Contains (each owns ONE behavior; all share AiChat's refs — the host scroll
 * container and the inner thread wrapper):
 *   useAutoPinnedMessage — Cursor-style pinned prompt (`autoPinnedMessage`).
 *   useEdgeFade          — 24px top/bottom edge fades (Figma Cover 45781:28875), scroll-static overlays.
 *   useStickToBottom     — follow streaming content while parked (`stickToBottom`).
 *
 * Call order in AiChat matters only for effect order and is preserved:
 * useAutoPinnedMessage → useEdgeFade → useStickToBottom.
 * Behavior is locked by src/components/Storybook/AiChat.behavior.stories.tsx.
 */
import * as React from "react"

type ElRef = React.RefObject<HTMLElement | null>

const BOTTOM_THRESHOLD = 24 // px slack: "close enough" counts as at-bottom.

// ── Host scroll container helpers ───────────────────────────────────────

/** The nearest ancestor that scrolls vertically (overflow-y auto/scroll/overlay),
 *  else the document's scrolling element (the page itself scrolls). */
export function findScrollParent(node: HTMLElement | null): HTMLElement | null {
  if (!node) return null
  for (let el = node.parentElement; el; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el)
    if (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") {
      return el
    }
  }
  return (document.scrollingElement as HTMLElement | null) ?? null
}

const isDocumentScroller = (el: HTMLElement) => el === document.scrollingElement

/** Where the scroller's scroll / input events fire (the window for the page). */
export function scrollEventTarget(el: HTMLElement): HTMLElement | Window {
  return isDocumentScroller(el) ? window : el
}

/** The scroller's visible viewport, in client (viewport) coordinates. */
export function viewportBounds(el: HTMLElement): { top: number; bottom: number } {
  if (isDocumentScroller(el)) return { top: 0, bottom: window.innerHeight }
  const r = el.getBoundingClientRect()
  const top = r.top + el.clientTop
  return { top, bottom: top + el.clientHeight }
}

/** A hidden (display:none) AiChat — e.g. the main chat while a subagent log is
 *  open — shares the host scroller with the visible one; it must not drive it. */
const isRendered = (el: HTMLElement | null) => !!el && el.getClientRects().length > 0

// ── Auto pinned message (autoPinnedMessage) — Cursor-style, NATIVE sticky ──
// The user prompt of the turn you're viewing stays in view at the top of the
// thread, then the NEXT turn's prompt pushes it off as that turn scrolls up —
// exactly like Cursor. This is done with pure CSS `position: sticky` (NOT a
// floating bar that mounts/unmounts), so there is NO content jump and NO swap:
// the browser handles the pin + the hand-off natively and smoothly. Sticky
// resolves against the HOST scroller (see "SCROLL OWNERSHIP" above).
//
// AiChat groups each turn (a `data-sticky-origin` message + the responses that
// follow it, up to the next origin) into a `[data-sticky-turn]` wrapper, and
// marks the prompt header inside it `[data-sticky-pin]` with `position: sticky`.
// Because each header's containing block is its own turn wrapper, a header
// sticks only WHILE its turn is on screen and releases the instant the turn
// scrolls past — and consecutive sticky headers hand off automatically.
//
// This hook only tracks the STUCK state (so the pinned header can restyle while
// it's pinned). Each turn carries a zero-height top sentinel (above the header)
// and bottom sentinel (after the turn): the header is pinned while the top
// sentinel has scrolled above the pin line but the bottom sentinel has NOT.
// Toggled via an IntersectionObserver — no scrollTop manipulation, no jump.
export function useAutoPinnedMessage({
  scrollRef,
  contentRef,
  autoPinnedMessage,
  isEmpty,
  children,
}: {
  scrollRef: ElRef
  contentRef: ElRef
  autoPinnedMessage: boolean
  isEmpty: boolean
  /** AiChat's thread children — re-subscribes the observer when they change. */
  children: React.ReactNode
}) {
  React.useEffect(() => {
    if (!autoPinnedMessage || isEmpty) return
    const root = scrollRef.current
    const content = contentRef.current
    if (!root || !content) return

    const topSentinels = Array.from(
      content.querySelectorAll<HTMLElement>('[data-sticky-sentinel="top"]'),
    )
    if (topSentinels.length === 0) return

    // The pinned header rests 16px below the viewport top (CSS `top: 16px`), so
    // the "pinned" boundary is 16px down from the scroller's top edge. "Stuck"
    // means the sentinel has scrolled CLEARLY above that line (-0.5 tolerance:
    // at rest the first sentinel sits exactly ON the line and must read as NOT
    // stuck).
    const PIN_TOP = 16
    const aboveTop = (el: HTMLElement) =>
      el.getBoundingClientRect().top < viewportBounds(root).top + PIN_TOP - 0.5
    const sync = (turn: HTMLElement) => {
      const header = turn.querySelector<HTMLElement>("[data-sticky-pin]")
      const top = turn.querySelector<HTMLElement>('[data-sticky-sentinel="top"]')
      const bottom = turn.querySelector<HTMLElement>('[data-sticky-sentinel="bottom"]')
      if (!header || !top || !bottom) return
      header.toggleAttribute("data-stuck", aboveTop(top) && !aboveTop(bottom))
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const turn = (entry.target as HTMLElement).parentElement
          if (turn) sync(turn)
        }
      },
      {
        root: isDocumentScroller(root) ? null : root,
        threshold: [0],
        rootMargin: `-${PIN_TOP}px 0px 0px 0px`,
      },
    )
    content
      .querySelectorAll<HTMLElement>("[data-sticky-sentinel]")
      .forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [autoPinnedMessage, isEmpty, children, scrollRef, contentRef])
}

// ── Edge fade (Figma Cover mask 45781:28875 → "Top Cover" 45781:28876/28878)
// A soft 24px fade where the thread meets the edge of its VISIBLE window, so the
// chat log dissolves (rather than hard-clips). Figma's Top Cover is a 24px
// linear gradient fill basic-bg-primary 100% → 5% laid OVER the thread; code
// paints exactly that: two gradient overlays (`[data-slot=ai-chat-fade]`),
// one hanging below the sticky header, one above the sticky footer, filled
// with the host's surface colour (`--ai-chat-surface`, read from the first
// opaque ancestor background so it matches any solid host: page #fafafa,
// panel white, dark mode).
//
// PERFORMANCE — why overlays, never a mask on the thread (2026-10-17): the
// thread scrolls, so a mask that stays put in the viewport has to be moved
// in the thread's coordinates on EVERY scroll event. Any per-scroll mask
// change (mask-image or mask-position) makes Chromium re-raster the whole
// thread every frame — measured on a 4-turn chat: 1,670 raster tasks /
// 650ms for 50 wheel ticks vs 170 / 15ms with no mask, and scrolling felt
// laggy. The overlays ride the sticky header/footer, so they never change
// while scrolling and the browser scrolls on the compositor. Scroll handling
// here only READS layout and writes the DOM only when an edge turns on or
// off. The header and footer carry the same surface fill, so the thread
// never shows through behind them (the mask's alpha 0 used to do that).
//
// Each edge fades ONLY while there's hidden content past it (`data-fade-top`
// / `data-fade-bottom` on the thread; the matching overlay is shown).
//
// Also publishes the host viewport height as `--ai-chat-viewport-h` on the
// AiChat root (the pending slot caps itself at 60% of it), on resize only.
export function useEdgeFade({
  scrollRef,
  rootRef,
  contentRef,
  headerRef,
  footerRef,
  isEmpty,
  children,
}: {
  scrollRef: ElRef
  rootRef: ElRef
  contentRef: ElRef
  headerRef: ElRef
  footerRef: ElRef
  isEmpty: boolean
  /** AiChat's thread children — re-subscribes the observer when they change. */
  children: React.ReactNode
}) {
  React.useEffect(() => {
    if (isEmpty) return
    const scroller = scrollRef.current
    const content = contentRef.current
    const root = rootRef.current
    if (!scroller || !content || !root) return
    const fadeTopEl = root.querySelector<HTMLElement>('[data-slot="ai-chat-fade"][data-edge="top"]')
    const fadeBottomEl = root.querySelector<HTMLElement>('[data-slot="ai-chat-fade"][data-edge="bottom"]')

    // Write only on change: an unchanged scroll frame touches nothing.
    let shown = { top: false, bottom: false }
    const show = (top: boolean, bottom: boolean) => {
      if (top === shown.top && bottom === shown.bottom) return
      shown = { top, bottom }
      content.toggleAttribute("data-fade-top", top)
      content.toggleAttribute("data-fade-bottom", bottom)
      if (fadeTopEl) fadeTopEl.hidden = !top
      if (fadeBottomEl) fadeBottomEl.hidden = !bottom
    }

    // The host's surface colour for the overlays + header/footer fill: the
    // first ancestor (from the scroller up) with an opaque background.
    let surface = ""
    const syncSurface = () => {
      let color = ""
      for (let el: HTMLElement | null = scroller; el; el = el.parentElement) {
        const bg = getComputedStyle(el).backgroundColor
        if (bg && bg !== "transparent" && !/^rgba\(.*,\s*0\)$/.test(bg)) {
          color = bg
          break
        }
      }
      if (color === surface) return
      surface = color
      if (color) root.style.setProperty("--ai-chat-surface", color)
      else root.style.removeProperty("--ai-chat-surface")
    }

    let viewportH = -1
    const measure = () => {
      if (!isRendered(content)) return
      const vp = viewportBounds(scroller)
      const header = headerRef.current?.getBoundingClientRect()
      const footer = footerRef.current?.getBoundingClientRect()
      const winTop = Math.max(vp.top, header ? header.bottom : -Infinity)
      const winBottom = Math.min(vp.bottom, footer ? footer.top : Infinity)
      const r = content.getBoundingClientRect()
      show(r.top < winTop - 1, r.bottom > winBottom + 1)
      return vp
    }
    const onResize = () => {
      const vp = measure()
      if (!vp) return
      const h = vp.bottom - vp.top
      if (h !== viewportH) {
        viewportH = h
        root.style.setProperty("--ai-chat-viewport-h", `${h}px`)
      }
    }

    const target = scrollEventTarget(scroller)
    target.addEventListener("scroll", measure, { passive: true })
    // Re-measure on size changes (new message, streaming growth, panel resize,
    // the pending object docking/undocking above the composer).
    const ro = new ResizeObserver(onResize)
    ro.observe(content)
    ro.observe(scroller)
    if (headerRef.current) ro.observe(headerRef.current)
    if (footerRef.current) ro.observe(footerRef.current)
    // Theme switch (`.dark` on <html>) changes the surface colour.
    const themeObserver = new MutationObserver(syncSurface)
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] })
    syncSurface()
    onResize()
    return () => {
      ro.disconnect()
      themeObserver.disconnect()
      target.removeEventListener("scroll", measure)
      show(false, false)
    }
  }, [isEmpty, children, scrollRef, rootRef, contentRef, headerRef, footerRef])
}

// ── Auto-stick-to-bottom (chat scroll) ──────────────────────────────────
// When `stickToBottom` is on, we keep the HOST scroller pinned to the newest
// content as it grows (streaming), but ONLY while the user is at the bottom — if
// they scroll up we disengage and reveal the scroll-to-bottom button. This lives
// in the component (not the caller) so scroll behavior is consistent and the
// caller never drives scrollIntoView by hand.
export function useStickToBottom({
  scrollRef,
  contentRef,
  stickToBottom,
  isEmpty,
}: {
  scrollRef: ElRef
  contentRef: ElRef
  stickToBottom: boolean
  isEmpty: boolean
}) {
  const [atBottom, setAtBottom] = React.useState(true)
  // Latest `atBottom` for the ResizeObserver callback without re-subscribing.
  // Synced in an effect (after commit), deliberately NOT written synchronously:
  // a scroll event that lands in the same frame as content growth (before the
  // RO callback) must not flip the ref to false before the RO can follow.
  const atBottomRef = React.useRef(atBottom)
  React.useEffect(() => {
    atBottomRef.current = atBottom
  }, [atBottom])

  // True while a scroll-to-bottom (the button) is in flight. A smooth scroll's
  // target is fixed at call time, but the real bottom can move mid-flight (the
  // pending object docks, content streams in). While seeking we re-aim at the
  // live bottom on every resize and keep `atBottom` true; seeking ends when the
  // bottom is reached or the user takes over.
  const seekingRef = React.useRef(false)

  const measureAtBottom = () => {
    const el = scrollRef.current
    if (!el) return true
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    // Mid-flight to the bottom: don't flicker the button / disengage following.
    if (seekingRef.current) return true
    return distance <= BOTTOM_THRESHOLD
  }

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    const el = scrollRef.current
    if (!el) return
    seekingRef.current = behavior === "smooth"
    el.scrollTo({ top: el.scrollHeight, behavior })
  }

  // Track whether the user is at the bottom as they scroll the host.
  const onHostScroll = React.useEffectEvent(() => {
    if (stickToBottom && isRendered(contentRef.current)) setAtBottom(measureAtBottom())
  })

  // Re-target an in-flight scroll-to-bottom when the content or scroller
  // resizes, and cancel it as soon as the user scrolls/clicks/keys themselves.
  // Independent of `stickToBottom` (the manual `showScrollToBottom` button uses
  // scrollToBottom too).
  React.useEffect(() => {
    if (isEmpty) return
    const el = scrollRef.current
    const content = contentRef.current
    if (!el || !content) return
    const target = scrollEventTarget(el)
    const retarget = () => {
      if (seekingRef.current) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" })
    }
    const cancel = () => {
      seekingRef.current = false
    }
    const onScroll = () => {
      // Arrived: the seek is done (normal at-bottom tracking takes over).
      if (seekingRef.current && el.scrollHeight - el.scrollTop - el.clientHeight <= 1) {
        seekingRef.current = false
      }
      onHostScroll()
    }
    const ro = new ResizeObserver(retarget)
    ro.observe(content)
    ro.observe(el)
    const opts = { passive: true } as const
    target.addEventListener("scroll", onScroll, opts)
    target.addEventListener("wheel", cancel, opts)
    target.addEventListener("touchstart", cancel, opts)
    target.addEventListener("pointerdown", cancel, opts)
    target.addEventListener("keydown", cancel)
    return () => {
      ro.disconnect()
      target.removeEventListener("scroll", onScroll)
      target.removeEventListener("wheel", cancel)
      target.removeEventListener("touchstart", cancel)
      target.removeEventListener("pointerdown", cancel)
      target.removeEventListener("keydown", cancel)
    }
  }, [isEmpty, scrollRef, contentRef])

  // Keep pinned to the bottom as content grows (streaming / new messages), but
  // only if the user hasn't scrolled up. A ResizeObserver on BOTH the host
  // scroller and the thread catches every height change without the caller
  // firing scroll events. The RO callback fires AFTER layout but BEFORE paint,
  // so we correct scrollTop SYNCHRONOUSLY — in the SAME frame the content grew
  // (deferring to rAF made the bottom-pinned content visibly hop). Writing
  // scrollTop is a scroll, not a resize, so it does not re-trigger the observer.
  React.useEffect(() => {
    if (!stickToBottom) return
    const el = scrollRef.current
    const content = contentRef.current
    if (!el || !content) return
    const onResize = () => {
      // Only follow the content if the user is parked at the bottom — and never
      // from a hidden chat that shares this host scroller.
      if (!atBottomRef.current || !isRendered(content)) return
      el.scrollTop = el.scrollHeight
    }
    const ro = new ResizeObserver(onResize)
    ro.observe(content)
    ro.observe(el)
    // A disclosure (AiChatProcessInstance) toggled by the user anchors its own
    // header in place (see captureScrollAnchor). Stop following the bottom for
    // that resize — otherwise the RO would re-pin and shove the header up — then
    // re-measure once the frame settles.
    const onPreserve = () => {
      if (!isRendered(content)) return
      atBottomRef.current = false
      requestAnimationFrame(() =>
        setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight <= BOTTOM_THRESHOLD),
      )
    }
    el.addEventListener(SCROLL_ANCHOR_EVENT, onPreserve)
    // Initial sync: start parked at the bottom.
    if (isRendered(content)) el.scrollTop = el.scrollHeight
    setAtBottom(true)
    return () => {
      ro.disconnect()
      el.removeEventListener(SCROLL_ANCHOR_EVENT, onPreserve)
    }
    // Re-run when the in-use thread mounts (empty→in-use: contentRef goes from
    // null to the real element).
  }, [stickToBottom, isEmpty, scrollRef, contentRef])

  return { atBottom, setAtBottom, scrollToBottom }
}

// ---------------------------------------------------------------------------
// Scroll anchoring for user-toggled disclosures (AiChatProcessInstance).
// Expanding / collapsing a process must leave its HEADER at the same spot in
// the viewport — the content changes below it, the header doesn't move. Call
// `captureScrollAnchor(header)` right BEFORE the toggle and `restore()` in a
// layout effect AFTER it (same frame, before paint): it finds the nearest
// scrolling ancestor (the host), tells AiChat's stick-to-bottom to stand down
// for this resize (SCROLL_ANCHOR_EVENT), and offsets scrollTop by however far
// the header moved. When a collapse shrinks the content below the scroller's
// max scroll, the browser clamps scrollTop and the header can only move as far
// as that clamp forces — there is no content left to scroll to.
// ---------------------------------------------------------------------------

export const SCROLL_ANCHOR_EVENT = "c3-ai-chat-scroll-anchor"

export function captureScrollAnchor(header: HTMLElement | null) {
  if (!header) return null
  const scroller = findScrollParent(header)
  if (!scroller) return null
  const before = header.getBoundingClientRect().top
  scroller.dispatchEvent(new Event(SCROLL_ANCHOR_EVENT))
  return {
    restore() {
      // Scroll by however far the header moved. NO spacer/padding is ever
      // added: if a collapse leaves too little content to scroll (scrollTop
      // clamps, or a short thread drops to the bottom), the header moves only
      // as far as that clamp forces — never leave blank space under the thread.
      const drift = header.getBoundingClientRect().top - before
      if (drift !== 0) scroller.scrollTop += drift
    },
  }
}
