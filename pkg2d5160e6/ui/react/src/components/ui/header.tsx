import * as React from "react"

import { cn } from "@/lib/utils"
import "./header.scss"

/**
 * c3 Header — verified against Figma node 44751-4628.
 *
 * A header band for *other containers* — cards, sections, forms, pages. It spans
 * the full width of its parent and lays out, left-to-right:
 *
 *   leadingIcon / avatarSrc — optional decoration on the far left
 *   title (+ badges + infoIcon) — the title block; subtitle sits beneath it
 *   actions — optional right-aligned action group (ghost icon Buttons, etc.)
 *
 * The Figma set is a 3-axis grid: Size × Subtitle × Alignment.
 *
 *   size    — four sizes mapped to the container the header heads:
 *               sm → card   md → container (Default)   lg → form/section   xl → page
 *             Size drives title/subtitle typography, the avatar/icon geometry,
 *             and the title-row min-height.
 *   subtitle — a slot; renders beneath the title only when provided.
 *   alignment — "header" vertically centers the title block in a taller row that
 *             lines up with the action buttons (the Figma "Header" alignment);
 *             "top" hugs the top with no extra title padding (the "Top" alignment).
 *
 * Adornments are slots, not boolean toggles: each renders only when provided,
 * letting consumers pass real <Badge>, <Button>, or tooltip-wrapped icons rather
 * than gating a baked-in default. Color lives in header.scss; Tailwind here owns
 * layout and typography.
 */

type HeaderSize = "sm" | "md" | "lg" | "xl"
type HeaderAlignment = "header" | "top"

type HeaderProps = Omit<React.ComponentProps<"div">, "title"> & {
  size?: HeaderSize
  alignment?: HeaderAlignment
  title: React.ReactNode
  subtitle?: React.ReactNode
  leadingIcon?: React.ReactNode
  avatarSrc?: string
  /**
   * Figma `avatar` slot (Header 44751-4628 → slot 50517:77498 / 50518:80998): an
   * arbitrary node, usually an `<Avatar>` instance at the size the screen draws
   * (e.g. the 32px square icon avatar on the AI Chat question cards, 52744-68278).
   * Unlike `avatarSrc` (an `<img>` sized per Header size), the node keeps its own
   * size. Centered in the row; with a subtitle it pins to the top with py-4
   * (Figma Subtitle=True: avatar slot items-start py-4).
   */
  avatar?: React.ReactNode
  badges?: React.ReactNode
  infoIcon?: React.ReactNode
  actions?: React.ReactNode
}

// Per-size title typography. Follows the C3 Text Styles bound on node 44751-4628:
//   md (Default/Container) → C3 Regular/Heading/H6  (14/20/500, 0.1px)
//   sm (Card)              → C3 Bold/Body/P3         (12/16/500)
//   lg (Form/Section)      → C3 Regular/Heading/H5   (16/24/500, 0.15px)
//   xl (Page)              → C3 Bold/Heading/H4       (18/28/600)
const TITLE_TYPOGRAPHY: Record<HeaderSize, string> = {
  sm: "text-c3-bold-body-p3",
  md: "text-c3-regular-heading-h6",
  lg: "text-c3-regular-heading-h5",
  xl: "text-c3-bold-heading-h4",
}

// Per-size subtitle typography: P3 on sm/md, P2 on lg/xl.
const SUBTITLE_TYPOGRAPHY: Record<HeaderSize, string> = {
  sm: "text-c3-regular-body-p3",
  md: "text-c3-regular-body-p3",
  lg: "text-c3-regular-body-p2",
  xl: "text-c3-regular-body-p2",
}

// Per-size leading-icon box height (the Figma Decoration → Icon frame). It is
// 28px on sm/md/lg and 32px on xl in the "header" alignment; the "top" alignment
// uses a 20px box on every size. In px so it tracks the title-row min-height.
const ICON_BOX_HEIGHT: Record<HeaderSize, string> = {
  sm: "h-7",
  md: "h-7",
  lg: "h-7",
  xl: "h-8",
}

// Per-size avatar: Figma scales both the box and the corner radius with size.
//   md 36px/r9   sm 32px/r8   lg 44px/r11   xl 52px/r13
const AVATAR_SIZE: Record<HeaderSize, string> = {
  sm: "size-8",
  md: "size-9",
  lg: "size-11",
  xl: "size-[52px]",
}
const AVATAR_RADIUS: Record<HeaderSize, string> = {
  sm: "rounded-[8px]",
  md: "rounded-[9px]",
  lg: "rounded-[11px]",
  xl: "rounded-[13px]",
}

// Per-size title-row min-height (Figma Title frame min-h). Only applied in the
// "header" alignment, which centers the title band against the action buttons.
const TITLE_MIN_HEIGHT: Record<HeaderSize, string> = {
  sm: "",
  md: "min-h-7",
  lg: "min-h-7",
  xl: "min-h-8",
}

function Header({
  className,
  size = "md",
  alignment = "header",
  title,
  subtitle,
  leadingIcon,
  avatarSrc,
  avatar,
  badges,
  infoIcon,
  actions,
  ...props
}: HeaderProps) {
  const isTop = alignment === "top"

  const actionsNode = actions ? (
    <div className="header__actions flex min-h-7 shrink-0 items-center justify-end gap-[var(--c3-style-spacing-4)]">
      {actions}
    </div>
  ) : null

  return (
    <div
      data-slot="header"
      data-size={size}
      data-alignment={alignment}
      className={cn(
        "header",
        `header--size-${size}`,
        `header--align-${alignment}`,
        "flex w-full gap-[var(--c3-style-spacing-12)]",
        isTop ? "items-start" : "items-center",
        className,
      )}
      {...props}
    >
      {leadingIcon ? (
        <span
          className={cn(
            "header__leading inline-flex shrink-0 items-center [&_svg]:size-4",
            isTop ? "h-5" : ICON_BOX_HEIGHT[size],
          )}
        >
          {leadingIcon}
        </span>
      ) : null}

      {avatarSrc ? (
        <img
          alt=""
          src={avatarSrc}
          className={cn(
            "header__avatar shrink-0 object-cover",
            AVATAR_SIZE[size],
            AVATAR_RADIUS[size],
          )}
        />
      ) : null}

      {avatar ? (
        <span
          data-slot="header-avatar"
          className={cn(
            "header__avatar-slot flex shrink-0 self-stretch",
            subtitle ? "items-start py-[var(--c3-style-spacing-4)]" : "items-center",
          )}
        >
          {avatar}
        </span>
      ) : null}

      <div className="header__main flex min-w-px flex-1 flex-col">
        <div
          className={cn(
            "header__top flex items-center",
            !isTop && TITLE_MIN_HEIGHT[size],
          )}
        >
          <div className="header__title-group flex min-w-px flex-1 items-center gap-[var(--c3-style-spacing-4)]">
            <span className={cn("header__title truncate", TITLE_TYPOGRAPHY[size])}>
              {title}
            </span>
            {badges ? (
              <div className="header__badges flex shrink-0 items-center gap-[var(--c3-style-spacing-4)]">
                {badges}
              </div>
            ) : null}
            {infoIcon ? (
              <span className="header__info inline-flex shrink-0 items-center [&_svg]:size-3">
                {infoIcon}
              </span>
            ) : null}
          </div>
        </div>

        {subtitle ? (
          <p className={cn("header__subtitle w-full truncate", SUBTITLE_TYPOGRAPHY[size])}>
            {subtitle}
          </p>
        ) : null}
      </div>

      {actionsNode}
    </div>
  )
}

export { Header }
export type { HeaderProps, HeaderSize, HeaderAlignment }
