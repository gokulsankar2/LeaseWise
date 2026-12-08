import * as React from "react"

import { cn } from "@/lib/utils"
import { useKeyboardScrollable } from "@/lib/use-keyboard-scrollable"
import { Header } from "@/components/ui/header"
import type { HeaderAlignment, HeaderSize } from "@/components/ui/header"
import "./container.scss"

/**
 * c3 Container — a bordered card surface that wraps a header, body, and optional
 * footer (Figma node 43738-14577). The shell around tables, lists, and forms.
 *
 *   size: xs | sm | md — drives padding + header typography (via <Header>)
 *
 * Figma models TWO independent layout axes, now mirrored 1:1 in code:
 *   fullWidthContent (Figma `Full-width Content`, default false) — when true the
 *     body runs edge-to-edge (its horizontal padding → 0) and the header/footer
 *     move into their own padded rows; the card itself is p-0. Use it so a
 *     `DataGrid` or full-bleed content fills the card width.
 *   overflow (Figma `Overflow`, default "off") — when "on" the body scrolls
 *     (`overflow-y-auto`) and the header gets a bottom border + the footer a top
 *     border (the divider rules); the card is p-0 with padded header/footer rows.
 *
 * The 4 (fullWidthContent × overflow) combinations map to the Figma symbols:
 *   false/off → contained padded card (43672-3111)         — body shares card padding
 *   false/on  → padded rows + dividers, body px-inset + scroll (44131-7279)
 *   true/off  → padded rows, NO dividers, body flush (45084-20384)
 *   true/on   → padded rows + dividers, body flush + scroll (45084-20335)
 *
 *   showBackgroundBorder (default true) — Figma `Show Background & Border`. Off =
 *     no bg / no border / no radius; the block is transparent and its sections sit
 *     flush to the page (no horizontal or top padding, only the bottom gutter).
 *
 * DEPRECATED alias: `contentWidth` is kept for back-compat — "contained" ==
 * fullWidthContent:false + overflow:"off"; "full-width" == fullWidthContent:true +
 * overflow:"on" (the old fused behavior). Prefer the two explicit props.
 *
 * The scroll-bar handle Figma draws under Overflow=on is a Figma demo affordance
 * and is NOT reproduced — real scroll is the browser's (approved deviation).
 *
 * Reuses <Header> for the title block. Container size -> Header size:
 * md→Header md (H6 14/20/500), sm→Header sm (P3 Bold 12/16/500), xs→Header sm
 * (Figma's xs container title matches sm; Header has no xs). Padding/border/gap
 * per size+variant live in
 * container.scss. NB: the BEM block is `.c3-container`, not `.container`, because
 * `container` is a Tailwind core utility (responsive max-widths) that would both
 * collide in cn() and apply unwanted styles — see [[feedback_twmerge_custom_utilities]].
 */

type ContainerSize = "xs" | "sm" | "md"
/** @deprecated use `fullWidthContent` + `overflow` instead. */
type ContainerContentWidth = "contained" | "full-width"
type ContainerOverflow = "off" | "on"

// Container size -> Header size. Header has no `xs`; the Figma xs container's
// title uses the same P3 Bold (12/16/500) as sm (nodes 45457-14009 == 45449-5290
// title style), so xs maps to Header `sm`. md->md (H6 14/20/500).
const HEADER_SIZE: Record<ContainerSize, HeaderSize> = {
  xs: "sm",
  sm: "sm",
  md: "md",
}

type ContainerProps = Omit<React.ComponentProps<"div">, "title"> & {
  size?: ContainerSize
  /**
   * Figma `Full-width Content`. When true the body runs edge-to-edge (its
   * horizontal padding → 0) and the header/footer sit in their own padded rows.
   * Default false. (Combines with `overflow`.)
   */
  fullWidthContent?: boolean
  /**
   * Figma `Overflow`. "on" makes the body scroll (`overflow-y-auto`) and adds a
   * header bottom border + footer top border. Default "off".
   */
  overflow?: ContainerOverflow
  /**
   * @deprecated Back-compat alias. "contained" == fullWidthContent:false +
   * overflow:"off"; "full-width" == fullWidthContent:true + overflow:"on".
   * Prefer the two explicit props. When set, it overrides them.
   */
  contentWidth?: ContainerContentWidth
  /**
   * Draw the card surface (bg-primary + border + rounded corners). Default true.
   * Set false for the Figma `Show Background & Border=No` variant — a bare,
   * transparent, borderless block whose sections sit flush to the page (no
   * horizontal padding, no top padding; only the bottom gutter remains).
   */
  showBackgroundBorder?: boolean
  title?: React.ReactNode
  subtitle?: React.ReactNode
  /**
   * 12px trailing glyph after the title — the nested Header's Figma
   * `Title Info Icon` boolean. Pass a lucide `<Info />`. Forwarded to
   * `<Header infoIcon>`. Default none.
   */
  infoIcon?: React.ReactNode
  /**
   * 16px leading glyph before the title — the nested Header's Figma `Left Icon`
   * boolean (e.g. a Do/Don't `circle-check` / `circle-x`, Pages 2541:10127).
   * Forwarded to `<Header leadingIcon>`. Default none.
   */
  leadingIcon?: React.ReactNode
  /**
   * Leading avatar node before the title — the nested Header's Figma `avatar`
   * slot (e.g. the 32px square icon Avatar on the AI Chat question cards,
   * 52744-68278). Forwarded to `<Header avatar>`. Default none.
   */
  avatar?: React.ReactNode
  /**
   * Badges after the title — the nested Header's Figma `Badges` slot (e.g. the
   * soft count Badge on the AI Chat sub agent list, 52844-52690). Forwarded to
   * `<Header badges>`. Default none.
   */
  badges?: React.ReactNode
  /**
   * Override the nested Header size. Default derives from `size` (md→md, sm/xs→sm).
   * Figma lets an instance swap the nested Header variant independently of the
   * Container `Size` — e.g. Pages 2541:3821 is `Size=sm` (sm padding) with a
   * `Header Size=Default (Container)` (H6 14/20 title) → `size="sm" headerSize="md"`.
   */
  headerSize?: HeaderSize
  /**
   * The nested Header's Figma `Alignment`. Default "header" (title row
   * min-height 28px, centered against actions). "top" = the Header instance
   * hugs its title (20px row) — e.g. the AI Chat question cards with a
   * subtitle (User Questions 52888-94777, Headers 36px = 20 + 16).
   */
  headerAlignment?: HeaderAlignment
  actions?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function Container({
  className,
  size = "md",
  fullWidthContent: fullWidthContentProp,
  overflow: overflowProp,
  contentWidth,
  showBackgroundBorder = true,
  title,
  subtitle,
  infoIcon,
  leadingIcon,
  avatar,
  badges,
  headerSize,
  headerAlignment,
  actions,
  footer,
  children,
  ...props
}: ContainerProps) {
  const hasHeader = title != null || subtitle != null || actions != null

  // Resolve the two real axes, honoring the deprecated `contentWidth` alias when
  // it's passed (contained = both off; full-width = the old fused behavior).
  const fullWidthContent =
    contentWidth != null ? contentWidth === "full-width" : (fullWidthContentProp ?? false)
  const overflow: ContainerOverflow =
    contentWidth != null ? (contentWidth === "full-width" ? "on" : "off") : (overflowProp ?? "off")

  // "Framed" = padding moves out of the card into padded header/footer rows.
  // True whenever either axis is engaged (both the full-width-content and the
  // overflow Figma layouts use p-0 card + padded rows).
  const framed = fullWidthContent || overflow === "on"

  // Overflow="on" body scrolls — keep it keyboard-reachable while it overflows.
  const bodyRef = useKeyboardScrollable<HTMLDivElement>()
  return (
    <div
      data-slot="container"
      data-size={size}
      data-full-width-content={fullWidthContent ? "" : undefined}
      data-overflow={overflow}
      data-surface={showBackgroundBorder ? "on" : "off"}
      className={cn(
        "c3-container",
        `c3-container--size-${size}`,
        framed && "c3-container--framed",
        fullWidthContent && "c3-container--full-width-content",
        overflow === "on" && "c3-container--overflow",
        !showBackgroundBorder && "c3-container--no-surface",
        "flex flex-col",
        className,
      )}
      {...props}
    >
      {hasHeader ? (
        <div className="c3-container__header">
          <Header
            size={headerSize ?? HEADER_SIZE[size]}
            alignment={headerAlignment}
            title={title}
            subtitle={subtitle}
            leadingIcon={leadingIcon}
            avatar={avatar}
            badges={badges}
            infoIcon={infoIcon}
            actions={actions}
          />
        </div>
      ) : null}

      <div ref={bodyRef} className="c3-container__body">{children}</div>

      {footer ? <div className="c3-container__footer">{footer}</div> : null}
    </div>
  )
}

export { Container }
export type { ContainerProps, ContainerSize, ContainerContentWidth, ContainerOverflow }
