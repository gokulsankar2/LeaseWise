import * as React from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { NotificationContent, type NotificationCardProps } from "./notification-card"
import { notificationCardSurface } from "./notification-surface"

/* =============================================================================
   Notification stack — NotificationStack (+ its private stacked card).
   Part of the Notification family; see notification.tsx for the family map and
   import every piece from "@/components/ui/notification".
   ============================================================================= */

/* -----------------------------------------------------------------------------
   NotificationStack — a basic card stack of notifications. The resting look
   follows Figma Notification Stack 46492-3798 (a front card with smaller cards
   peeking out below it) plus the hover-revealed stack Actions row 46492-3803.

   Pass the pending notifications as `items`, NEWEST FIRST. The stack owns all of
   the motion (code-side; the Figma set draws no motion — user directive
   2026-10-08):
     • Arrive  — a new item at index 0 drops in at the top while every existing
                 card is pushed one depth down the stack. Plays on every arrival.
     • Recede  — only the top 3 cards show. Each depth is 10% smaller than the one
                 above it (1 → 0.9 → 0.81) and more faded (1 → 0.88 → 0.7). A 4th
                 card waits invisible at depth 3 so it can fade in when the stack
                 moves up.
     • Dismiss — the top card fades out in place while the second card and the
                 rest of the stack move up one depth. The second card grows to its
                 own height and reveals its content as it becomes the new top.
   Every card is a real card (the NotificationCard surface). Cards behind the
   front take the front card's height and hide their content, so only a clean
   edge peeks out below it.

   Removing an item from `items` by any means (the X, Dismiss All, auto-dismiss,
   or parent logic) plays its exit; the stack keeps the card mounted until the
   exit finishes. All motion is disabled under prefers-reduced-motion.

   Auto-dismiss (user directive, 2026-10-08): the top card clears itself after
   `autoDismissMs` (7s default) UNLESS it requires user action (`requiresAction`,
   defaulting to "has an inline `actions` group"). Only arms when `onDismiss` is
   passed; pauses while the stack is hovered/focused and restarts per top card.
   --------------------------------------------------------------------------- */

type NotificationStackItem = Pick<
  NotificationCardProps,
  "title" | "body" | "timestamp" | "icon" | "avatarSrc" | "actions" | "unread" | "bodyLines"
> & {
  /** Stable unique id. Keys the card so its motion follows it through the stack. */
  id: string
  /** Keep the card until the user acts (no auto-dismiss). Defaults to `actions != null`. */
  requiresAction?: boolean
}

type NotificationStackProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Pending notifications, NEWEST FIRST. `items[0]` is the top card. */
  items: NotificationStackItem[]
  /** The top card's X (and auto-dismiss). Remove the item from `items` in response. */
  onDismiss?: (id: string) => void
  /**
   * The stack-level "Dismiss All" / "View all Notifications" Actions row (Figma
   * `Actions` 46492-3803) that reveals on hover below the stacked cards. Shown
   * whenever either handler is passed.
   */
  onDismissAll?: () => void
  /** "View all Notifications" handler for the stack-level Actions row. */
  onViewAll?: () => void
  /** Count shown in "Dismiss All (N)". Defaults to `items.length` (omitted when 1). */
  dismissAllCount?: number
  /** Auto-dismiss timeout in ms for cards that don't require action. Default 7000. `0` disables. */
  autoDismissMs?: number
}

// Motion values — code-side, not a Figma spec.
const STACK_MOTION_MS = 420 // push down / move up / height morph
const STACK_EXIT_MS = 240 // top card fading out on dismiss
const STACK_EASE = "cubic-bezier(0.22, 1, 0.36, 1)" // soft ease-out, no overshoot
const STACK_AUTO_DISMISS_MS = 7000

// Depth geometry — Figma Notification Stack 46492:3797 (Number of Notifications=3+),
// read from its three _Notification Card instances (all opacity 1, scale 1):
//   depth 0  Type=Idle           46491:9711  x24 y24  400 × 164
//   depth 1  Type=1 Card Behind  46492:3341  x32 y38  384 × 160.16
//   depth 2  Type=2 cards behind 46492:3393  x40 y52  368 × 155.32
// So each depth is a real, narrower box (8px in per side), its top 14px lower,
// its bottom 10.16 / 19.32px below the top card's. Not a CSS scale, no fade.
// Depth 3 is the code's invisible waiting slot (no Figma layer): it sits on
// depth 2's box at opacity 0 so a card fades in from behind the deck.
const STACK_VISIBLE = 3
const STACK_INSET_X = [0, 8, 16, 16] as const // px in from each side (400 → 384 → 368)
const STACK_TOP = [0, 14, 28, 28] as const // top edge below the top card's top (px)
const STACK_PEEK = [0, 10.16, 19.32, 19.32] as const // bottom edge below the top card's bottom (px)
const STACK_OPACITY = [1, 1, 1, 0] as const
// Hover Actions row top, below the top card's bottom, per visible count:
// 46532:28629 y196 / 46532:28072 y205 / 46492:3799 y213, top card bottom y188.
const STACK_ACTIONS_OFFSET = [8, 17, 25] as const
const STACK_CARD_WIDTH = 400
type StackDepth = 0 | 1 | 2 | 3

// Box for a card at `depth` behind a top card of `frontHeight`. Emitted as
// left / width / translate / height so the transition list can name them.
function stackDepthBox(depth: StackDepth, frontHeight: number) {
  const inset = STACK_INSET_X[depth]
  return {
    left: inset,
    width: STACK_CARD_WIDTH - 2 * inset,
    translate: `0 ${STACK_TOP[depth]}px`,
    scale: "1",
    height: depth === 0 ? undefined : frontHeight + STACK_PEEK[depth] - STACK_TOP[depth],
  }
}

type NotificationStackCardProps = {
  item: NotificationStackItem
  depth: StackDepth
  /** This card's own measured height (border-box). */
  naturalHeight: number | undefined
  /** The current top card's measured height (behind cards adopt it). */
  frontHeight: number | undefined
  exiting: boolean
  /** Drop in from above on mount (a newly arrived top card). */
  animateIn: boolean
  onMeasure: (id: string, height: number) => void
  onDismiss: (id: string) => void
  onExited: (id: string) => void
}

function NotificationStackCard({
  item,
  depth,
  naturalHeight,
  frontHeight,
  exiting,
  animateIn,
  onMeasure,
  onDismiss,
  onExited,
}: NotificationStackCardProps) {
  const contentRef = React.useRef<HTMLDivElement>(null)
  const [entered, setEntered] = React.useState(!animateIn)

  // Measure the card's natural height off its content (unaffected by the
  // card's explicit height + overflow clip). The surface's stroke is an inset
  // outline (Figma INSIDE stroke), so it adds no height.
  React.useLayoutEffect(() => {
    const el = contentRef.current
    if (!el) return
    const measure = () => onMeasure(item.id, el.offsetHeight)
    measure()
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [item.id, onMeasure])

  // Arrival: paint the "above, transparent" start state, then flip to the resting
  // state two frames later so the transition has a real starting point.
  React.useEffect(() => {
    if (entered) return
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setEntered(true))
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [entered])

  // Exit: unmount once the fade has run.
  React.useEffect(() => {
    if (!exiting) return
    const t = window.setTimeout(() => onExited(item.id), STACK_EXIT_MS)
    return () => window.clearTimeout(t)
  }, [exiting, item.id, onExited])

  const isTop = depth === 0 && !exiting
  const h = frontHeight ?? naturalHeight ?? 0

  let motion: React.CSSProperties
  if (exiting && depth === 0) {
    // The dismissed top card fades out in place, easing up a touch.
    motion = { ...stackDepthBox(0, h), height: undefined, translate: "0 -8px", scale: "0.97", opacity: 0 }
  } else if (exiting) {
    motion = { ...stackDepthBox(depth, h), opacity: 0 }
  } else if (!entered) {
    // A new card starts just above the top slot, transparent.
    motion = { ...stackDepthBox(0, h), translate: "0 -24px", opacity: 0 }
  } else {
    motion = { ...stackDepthBox(depth, h), opacity: STACK_OPACITY[depth] }
  }

  const transition = exiting
    ? `opacity ${STACK_EXIT_MS}ms ease-out, translate ${STACK_EXIT_MS}ms ${STACK_EASE}, scale ${STACK_EXIT_MS}ms ${STACK_EASE}`
    : ["left", "width", "translate", "opacity", "height"].map((p) => `${p} ${STACK_MOTION_MS}ms ${STACK_EASE}`).join(", ")

  // The top card shows its own height; behind cards take their Figma box off
  // the top card's height (stackDepthBox), regardless of their own content.
  const height = depth === 0 || motion.height === undefined ? naturalHeight : motion.height
  const inset = typeof motion.left === "number" ? motion.left : 0

  return (
    <div
      data-slot="notification-card"
      data-depth={depth}
      data-exiting={exiting || undefined}
      aria-hidden={!isTop || undefined}
      inert={!isTop}
      className={cn(
        notificationCardSurface,
        "absolute top-0 block p-0 font-sans",
        "motion-reduce:transition-none!",
      )}
      style={{
        ...motion,
        height,
        transformOrigin: "top center",
        transition,
        zIndex: exiting && depth === 0 ? 20 : 10 - depth,
        pointerEvents: isTop ? undefined : "none",
      }}
    >
      {/* Content reveals as a card becomes the top card and hides as it recedes.
          It keeps the full 400px width (shifted back by the box's inset) so it
          never reflows while a card widens into the top slot. */}
      <div
        ref={contentRef}
        className="w-[400px] max-w-none p-[var(--c3-style-spacing-16)] motion-reduce:transition-none!"
        style={{
          marginLeft: -inset,
          opacity: depth === 0 ? 1 : 0,
          transition: isTop
            ? `opacity 260ms ease-out 120ms, margin-left ${STACK_MOTION_MS}ms ${STACK_EASE}`
            : `opacity 180ms ease-out, margin-left ${STACK_MOTION_MS}ms ${STACK_EASE}`,
        }}
      >
        <NotificationContent
          title={item.title}
          body={item.body ?? ""}
          bodyLines={item.bodyLines ?? 2}
          timestamp={item.timestamp}
          icon={item.icon}
          avatarSrc={item.avatarSrc}
          actions={item.actions}
          unread={item.unread}
          action={
            <Button
              variant="ghost"
              appearance="neutral"
              size="icon-sm"
              aria-label="Dismiss"
              onClick={() => onDismiss(item.id)}
            >
              <X />
            </Button>
          }
        />
      </div>
    </div>
  )
}

type StackExiting = { item: NotificationStackItem; depth: StackDepth }

function NotificationStack({
  items,
  onDismiss,
  onDismissAll,
  onViewAll,
  dismissAllCount,
  autoDismissMs = STACK_AUTO_DISMISS_MS,
  className,
  ...props
}: NotificationStackProps) {
  // Measured natural height per card id.
  const [heights, setHeights] = React.useState<Record<string, number>>({})
  const handleMeasure = (id: string, height: number) => {
    setHeights((prev) => (prev[id] === height ? prev : { ...prev, [id]: height }))
  }

  // ── Track removals + arrivals by diffing `items` against the previous render.
  // Done during render (React's "adjust state when a prop changes" pattern) so a
  // removed card keeps its DOM node and transitions out instead of vanishing.
  // `order` gives every card a stable render position (newer = later) so React
  // never moves an existing DOM node, which would cut its transition short.
  const [prevItems, setPrevItems] = React.useState(items)
  const [exiting, setExiting] = React.useState<StackExiting[]>([])
  const [freshId, setFreshId] = React.useState<string | null>(null)
  const [order, setOrder] = React.useState(() => {
    const map: Record<string, number> = {}
    items.forEach((it, i) => (map[it.id] = items.length - i))
    return { map, next: items.length + 1 }
  })

  if (items !== prevItems) {
    const nextIds = new Set(items.map((i) => i.id))
    const prevIds = new Set(prevItems.map((i) => i.id))
    const removed: StackExiting[] = []
    prevItems.slice(0, STACK_VISIBLE + 1).forEach((item, index) => {
      if (!nextIds.has(item.id)) removed.push({ item, depth: Math.min(index, 3) as StackDepth })
    })
    setExiting((cur) => [
      ...cur.filter((e) => !nextIds.has(e.item.id)),
      ...removed.filter((r) => !cur.some((c) => c.item.id === r.item.id)),
    ])
    setFreshId(items[0] && !prevIds.has(items[0].id) ? items[0].id : null)
    const added = items.filter((i) => !(i.id in order.map))
    if (added.length) {
      const map = { ...order.map }
      let next = order.next
      for (let i = added.length - 1; i >= 0; i--) map[added[i].id] = next++
      setOrder({ map, next })
    }
    setPrevItems(items)
  }

  const handleExited = (id: string) => {
    setExiting((cur) => cur.filter((e) => e.item.id !== id))
  }

  // Latest onDismiss, read by stable callbacks/timers so a parent re-render
  // doesn't restart the auto-dismiss window.
  const onDismissRef = React.useRef(onDismiss)
  React.useLayoutEffect(() => {
    onDismissRef.current = onDismiss
  })
  const handleDismiss = (id: string) => onDismissRef.current?.(id)

  // ── Auto-dismiss the top card (paused while hovered / focused).
  const front = items[0]
  const frontId = front?.id
  const frontNeedsAction = front ? (front.requiresAction ?? front.actions != null) : true
  const [paused, setPaused] = React.useState(false)
  const canDismiss = typeof onDismiss === "function"
  React.useEffect(() => {
    if (!frontId || frontNeedsAction || !canDismiss || autoDismissMs <= 0 || paused) return
    const t = window.setTimeout(() => onDismissRef.current?.(frontId), autoDismissMs)
    return () => window.clearTimeout(t)
  }, [frontId, frontNeedsAction, canDismiss, autoDismissMs, paused])

  if (items.length === 0 && exiting.length === 0) return null

  const frontHeight = frontId ? heights[frontId] : undefined
  const visibleCount = Math.min(items.length, STACK_VISIBLE)

  // Live cards (top 3 + the waiting 4th) plus any cards still fading out,
  // rendered in stable `order` so DOM nodes never move.
  const cards = [
    ...items.slice(0, STACK_VISIBLE + 1).map((item, index) => ({
      item,
      depth: index as StackDepth,
      exiting: false,
    })),
    ...exiting.map((e) => ({ ...e, exiting: true })),
  ].sort((a, b) => (order.map[a.item.id] ?? 0) - (order.map[b.item.id] ?? 0))

  const hasActions = typeof onDismissAll === "function" || typeof onViewAll === "function"
  const resolvedDismissCount = dismissAllCount ?? (items.length > 1 ? items.length : undefined)
  // Figma copy per Number of Notifications: 1 → "Dismiss" (46532:28633),
  // 2 → "Dismiss All (2)" (46532:28077), 3+ → "Dismiss All (N)" (46492:3804).
  const dismissAllLabel =
    resolvedDismissCount !== undefined ? `Dismiss All (${resolvedDismissCount})` : "Dismiss"

  return (
    <div
      data-slot="notification-stack"
      data-count={items.length}
      className={cn("group/stack w-[400px]", className)}
      {...props}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        // Resume only when focus truly leaves the stack.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false)
      }}
    >
      {/* The deck — as tall as the top card; morphs as the top card changes. */}
      <div
        className="relative w-[400px] motion-reduce:transition-none!"
        style={{
          height: items.length ? frontHeight : 0,
          transition: `height ${STACK_MOTION_MS}ms ${STACK_EASE}`,
        }}
      >
        {cards.map(({ item, depth, exiting: isExiting }) => (
          <NotificationStackCard
            key={item.id}
            item={item}
            depth={depth}
            naturalHeight={heights[item.id]}
            frontHeight={frontHeight ?? heights[item.id]}
            exiting={isExiting}
            animateIn={item.id === freshId}
            onMeasure={handleMeasure}
            onDismiss={handleDismiss}
            onExited={handleExited}
          />
        ))}
      </div>

      {/* Stack-level Actions row — hover-revealed, right-aligned, two Solid
          (neutral) sm Buttons (Figma 46492-3803), 8px below the deepest visible
          card's bottom edge. */}
      {hasActions && items.length > 0 ? (
        <div
          data-slot="notification-stack-actions"
          className={cn(
            "flex items-center justify-end",
            "gap-[var(--c3-style-spacing-8)]",
            "pointer-events-none opacity-0 transition-[opacity,margin] duration-200 motion-reduce:transition-none",
            "group-hover/stack:pointer-events-auto group-hover/stack:opacity-100",
            "group-focus-within/stack:pointer-events-auto group-focus-within/stack:opacity-100",
          )}
          style={{ marginTop: STACK_ACTIONS_OFFSET[Math.max(visibleCount - 1, 0)] }}
        >
          <Button variant="solid" appearance="neutral" size="sm" onClick={onDismissAll}>
            {dismissAllLabel}
          </Button>
          <Button variant="solid" appearance="neutral" size="sm" onClick={onViewAll}>
            View all Notifications
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export { NotificationStack }
export type { NotificationStackProps, NotificationStackItem }
