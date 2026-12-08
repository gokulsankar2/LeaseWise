import * as React from "react"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"
import "./link.scss"

/**
 * c3 Link — an inline text link (Figma node 44950-5445).
 *
 * Renders a semantic <a> (or any element via `asChild`, e.g. a router Link).
 * Interactive states are CSS-driven (hover/active underline, focus bg + ring) —
 * there is no `state` prop. Icons are slots, matching Button:
 *   leadingIcon / trailingIcon — pass a lucide glyph (12px on sm, 16px on md/lg)
 *
 * Axes (from the Figma set, 60 variants):
 *   variant (Figma `style`): accent (fg-accent #2563eb, default) | primary
 *     (fg-primary #0a0a0a — the dark inline style, e.g. Metadata Footer items).
 *     `style` is a reserved DOM attribute, so the code prop is `variant`.
 *   size: sm (L3/12px, 12px glyphs) | md | lg (L2/14px, 16px glyphs) for
 *     standalone links; `inherit` (code-only) for a link inside running text —
 *     takes the sentence's font/size/weight/line-height and wraps with it.
 *   underline: subtle (default — no underline at rest; 1px on hover/active) |
 *     persistant (1px at rest, 2px on hover/active). None on focus/disabled.
 *     Drawn OUTSIDE the box (box-shadow, like Figma's OUTSIDE stroke) — the
 *     link's height is exactly its line height (sm 12px, md/lg 16px).
 *
 * Width: always HUGs its content, like every Figma variant (never stretches
 *   to fill a flex column / grid cell), capped at its container's width. A
 *   label too long for that width ends in an ellipsis (`.link__label`). In
 *   `asChild` mode the label isn't wrapped — the child owns its truncation.
 *
 * Per-variant underline color: accent → border-accent; primary → border-neutral
 * (#525252). Focus ring is accent for BOTH variants. Color/spacing/state tokens
 * live in link.scss (keyed off data-variant / data-underline); Tailwind here
 * owns flex layout, typography, and icon sizing.
 */

type LinkSize = "sm" | "md" | "lg" | "inherit"
type LinkVariant = "accent" | "primary"
type LinkUnderline = "subtle" | "persistant"

type LinkProps = React.ComponentProps<"a"> & {
  /**
   * `sm` (L3/12px) | `md` | `lg` (L2/14px) for standalone links (table cells,
   * list items, "Learn more"). `inherit` for a link INSIDE running text: it takes
   * the font, size, weight, and line height of the sentence and wraps with it.
   */
  size?: LinkSize
  /** Figma `style` axis. `accent` (blue, default) | `primary` (dark #0a0a0a). */
  variant?: LinkVariant
  /** Figma `Underline` axis. `subtle` (default; underline on hover/active) | `persistant` (always underlined). */
  underline?: LinkUnderline
  leadingIcon?: React.ReactNode
  trailingIcon?: React.ReactNode
  disabled?: boolean
  asChild?: boolean
}

// Typography + icon sizing per size (sm = L3/12px glyphs; md & lg = L2/16px).
// `inherit` sets no type: it takes the sentence's; icons scale with the text (1em).
const SIZE_TEXT: Record<LinkSize, string> = {
  sm: "text-c3-regular-label-l3 [&_svg]:size-3",
  md: "text-c3-regular-label-l2 [&_svg]:size-4",
  lg: "text-c3-regular-label-l2 [&_svg]:size-4",
  inherit: "[&_svg]:inline [&_svg]:size-[1em] [&_svg]:align-[-0.125em]",
}

// React 19: ref flows through React.ComponentProps<"a"> + spread — no forwardRef.
function Link({
  className,
  size = "md",
  variant = "accent",
  underline = "subtle",
  leadingIcon,
  trailingIcon,
  disabled = false,
  asChild = false,
  href,
  children,
  ...props
}: LinkProps) {
  const Comp = asChild ? Slot.Root : "a"
  const inline = size === "inherit"

  // INLINE: plain inline content so the label wraps with the sentence (no flex
  // box, no truncation). Icons sit inline beside the words.
  const content = asChild ? (
    children
  ) : inline ? (
    <>
      {leadingIcon ? (
        <span aria-hidden="true" className="link__icon link__icon--start mr-[0.25em]">
          {leadingIcon}
        </span>
      ) : null}
      <span data-slot="link-label" className="link__label">
        {children}
      </span>
      {trailingIcon ? (
        <span aria-hidden="true" className="link__icon link__icon--end ml-[0.25em]">
          {trailingIcon}
        </span>
      ) : null}
    </>
  ) : (
    <>
      {leadingIcon ? (
        <span
          aria-hidden="true"
          className="link__icon link__icon--start inline-flex shrink-0 items-center"
        >
          {leadingIcon}
        </span>
      ) : null}
      {/* Label node (Figma 44950:5448). Its own box so a long label ellipsizes
          — text-overflow can't apply to text sitting directly in a flex
          container. `overflow-x-clip` (not `truncate`'s overflow:hidden) so
          the 12px/16px line boxes never clip ascenders/descenders vertically.
          `self-baseline` makes the LABEL the link's baseline: an inline-flex
          box takes its baseline from its first baseline-aligned item, else its
          first item — the leading icon, whose synthesized baseline is its
          bottom edge, which lifted the label ~3px above the surrounding
          sentence when the link sits in running text. The label box is the
          link's full height, so in-row placement is unchanged. */}
      <span data-slot="link-label" className="link__label min-w-0 self-baseline overflow-x-clip text-ellipsis whitespace-nowrap">
        {children}
      </span>
      {trailingIcon ? (
        <span
          aria-hidden="true"
          className="link__icon link__icon--end inline-flex shrink-0 items-center"
        >
          {trailingIcon}
        </span>
      ) : null}
    </>
  )

  return (
    <Comp
      data-slot="link"
      data-size={size}
      data-variant={variant}
      data-underline={underline}
      // A disabled link drops its href and is removed from the tab order.
      href={disabled ? undefined : href}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : props.tabIndex}
      className={cn(
        "link",
        `link--size-${size}`,
        inline
          ? // INLINE: inherits the sentence's type and wraps with it.
            "link--inline inline outline-none [font:inherit] [letter-spacing:inherit]"
          : // Figma frame: flex items-center justify-center, HUG width. `w-fit`
            // keeps the hug when a parent would stretch it (a flex column / grid
            // stretches block-level children — inline-flex is blockified there,
            // and justify-center then centers the label in the full width).
            // `max-w-full min-w-0` let it shrink to its container so the label
            // ellipsizes instead of overflowing.
            "inline-flex w-fit min-w-0 max-w-full items-center justify-center whitespace-nowrap outline-none",
        SIZE_TEXT[size],
        className,
      )}
      {...props}
    >
      {content}
    </Comp>
  )
}

export { Link }
export type { LinkProps, LinkSize, LinkVariant, LinkUnderline }
