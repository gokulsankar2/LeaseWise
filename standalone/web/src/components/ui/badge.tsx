import * as React from "react"
import { type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"
import { badgeVariants } from "./badge-variants"
import "./badge.scss"

/**
 * c3 Badge — a single component matching the Figma component grid:
 *   variant:    solid | soft | outline | indicator   (the *visual style*)
 *   size:       sm | md                               (layout — padding only)
 *   shape:      square | round                         (border radius)
 *   appearance: primary | neutral | accent | success | warning | danger | info (+ deco)
 *               (`secondary` is a hidden alias for `neutral`, kept for older callers)
 *
 * `variant="indicator"` is a special mode: a bare 8px dot (no text, icons, or
 * avatar) used standalone or overlaid on a target's top-right corner. All other
 * props except `appearance` are ignored in that mode.
 *
 * Orthogonal options (compose with everything above):
 *   leadingIcon / trailingIcon — 12px inline icon slots (hidden unless provided).
 *     Pass the built `<Spinner size="inherit" tone="inherit" />` for a busy badge.
 *   avatarSrc — small circular leading avatar (hidden unless provided).
 *   onClick   — makes the badge interactive: role=button, focusable, keyboard
 *               activation, hover + focus ring.
 *   onDelete  — renders a trailing close (X) button.
 *
 * Theming (variant × appearance colors, focus ring, hover overlay, indicator dot)
 * lives in badge.scss — see references/scss-bem-convention.md. Tailwind here owns
 * layout, sizing, and typography only. (cva variants live in ./badge-variants.)
 */

type BadgeVariant = "solid" | "soft" | "outline" | "indicator"
type BadgeSize = "sm" | "md"
type BadgeShape = "square" | "round"
/** Decorative colors (the deco-* tokens): for categories that carry no meaning. */
type BadgeDecoColor = "cyan" | "indigo" | "lime" | "orange" | "pink" | "purple" | "rose" | "slate" | "teal"
/**
 * The neutral swatch was called `secondary` until 2026-10-14. `"secondary"` is still
 * accepted (and rendered as `neutral`) so older callers keep working; new code uses
 * `"neutral"`. Badge family only — other components keep their own names.
 */
type LegacyBadgeAppearance = "secondary"

/** Map the legacy `secondary` name onto `neutral`. */
function normalizeAppearance<T extends string>(a: T | LegacyBadgeAppearance): Exclude<T, LegacyBadgeAppearance> | "neutral" {
  return (a === "secondary" ? "neutral" : a) as Exclude<T, LegacyBadgeAppearance> | "neutral"
}

type BadgeAppearance =
  | "primary"
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | BadgeDecoColor

type BadgeProps = Omit<React.ComponentProps<"span">, "onClick"> &
  VariantProps<typeof badgeVariants> & {
    variant?: BadgeVariant
    appearance?: BadgeAppearance | LegacyBadgeAppearance
    asChild?: boolean
    /** 12px inline icon at the start. Pass `<Spinner size="inherit" tone="inherit" />` for a busy badge. */
    leadingIcon?: React.ReactNode
    /** 12px inline icon at the end. */
    trailingIcon?: React.ReactNode
    /** Image src for a small circular leading avatar. */
    avatarSrc?: string
    /** When set, the badge becomes interactive (button semantics + focus ring). */
    onClick?: () => void
    /** When set, renders a trailing close (X) button that calls this on click. */
    onDelete?: () => void
  }

// React 19: ref flows through React.ComponentProps<"span"> + spread — no forwardRef needed.
function Badge({
  className,
  variant,
  appearance,
  size,
  shape,
  asChild = false,
  leadingIcon,
  trailingIcon,
  avatarSrc,
  onClick,
  onDelete,
  children,
  ...props
}: BadgeProps) {
  const resolvedVariant: BadgeVariant = variant ?? "solid"
  const resolvedAppearance: BadgeAppearance = normalizeAppearance(appearance ?? "primary")

  // --- Indicator: bare 8px dot, ignores children/icons/avatar/size/shape. -----
  if (resolvedVariant === "indicator") {
    return (
      <span
        data-slot="badge"
        data-variant="indicator"
        data-appearance={resolvedAppearance}
        className={cn(
          "badge-indicator",
          `badge-indicator--appearance-${resolvedAppearance}`,
          "inline-block size-2 shrink-0 rounded-[var(--c3-style-border-radius-rounded)]",
          className,
        )}
        {...props}
      />
    )
  }

  const Comp = asChild ? Slot.Root : "span"
  const interactive = typeof onClick === "function"

  const handleKeyDown = interactive
    ? (e: React.KeyboardEvent<HTMLSpanElement>) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick?.()
        }
      }
    : undefined

  // asChild renders the consumer's element via Slot, which requires a single child —
  // skip the slots in that mode and let the consumer compose their own content.
  const content = asChild ? (
    children
  ) : (
    <>
      {avatarSrc ? (
        <img
          alt=""
          src={avatarSrc}
          className="badge__avatar size-3 shrink-0 rounded-[var(--c3-style-border-radius-rounded)] object-cover"
        />
      ) : null}
      {leadingIcon ? (
        <span
          data-icon="inline-start"
          aria-hidden="true"
          className="badge__icon badge__icon--start inline-flex"
        >
          {leadingIcon}
        </span>
      ) : null}
      {children}
      {trailingIcon ? (
        <span
          data-icon="inline-end"
          aria-hidden="true"
          className="badge__icon badge__icon--end inline-flex"
        >
          {trailingIcon}
        </span>
      ) : null}
      {onDelete ? (
        <button
          type="button"
          aria-label="Remove"
          // stop the click from also triggering an interactive badge's onClick
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="badge__close inline-flex size-3 shrink-0 items-center justify-center"
        >
          <X className="size-3" />
        </button>
      ) : null}
    </>
  )

  return (
    <Comp
      data-slot="badge"
      data-variant={resolvedVariant}
      data-appearance={resolvedAppearance}
      data-size={size ?? "sm"}
      data-shape={shape ?? "square"}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? () => onClick?.() : undefined}
      onKeyDown={handleKeyDown}
      className={cn(
        "badge",
        `badge--${resolvedVariant}`,
        `badge--appearance-${resolvedAppearance}`,
        interactive && "badge--interactive cursor-pointer",
        badgeVariants({ size, shape }),
        className,
      )}
      {...props}
    >
      {content}
    </Comp>
  )
}

/**
 * c3 NumberBadge — a small circular numeric counter (Figma "Number Badge").
 *   size: sm (15px) | md (19px)
 *   type: filled  — solid appearance fill + inverse text
 *         inverse — soft appearance fill + appearance text
 *   appearance: default | primary | accent | info | success | warning | danger
 *
 * Distinct from <Badge>: fixed-size round pill for counts/notification numbers,
 * used inline or overlaid on a target. Theming lives in badge.scss.
 */
type NumberBadgeType = "filled" | "inverse"
type NumberBadgeSize = "sm" | "md"
type NumberBadgeAppearance =
  | "default"
  | "primary"
  | "accent"
  | "info"
  | "success"
  | "warning"
  | "danger"

type NumberBadgeProps = React.ComponentProps<"span"> & {
  appearance?: NumberBadgeAppearance
  size?: NumberBadgeSize
  type?: NumberBadgeType
}

function NumberBadge({
  className,
  appearance = "default",
  size = "md",
  type = "filled",
  children,
  ...props
}: NumberBadgeProps) {
  return (
    <span
      data-slot="number-badge"
      data-appearance={appearance}
      data-size={size}
      data-type={type}
      className={cn(
        "number-badge",
        `number-badge--${type}`,
        `number-badge--appearance-${appearance}`,
        "inline-flex shrink-0 items-center justify-center rounded-[var(--c3-style-border-radius-rounded)]",
        "font-sans text-c3-regular-label-l4 whitespace-nowrap select-none tabular-nums",
        size === "sm"
          ? "min-h-[15px] min-w-[15px] px-[var(--c3-style-spacing-4)] py-[var(--c3-style-spacing-2)]"
          : "min-h-[19px] min-w-[19px] px-[var(--c3-style-spacing-6)] py-[var(--c3-style-spacing-4)]",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}

/** Appearance set shared by DotBadge + DotOutlineBadge (Figma "Style" axis, md/Round only). */
type DotBadgeAppearance =
  | "primary"
  | "neutral"
  | "accent"
  | "info"
  | "success"
  | "warning"
  | "danger"

/**
 * c3 DotBadge — Figma "Dot Badge": a bare status label (no fill, no border, no
 * padding) = leading 8px appearance-colored dot + label. The label is always
 * `fg-primary`; only the dot is appearance-colored. Per-appearance dot colors and
 * layout live in badge.scss. Optional leading icon after the dot.
 */
type DotBadgeProps = React.ComponentProps<"span"> & {
  appearance?: DotBadgeAppearance | LegacyBadgeAppearance
  /** 12px inline icon after the dot (Figma optional leftIcon slot). */
  leadingIcon?: React.ReactNode
}

function DotBadge({
  className,
  appearance: appearanceProp = "primary",
  leadingIcon,
  children,
  ...props
}: DotBadgeProps) {
  const appearance = normalizeAppearance(appearanceProp)
  return (
    <span
      data-slot="dot-badge"
      data-appearance={appearance}
      className={cn(
        "dot-badge",
        `dot-badge--appearance-${appearance}`,
        "inline-flex shrink-0 items-center gap-[var(--c3-style-spacing-6)]",
        "rounded-[var(--c3-style-border-radius-rounded)]",
        "font-sans text-c3-regular-label-l3 whitespace-nowrap select-none",
        className,
      )}
      {...props}
    >
      <span className="dot-badge__dot shrink-0" aria-hidden="true" />
      {leadingIcon ? (
        <span className="dot-badge__icon inline-flex shrink-0" aria-hidden="true">
          {leadingIcon}
        </span>
      ) : null}
      {children}
    </span>
  )
}

/**
 * c3 DotOutlineBadge — Figma "Dot Outline Badge": a compact pill (px6/py2, gap2,
 * 1px border) = leading 8px dot + label, with optional avatar and closable (X).
 * Fill, border, label, and dot colors are INDEPENDENT per appearance (Figma is
 * inconsistent across styles) — see badge.scss for the exact per-appearance tokens.
 */
type DotOutlineBadgeProps = Omit<React.ComponentProps<"span">, "onClick"> & {
  appearance?: DotBadgeAppearance | LegacyBadgeAppearance
  /** Small circular leading avatar (Figma optional avatar slot). */
  avatarSrc?: string
  /** Renders a trailing close (X) button (Figma optional closable slot). */
  onDelete?: () => void
  /** Figma "Disabled" state: 50% opacity, non-interactive. */
  disabled?: boolean
}

function DotOutlineBadge({
  className,
  appearance: appearanceProp = "primary",
  avatarSrc,
  onDelete,
  disabled = false,
  children,
  ...props
}: DotOutlineBadgeProps) {
  const appearance = normalizeAppearance(appearanceProp)
  return (
    <span
      data-slot="dot-outline-badge"
      data-appearance={appearance}
      aria-disabled={disabled || undefined}
      className={cn(
        "dot-outline-badge",
        `dot-outline-badge--appearance-${appearance}`,
        "inline-flex shrink-0 items-center gap-[var(--c3-style-spacing-2)]",
        "px-[var(--c3-style-spacing-6)] py-[var(--c3-style-spacing-2)]",
        "rounded-[var(--c3-style-border-radius-rounded)]",
        "font-sans text-c3-regular-label-l3 whitespace-nowrap select-none",
        className,
      )}
      {...props}
    >
      <span className="dot-outline-badge__dot shrink-0" aria-hidden="true" />
      {avatarSrc ? (
        <img
          alt=""
          src={avatarSrc}
          className="dot-outline-badge__avatar size-3 shrink-0 rounded-[var(--c3-style-border-radius-rounded)] object-cover"
        />
      ) : null}
      {children}
      {onDelete ? (
        <button
          type="button"
          aria-label="Remove"
          // The host's aria-disabled + pointer-events: none do not reach a
          // focusable child, so disable the button itself (keyboard/AT too).
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation()
            if (!disabled) onDelete()
          }}
          className="dot-outline-badge__close inline-flex size-3 shrink-0 items-center justify-center"
        >
          <X className="size-3" />
        </button>
      ) : null}
    </span>
  )
}

/**
 * c3 Indicator — a bare 8px dot for "unread" or "something new", standalone or on
 * the corner of an icon / tab / avatar. Figma "Indicator" 323-390 (Type = Success,
 * Danger, Warning, Primary, Secondary, Accent; code adds info). No label, no states.
 *
 * Its own component (2026-10-13): it does a different job from Badge (no label,
 * sits ON another element). `<Badge variant="indicator">` still renders the same
 * dot for existing callers; new code uses `<Indicator>`. Styling: `.badge-indicator`
 * in badge.scss.
 *
 *   <span className="relative inline-flex">
 *     <Bell />
 *     <Indicator appearance="danger" className="absolute -right-0.5 -top-0.5" />
 *   </span>
 */
type IndicatorAppearance = "primary" | "neutral" | "accent" | "info" | "success" | "warning" | "danger"

type IndicatorProps = React.ComponentProps<"span"> & {
  appearance?: IndicatorAppearance | LegacyBadgeAppearance
}

function Indicator({ className, appearance: appearanceProp = "accent", ...props }: IndicatorProps) {
  const appearance = normalizeAppearance(appearanceProp)
  return (
    <span
      data-slot="indicator"
      data-appearance={appearance}
      className={cn(
        "badge-indicator",
        `badge-indicator--appearance-${appearance}`,
        "inline-block size-2 shrink-0 rounded-[var(--c3-style-border-radius-rounded)]",
        className,
      )}
      {...props}
    />
  )
}

export { Badge, NumberBadge, DotBadge, DotOutlineBadge, Indicator }
export type {
  BadgeVariant,
  BadgeSize,
  BadgeShape,
  BadgeAppearance,
  BadgeDecoColor,
  IndicatorAppearance,
  IndicatorProps,
  NumberBadgeType,
  NumberBadgeSize,
  NumberBadgeAppearance,
  DotBadgeAppearance,
}
