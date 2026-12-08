import * as React from "react"
import { type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"
import { Badge } from "./badge"
import { Spinner } from "./spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip"
import { buttonVariants } from "./button-variants"

/**
 * c3 Button — shadcn-shaped, styled with Tailwind + C3 tokens (no SCSS).
 *   variant:    solid | soft | outline | ghost   (the *visual style*)
 *   appearance: neutral | accent | danger | success | warning   (the *semantic swatch*)
 *
 * Always pass `variant` + `appearance` explicitly. Defaults (ghost / neutral =
 * tertiary) are a fallback only. Product UI uses solid+accent|danger (primary),
 * outline+neutral|danger (secondary), ghost+neutral|danger (tertiary); `soft` and
 * success/warning exist for parity and component-owned buttons (e.g. Alert).
 *
 * 20 visual combinations (variant × appearance) via cva compoundVariants.
 * Color, the hover/pressed overlay, the focus ring, and disabled all live here
 * as Tailwind classes referencing --c3-style-* tokens — nothing in a stylesheet.
 * Dark mode happens via the token swap on the `.dark` class; no dark: variants.
 *
 * Orthogonal modifiers:
 *   loading: boolean — replaces leadingIcon with a spinner (icon-only sizes: replaces the
 *                      icon, even when passed as children), blocks interaction,
 *                      sets aria-busy. Visually full-opacity (busy, not disabled).
 *   badge: ReactNode — trailing count/label badge (Figma Button `showBadge` slot).
 *                      Rendered as an Ion <Badge> whose appearance follows the button's
 *                      appearance. Square, sm.
 *                      Soft on every style (design, 2026-10-14). Pass
 *                      badgeVariant="solid" only for a count that needs attention on a
 *                      ghost/outline host (notification bell, alert count). Never solid on a
 *                      solid button: a solid badge on a solid fill disappears.
 *   badgeVariant: "soft" (default) | "solid".
 *   badgeAppearance: override the badge's swatch (e.g. "info" for filter counts).
 *
 *   Icon-only buttons (size="icon-sm|md|lg") have no visible label, so they ALWAYS
 *   surface a tooltip: the button auto-wraps itself in a <Tooltip> whose text is its
 *   `aria-label` (the human-readable name it already carries for a11y). Override the
 *   text with `tooltip="…"`, or opt out with `tooltip={false}`. Auto-tooltips are
 *   skipped for `asChild` (the consumer owns the element) and when there is no
 *   aria-label / tooltip text to show.
 * (cva variants live in ./button-variants for Fast Refresh; imported below.)
 */


type ButtonVariant = "solid" | "soft" | "outline" | "ghost"
type ButtonAppearance = "neutral" | "accent" | "danger" | "success" | "warning"

// React 19: ref flows through React.ComponentProps<"button"> + spread — no forwardRef needed.
function Button({
  className,
  variant,
  appearance,
  size,
  asChild = false,
  disabled,
  loading = false,
  leadingIcon,
  trailingIcon,
  badge,
  badgeVariant: badgeVariantProp,
  badgeAppearance: badgeAppearanceProp,
  tooltip,
  children,
  ...props
}: Omit<React.ComponentProps<"button">, "color"> &
  Omit<VariantProps<typeof buttonVariants>, "variant" | "appearance"> & {
    variant?: ButtonVariant
    appearance?: ButtonAppearance
    asChild?: boolean
    loading?: boolean
    leadingIcon?: React.ReactNode
    trailingIcon?: React.ReactNode
    /** Trailing count/label badge (Figma `showBadge` slot). Rendered as an Ion Badge. */
    badge?: React.ReactNode
    /** Embedded badge style. Default `soft`. `solid` only for a count that needs attention
     *  (a notification or alert count) on a ghost/outline button. */
    badgeVariant?: "soft" | "solid"
    /** Override the embedded badge's appearance (default follows the button). */
    badgeAppearance?: React.ComponentProps<typeof Badge>["appearance"]
    /**
     * Tooltip for icon-only buttons (size="icon-*"). Omitted → the tooltip text is the
     * button's `aria-label`. Pass a string to override that text; pass `false` to opt out.
     * No effect on text buttons or `asChild`.
     */
    tooltip?: React.ReactNode | false
  }) {
  const Comp = asChild ? Slot.Root : "button"
  const resolvedVariant: ButtonVariant = variant ?? "ghost"
  const resolvedAppearance: ButtonAppearance = appearance ?? "neutral"
  const resolvedSize = size ?? "md"
  const isIconSize =
    resolvedSize === "icon-sm" || resolvedSize === "icon-md" || resolvedSize === "icon-lg"
  // Icon-only buttons have no visible label, so they always surface a tooltip: use the
  // explicit `tooltip` text if given, else fall back to the button's aria-label. Skipped
  // for asChild (consumer owns the element) and when `tooltip === false` or there's no text.
  const ariaLabel = props["aria-label"]
  // A Button used as another overlay's trigger (DropdownMenu / Popover / Tooltip) is cloned
  // by that trigger's Radix Slot, which injects aria-haspopup / aria-expanded / data-state.
  // In that case we must NOT auto-wrap it in our own Tooltip — double-wrapping an interactive
  // trigger fights the parent's ref/handlers and the open state. The author can still opt in
  // explicitly with `tooltip="…"`, but the aria-label fallback is suppressed.
  // `aria-expanded` alone is NOT a signal: it's the standard attribute for any
  // disclosure toggle (e.g. the SideNavPanel collapse button), which still needs its
  // tooltip. Every Radix overlay trigger also sets `aria-haspopup` and/or `data-state`.
  const isOverlayTrigger =
    props["aria-haspopup"] != null ||
    (props as Record<string, unknown>)["data-state"] != null
  const explicitTooltip = tooltip !== false && tooltip != null && tooltip !== ""
  const tooltipText =
    tooltip === false ? null : (tooltip ?? (isOverlayTrigger ? null : ariaLabel) ?? null)
  const showTooltip =
    !asChild && isIconSize && tooltipText != null && tooltipText !== "" &&
    (explicitTooltip || !isOverlayTrigger)
  // The embedded badge is soft on every button style (design, 2026-10-14; this replaces
  // Figma's solid/ghost → soft, soft/outline → solid pairing). `badgeVariant="solid"`
  // marks a count that needs attention; it's ignored on a solid button, where a solid
  // badge would vanish into the fill.
  const badgeVariant =
    badgeVariantProp === "solid" && resolvedVariant !== "solid" ? "solid" : "soft"
  // The embedded badge's appearance follows the button's (Badge's neutral swatch is
  // `neutral` too, since 2026-10-14).
  const badgeAppearance = badgeAppearanceProp ?? resolvedAppearance
  const effectiveLeading = loading ? (
    // The built Spinner in inherit mode: no size/tone class, so it adopts the
    // button's icon slot sizing ([&_svg]:size-4, every size) and currentColor text.
    <Spinner variant="circle" size="inherit" tone="inherit" aria-hidden="true" />
  ) : (
    leadingIcon
  )
  // asChild renders the consumer's element via Slot, which requires a single child —
  // skip the icon slots in that mode and let the consumer compose their own content.
  // An icon-only button's glyph may arrive as `children`; while loading, the spinner
  // REPLACES it (one glyph in the square), the same way it replaces a leading icon.
  const content = asChild ? (
    children
  ) : (
    <>
      {effectiveLeading ? (
        <span data-icon="inline-start" aria-hidden="true" className="inline-flex">
          {effectiveLeading}
        </span>
      ) : null}
      {loading && isIconSize ? null : children}
      {badge != null ? (
        <Badge
          variant={badgeVariant}
          appearance={badgeAppearance}
          size="sm"
          shape="square"
        >
          {badge}
        </Badge>
      ) : null}
      {trailingIcon ? (
        <span data-icon="inline-end" aria-hidden="true" className="inline-flex">
          {trailingIcon}
        </span>
      ) : null}
    </>
  )
  const buttonEl = (
    <Comp
      data-slot="button"
      data-variant={resolvedVariant}
      data-appearance={resolvedAppearance}
      data-size={resolvedSize}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      aria-disabled={disabled || loading || undefined}
      disabled={asChild ? undefined : disabled || loading}
      className={cn(
        buttonVariants({ size, variant: resolvedVariant, appearance: resolvedAppearance }),
        className,
      )}
      {...props}
    >
      {content}
    </Comp>
  )
  if (!showTooltip) return buttonEl
  return (
    <Tooltip>
      <TooltipTrigger
        asChild
        // Radix opens a tooltip on ANY focus, including the programmatic focus an
        // overlay (Popover / DropdownMenu / Modal) performs on its first focusable
        // element when it opens. When that element is this icon button, the
        // auto-tooltip pops at the same moment as the overlay (real bug: the
        // "Change Model" tip appearing with the AiChat model/effort popover,
        // whose first focusable is the icon-only chevron). Only surface the
        // tooltip on *keyboard* focus (:focus-visible) — a mouse/auto focus
        // keeps it closed, while Tab/Shift-Tab still reveals it for a11y. Hover
        // is unaffected (that path never routes through onFocus).
        onFocus={(e) => {
          if (!e.currentTarget.matches(":focus-visible")) e.preventDefault()
        }}
      >
        {buttonEl}
      </TooltipTrigger>
      <TooltipContent>{tooltipText}</TooltipContent>
    </Tooltip>
  )
}

export { Button }
export type { ButtonVariant, ButtonAppearance }
