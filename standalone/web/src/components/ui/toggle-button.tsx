import * as React from "react"
import { type VariantProps } from "class-variance-authority"
import { Toggle } from "radix-ui"

import { cn } from "@/lib/utils"
import { Badge } from "./badge"
import {
  toggleButtonVariants,
  toggleIconButtonVariants,
  type ToggleAppearance,
} from "./toggle-button-variants"

/**
 * Ion ToggleButton / ToggleIconButton — the two-state (Toggled off/on) siblings of
 * Button, translated from Figma "Toggle Button" (Outline 43568:21925, Ghost
 * 43568:22301) and "Toggle Icon Button" (Outline 43568:24057, Ghost 43568:24208).
 *
 * A toggle button is a button whose PRESSED state is meaningful and persistent — it
 * stays "set" until toggled again (e.g. a bold/italic control, a filter chip, a
 * favorite/pin/bookmark icon). This is NOT a Switch (immediate boolean setting) and
 * NOT a plain Button (fire-and-forget action). Built on Radix Toggle for a11y:
 * it renders <button aria-pressed> and manages the on/off state.
 *
 *   variant:    outline | ghost                              (the Figma sheet)
 *   appearance: neutral | accent | success | danger | warning (Figma `style`)
 *   size:       sm | md | lg
 *   pressed / defaultPressed / onPressedChange               (Figma `Toggled`)
 *
 * The toggle look, hover/pressed overlay, focus ring and disabled all live in the
 * cva recipes (./toggle-button-variants) referencing --c3-style-* tokens — no SCSS.
 * Dark mode happens via the token swap on the `.dark` class; no dark: variants.
 */

type ToggleButtonVariant = "outline" | "ghost"

type SharedToggleProps = {
  variant?: ToggleButtonVariant
  appearance?: ToggleAppearance
  /** Controlled pressed (Figma `Toggled=on`). Pair with `onPressedChange`. */
  pressed?: boolean
  /** Uncontrolled initial pressed state. */
  defaultPressed?: boolean
  onPressedChange?: (pressed: boolean) => void
  asChild?: boolean
}

/* ------------------------------------------------------------------ */
/* ToggleButton — labeled                                              */
/* ------------------------------------------------------------------ */

type ToggleButtonProps = Omit<React.ComponentProps<typeof Toggle.Root>, "color"> &
  Omit<VariantProps<typeof toggleButtonVariants>, "variant" | "appearance" | "pressed"> &
  SharedToggleProps & {
    leadingIcon?: React.ReactNode
    trailingIcon?: React.ReactNode
    /** Trailing count/label badge (Figma `showBadge` slot). Rendered as an Ion Badge. */
    badge?: React.ReactNode
    /** Embedded badge style. Default `soft`. `solid` only for a count that needs attention. */
    badgeVariant?: "soft" | "solid"
  }

function ToggleButton({
  className,
  variant,
  appearance,
  size,
  pressed,
  defaultPressed,
  onPressedChange,
  disabled,
  leadingIcon,
  trailingIcon,
  badge,
  badgeVariant: badgeVariantProp,
  children,
  ...props
}: ToggleButtonProps) {
  const resolvedVariant: ToggleButtonVariant = variant ?? "outline"
  const resolvedAppearance: ToggleAppearance = appearance ?? "neutral"
  const resolvedSize = size ?? "md"
  // Uncontrolled fallback so the recipe can key off the current pressed value even
  // when the consumer doesn't drive `pressed` — mirrors Radix Toggle's own state.
  const [internalPressed, setInternalPressed] = React.useState(defaultPressed ?? false)
  const isPressed = pressed ?? internalPressed

  // The embedded badge is soft by default on both styles (design, 2026-10-14; replaces
  // Figma's ghost → soft, outline → solid pairing, same as Button). Its appearance
  // follows the toggle's appearance (Badge's neutral swatch is `neutral` too).
  const badgeVariant = badgeVariantProp ?? "soft"
  const badgeAppearance = resolvedAppearance

  return (
    <Toggle.Root
      data-slot="toggle-button"
      data-variant={resolvedVariant}
      data-appearance={resolvedAppearance}
      data-size={resolvedSize}
      pressed={pressed}
      defaultPressed={defaultPressed}
      onPressedChange={(next) => {
        if (pressed === undefined) setInternalPressed(next)
        onPressedChange?.(next)
      }}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      className={cn(
        toggleButtonVariants({
          variant: resolvedVariant,
          appearance: resolvedAppearance,
          size: resolvedSize,
          pressed: isPressed,
        }),
        className,
      )}
      {...props}
    >
      {leadingIcon ? (
        <span data-icon="inline-start" aria-hidden="true" className="inline-flex">
          {leadingIcon}
        </span>
      ) : null}
      {children}
      {badge != null ? (
        <Badge variant={badgeVariant} appearance={badgeAppearance} size="sm" shape="square">
          {badge}
        </Badge>
      ) : null}
      {trailingIcon ? (
        <span data-icon="inline-end" aria-hidden="true" className="inline-flex">
          {trailingIcon}
        </span>
      ) : null}
    </Toggle.Root>
  )
}

/* ------------------------------------------------------------------ */
/* ToggleIconButton — icon-only, square                               */
/* ------------------------------------------------------------------ */

type ToggleIconButtonProps = Omit<React.ComponentProps<typeof Toggle.Root>, "color"> &
  Omit<VariantProps<typeof toggleIconButtonVariants>, "variant" | "appearance" | "pressed"> &
  SharedToggleProps & {
    /** The single icon glyph. Required (icon-only button). */
    children: React.ReactNode
    /** Accessible label — required, since there is no visible text. */
    "aria-label": string
  }

function ToggleIconButton({
  className,
  variant,
  appearance,
  size,
  pressed,
  defaultPressed,
  onPressedChange,
  disabled,
  children,
  ...props
}: ToggleIconButtonProps) {
  const resolvedVariant: ToggleButtonVariant = variant ?? "outline"
  const resolvedAppearance: ToggleAppearance = appearance ?? "neutral"
  const resolvedSize = size ?? "md"
  const [internalPressed, setInternalPressed] = React.useState(defaultPressed ?? false)
  const isPressed = pressed ?? internalPressed

  return (
    <Toggle.Root
      data-slot="toggle-icon-button"
      data-variant={resolvedVariant}
      data-appearance={resolvedAppearance}
      data-size={resolvedSize}
      pressed={pressed}
      defaultPressed={defaultPressed}
      onPressedChange={(next) => {
        if (pressed === undefined) setInternalPressed(next)
        onPressedChange?.(next)
      }}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      className={cn(
        toggleIconButtonVariants({
          variant: resolvedVariant,
          appearance: resolvedAppearance,
          size: resolvedSize,
          pressed: isPressed,
        }),
        className,
      )}
      {...props}
    >
      {children}
    </Toggle.Root>
  )
}

export { ToggleButton, ToggleIconButton }
export type { ToggleButtonVariant, ToggleAppearance, ToggleButtonProps, ToggleIconButtonProps }
