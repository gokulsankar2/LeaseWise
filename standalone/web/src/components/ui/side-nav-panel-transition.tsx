import * as React from "react"

import { cn } from "@/lib/utils"
import { getSideNavIdentity, sameSideNavIdentity } from "./side-nav-panel-identity"

/**
 * SideNavPanelTransition — animates region C when one side nav replaces another
 * (entering an object's nav, the back arrow restoring the app nav, a workflow
 * rail taking over). Wrap the slot that renders the swapped `<SideNavPanel>`.
 *
 * Motion (approved design request, 2026-10-17; reference recording
 * `Sidenavanimation.mov`, no Figma motion spec): the outgoing nav stays mounted
 * on top for one 200ms beat while the incoming nav renders below it.
 *   forward (entering a deeper nav) → outgoing content fades in place, incoming
 *     content fades in sliding 12px from the right.
 *   back (returning to the shallower nav) → outgoing content fades out sliding
 *     12px to the right, incoming content fades in place.
 * Only the panel's CONTENT animates (header / search / tree / footer); the
 * panel surface and its right border stay put, so the rail never flashes.
 * The first render never animates. `prefers-reduced-motion: reduce` swaps
 * instantly. Keyframes and timing live in `side-nav-panel.scss`.
 */
type SideNavPanelTransitionDirection = "auto" | "forward" | "back"

type SideNavPanelTransitionProps = React.ComponentProps<"div"> & {
  /**
   * Identity of the nav being shown. A change plays the transition (compared
   * with `Object.is`, or element-wise for an array). Use the view name
   * (`"app"` / `"object"`) or the object id. Omit to derive it from the
   * child element's type, `key`, `title` and `showBackArrow`.
   */
  viewKey?: unknown
  /**
   * `"auto"` (default) reads the two navs: entering one with a back arrow
   * (`showBackArrow`) is `"forward"`, leaving one for a nav without it is
   * `"back"`, anything else is `"forward"`. Pass `"forward"` / `"back"` to
   * override (e.g. drilling from one object nav into a deeper one and back).
   */
  direction?: SideNavPanelTransitionDirection
  /** The side nav currently shown — normally one `<SideNavPanel>`. */
  children: React.ReactNode
}

/** Matches $c3-motion-duration in side-nav-panel.scss, plus a frame of slack. */
const EXIT_MS = 200 + 32

type ExitingNav = { gen: number; node: React.ReactNode }

function hasBackArrow(layer: Element | null) {
  return Boolean(layer?.querySelector('[data-slot="side-nav-panel"][data-back-arrow]'))
}

function SideNavPanelTransition({
  viewKey,
  direction = "auto",
  className,
  children,
  ...props
}: SideNavPanelTransitionProps) {
  const key = viewKey === undefined ? getSideNavIdentity(children) : viewKey
  // Last rendered nav, kept so a key change can hand it to the exit layer.
  // Adjusted during render (React "storing information from previous renders").
  const [shown, setShown] = React.useState({ key, gen: 0, node: children })
  const [exiting, setExiting] = React.useState<ExitingNav | null>(null)

  let gen = shown.gen
  if (!sameSideNavIdentity(shown.key, key)) {
    gen = shown.gen + 1
    setExiting({ gen: shown.gen, node: shown.node })
    setShown({ key, gen, node: children })
  } else if (shown.node !== children) {
    setShown({ key, gen, node: children })
  }

  const rootRef = React.useRef<HTMLDivElement>(null)

  // Pick the direction before paint so the right keyframes start on frame one.
  // Written straight to the DOM (never rendered by React) to avoid a re-render.
  React.useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || !exiting) return
    let next: Exclude<SideNavPanelTransitionDirection, "auto"> = "forward"
    if (direction !== "auto") {
      next = direction
    } else {
      const leavingBack = hasBackArrow(root.querySelector('[data-slot="side-nav-panel-transition-exit"]'))
      const enteringBack = hasBackArrow(root.querySelector('[data-slot="side-nav-panel-transition-current"]'))
      if (leavingBack && !enteringBack) next = "back"
    }
    root.dataset.direction = next
  }, [exiting, direction])

  // Drop the outgoing nav once its fade has run (instantly under reduced motion).
  React.useEffect(() => {
    if (!exiting) return
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const id = window.setTimeout(() => setExiting(null), reduce ? 0 : EXIT_MS)
    return () => window.clearTimeout(id)
  }, [exiting])

  return (
    <div
      ref={rootRef}
      data-slot="side-nav-panel-transition"
      data-transitioning={exiting ? "" : undefined}
      className={cn("side-nav-panel-transition", className)}
      {...props}
    >
      {/* The outgoing nav keeps its React key (`exiting.gen` = its old `gen`),
          so its instance and state survive the move into the exit layer; the
          incoming nav mounts fresh under the new `gen`. The exit layer is
          absolutely positioned over the incoming nav and clipped to its box. */}
      {exiting ? (
        <div
          key={exiting.gen}
          data-slot="side-nav-panel-transition-exit"
          className="side-nav-panel-transition__layer side-nav-panel-transition__layer--exit"
          aria-hidden
          inert
        >
          {exiting.node}
        </div>
      ) : null}
      <div
        key={gen}
        data-slot="side-nav-panel-transition-current"
        className={cn(
          "side-nav-panel-transition__layer",
          exiting && "side-nav-panel-transition__layer--enter",
        )}
      >
        {children}
      </div>
    </div>
  )
}

export { SideNavPanelTransition }
export type { SideNavPanelTransitionProps, SideNavPanelTransitionDirection }
