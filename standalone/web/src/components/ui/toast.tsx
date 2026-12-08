import * as React from "react"
import {
  RefreshCw,
  Info,
  CircleCheck,
  TriangleAlert,
  CircleAlert,
  X,
} from "lucide-react"

import { cn } from "@/lib/utils"

/* =============================================================================
   c3 Toast — a single-line, transient notification surface with a leading
   status icon, a title, and a trailing dismiss (X) button.

   Figma: Toast component set 45746-8554 (C3-Ion-Library---9.x). One axis:
     Type = Primary | Informational | Success | Warning | Danger  → code `type`.

   Every Type shares the SAME surface (overlay bg, 1px border, lg drop-shadow,
   6px radius, 356px width, 44px tall) and the SAME title color (fg-primary) and
   dismiss-icon color (fg-neutral). Types differ ONLY by the leading icon glyph
   and its color:
     primary        RefreshCw     fg-primary  (#0a0a0a)   — node 15784:299136
     informational  Info          fg-info     (#0369a1)   — node 45746:8665
     success        CircleCheck   fg-success  (#15803d)   — node 45746:8555
     warning        TriangleAlert fg-warning  (#b45309)   — node 45746:8622
     danger         CircleAlert   fg-danger   (#b91c1c)   — node 45746:8643

   Not an Alert: Alert (alert.tsx) is a larger, multi-line block with body copy
   and an optional action button. Toast is a single-line, width-locked (356px)
   transient notification.

   The VISUAL surface is grounded 1:1 to the Figma set above (no state/role/timing
   variants exist in Figma — those are behavior, not drawn design). On top of that
   surface this component owns the WCAG 2.2.1-compliant lifecycle behavior that a
   transient notification needs: an optional auto-dismiss `duration`, a timer that
   pauses on hover / keyboard focus / hidden tab, `Escape` to dismiss the focused
   toast, and a `role` of `status` (polite, default) or `alert` (assertive). Portal
   placement and one-at-a-time queueing stay the consumer's responsibility (see
   toast.md → Placement: lower-right, 24px inset, a new toast REPLACES the current
   one — never stack/queue, per Figma 49869-93385).
   ============================================================================= */

type ToastType =
  | "primary"
  | "informational"
  | "success"
  | "warning"
  | "danger"

/** Per-type leading icon glyph + its fg-color token (read from each Type node). */
const TYPE_ICON: Record<ToastType, React.ComponentType<{ className?: string }>> = {
  primary: RefreshCw,
  informational: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
}

const TYPE_ICON_COLOR: Record<ToastType, string> = {
  primary: "text-[var(--c3-style-basic-fg-primary)]",
  informational: "text-[var(--c3-style-basic-fg-info)]",
  success: "text-[var(--c3-style-basic-fg-success)]",
  warning: "text-[var(--c3-style-basic-fg-warning)]",
  danger: "text-[var(--c3-style-basic-fg-danger)]",
}

type ToastProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Figma `Type` axis. Selects the leading icon glyph + its color. Default `primary`. */
  type?: ToastType
  /** The single-line title text (Figma "Title"). */
  title?: React.ReactNode
  /**
   * Override the leading status icon. Defaults to the per-`type` glyph.
   * Pass `null` to omit the icon entirely.
   */
  icon?: React.ReactNode
  /**
   * Dismiss handler for the trailing close (X) button, the auto-dismiss timer,
   * and the `Escape` key. When omitted the close button is still rendered (Figma
   * always draws it) but is a no-op affordance — pass a handler to make dismissal
   * (manual, timed, or keyboard) functional.
   */
  onClose?: () => void
  /**
   * ARIA live-region politeness.
   * - `status` (default) → `role="status"` + `aria-live="polite"`: routine
   *   confirmations announced when the screen reader is idle.
   * - `alert` → `role="alert"` + `aria-live="assertive"`: urgent messages
   *   announced immediately (interrupts). Use sparingly — a toast is still
   *   low-stakes; a message a user must act on belongs in an Alert/Modal.
   */
  role?: "status" | "alert"
  /**
   * Auto-dismiss after this many milliseconds, calling `onClose`. Omit (or `0`)
   * for a persistent toast the user dismisses manually. The timer PAUSES on
   * pointer hover, while keyboard focus is inside the toast, and while the browser
   * tab is hidden; it resumes with the time remaining (not from the start) when the
   * condition clears — satisfying WCAG 2.2.1 (Timing Adjustable) together with the
   * always-present close button. Guidance on choosing a value lives on the Toast
   * docs page (Guidelines → Durations); the component does not clamp it.
   */
  duration?: number
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function Toast({
  className,
  type = "primary",
  title,
  icon,
  onClose,
  role = "status",
  duration,
  children,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: ToastProps) {
  const DefaultIcon = TYPE_ICON[type]
  const showIcon = icon !== null

  // ---- Pausable auto-dismiss timer (WCAG 2.2.1: Timing Adjustable) --------
  // Pauses while hovered, while keyboard focus is inside the toast, and while
  // the browser tab is hidden; resumes with the remaining time when all clear.
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const [tabHidden, setTabHidden] = React.useState(
    typeof document !== "undefined" && document.visibilityState === "hidden",
  )
  const remainingRef = React.useRef<number>(duration ?? 0)
  const startedAtRef = React.useRef<number>(0)
  const onCloseRef = React.useRef(onClose)
  React.useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // Track tab visibility so a hidden tab pauses the timer.
  React.useEffect(() => {
    if (typeof document === "undefined") return
    const onVisibility = () =>
      setTabHidden(document.visibilityState === "hidden")
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [])

  // Reset the remaining time whenever the duration changes (new toast).
  React.useEffect(() => {
    remainingRef.current = duration ?? 0
  }, [duration])

  const paused = hovered || focused || tabHidden
  const active = !!duration && duration > 0 && !!onClose

  React.useEffect(() => {
    if (!active || paused || remainingRef.current <= 0) return
    startedAtRef.current = Date.now()
    const id = window.setTimeout(() => {
      remainingRef.current = 0
      onCloseRef.current?.()
    }, remainingRef.current)
    return () => {
      window.clearTimeout(id)
      // Bank the time already elapsed so resuming continues, not restarts.
      remainingRef.current = Math.max(
        0,
        remainingRef.current - (Date.now() - startedAtRef.current),
      )
    }
  }, [active, paused])

  return (
    <div
      role={role}
      aria-live={role === "alert" ? "assertive" : "polite"}
      aria-atomic="true"
      data-slot="toast"
      data-type={type}
      onMouseEnter={(e) => {
        setHovered(true)
        onMouseEnter?.(e)
      }}
      onMouseLeave={(e) => {
        setHovered(false)
        onMouseLeave?.(e)
      }}
      onFocus={(e) => {
        setFocused(true)
        onFocus?.(e)
      }}
      onBlur={(e) => {
        // Only unpause when focus leaves the toast entirely.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false)
        }
        onBlur?.(e)
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation()
          onClose?.()
        }
        onKeyDown?.(e)
      }}
      className={cn(
        // Surface: overlay bg + 1px border + lg drop-shadow, 6px radius, 356px wide.
        // Explicit 44px height (Figma frame height, border drawn inside via border-box)
        // so the 1px border does not grow the box past the node's 44px.
        "flex h-11 w-[356px] items-center justify-center gap-[var(--c3-style-spacing-8)]",
        "rounded-[var(--c3-style-border-radius-6)]",
        "px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-8)]",
        "bg-[var(--c3-style-basic-bg-overlay)]",
        "border border-[var(--c3-style-basic-border-border)]",
        "shadow-[var(--c3-style-shadow-default-lg)]",
        "font-sans",
        className,
      )}
      {...props}
    >
      {/* Header row: icon + title + right actions, gap 12px. */}
      <div className="flex min-w-0 flex-1 items-center gap-[var(--c3-style-spacing-12)]">
        {showIcon ? (
          <span
            data-slot="toast-icon"
            aria-hidden="true"
            className={cn(
              "flex h-7 shrink-0 items-center [&>svg]:size-4",
              TYPE_ICON_COLOR[type],
            )}
          >
            {icon ?? <DefaultIcon />}
          </span>
        ) : null}

        <div
          data-slot="toast-title"
          className={cn(
            "flex min-w-0 flex-1 items-center py-[var(--c3-style-spacing-6)]",
            "overflow-hidden text-ellipsis whitespace-nowrap",
            "text-c3-bold-body-p3 text-[var(--c3-style-basic-fg-primary)]",
          )}
        >
          {title ?? children}
        </div>

        <div className="flex min-h-7 shrink-0 items-center justify-end gap-[var(--c3-style-spacing-4)]">
          <button
            type="button"
            aria-label="Dismiss"
            data-slot="toast-close"
            onClick={onClose}
            className={cn(
              "inline-flex shrink-0 items-center justify-center overflow-hidden",
              "p-[var(--c3-style-spacing-6)]",
              "rounded-[var(--c3-style-border-radius-4)]",
              "text-[var(--c3-style-basic-fg-neutral)]",
              "hover:bg-[var(--c3-style-basic-bg-hover)]",
              "focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-secondary)]",
              "[&>svg]:size-4",
            )}
          >
            <X />
          </button>
        </div>
      </div>
    </div>
  )
}

export { Toast }
export type { ToastType }
