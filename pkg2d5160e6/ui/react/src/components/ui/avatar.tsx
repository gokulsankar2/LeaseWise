import * as React from "react"
import { User } from "lucide-react"

import { cn } from "@/lib/utils"
import "./avatar.scss"

/**
 * c3 Avatar — a user/entity glyph (Figma component set 323-321).
 *
 * Axes (all from the Figma set):
 *   shape: rounded (Square, radius = size×0.25) | circle (full)
 *   type:  image (an <img>, object-cover, clipped to shape)
 *        | initials (short text, e.g. "C3", centered on a slate placeholder)
 *        | icon (a lucide glyph, default <User/>, on a slate placeholder)
 *   size:  xxxs(12) | xxs(16) | xs(24) | sm(28) | md(32, default) | lg(36)
 *        | xl(44) | xxl(52). Sub-dimensions scale with the box (see avatar.scss):
 *          radius size×0.25 · border size/32 · initials size×0.375 · icon
 *          size×0.625 · indicator size×0.5.
 *
 * `type` defaults to "image" when `src` is given, otherwise "icon".
 *
 * States (Figma State axis):
 *   active    — persistent selected/current state: accent-color border.
 *   :focus-visible — accent border + 2px accent ring (keyboard focus).
 *   hover     — bg-hover overlay, only when the avatar is interactive (onClick).
 *
 * Orthogonal options:
 *   indicator — the success-green modifier dot at the top-right corner.
 *   onClick   — makes the avatar a focusable button (adds hover overlay + focus ring).
 *
 * Every avatar carries a neutral border in Figma's Default state (recolored to
 * accent for Active/Focus); it is part of the base, not an opt-in prop.
 * Color/size/radius tokens live in avatar.scss — Tailwind here owns only layout.
 * No raw hex; placeholder bg is --c3-style-deco-slate-bg.
 */

type AvatarType = "image" | "initials" | "icon"
type AvatarShape = "rounded" | "circle"
type AvatarSize = "xxxs" | "xxs" | "xs" | "sm" | "md" | "lg" | "xl" | "xxl"

// Box px per size (Figma set 323-321). Drives --avatar-size; every other
// dimension is a calc() off it in avatar.scss.
const AVATAR_SIZE_PX: Record<AvatarSize, number> = {
  xxxs: 12,
  xxs: 16,
  xs: 24,
  sm: 28,
  md: 32,
  lg: 36,
  xl: 44,
  xxl: 52,
}

type AvatarProps = Omit<React.ComponentProps<"div">, "onClick"> & {
  type?: AvatarType
  src?: string
  alt?: string
  initials?: string
  icon?: React.ReactNode
  shape?: AvatarShape
  size?: AvatarSize
  /** Persistent selected/current state — recolors the border to accent. */
  active?: boolean
  indicator?: boolean
  /**
   * Makes the avatar interactive: focusable button + hover overlay + focus ring.
   * Pass `alt` (e.g. the person's name) — it becomes the button's accessible name.
   */
  onClick?: () => void
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function Avatar({
  className,
  type,
  src,
  alt = "",
  initials,
  icon,
  shape = "rounded",
  size = "md",
  active = false,
  indicator = false,
  onClick,
  style,
  ...props
}: AvatarProps) {
  const resolvedType: AvatarType = type ?? (src ? "image" : "icon")
  const interactive = typeof onClick === "function"

  const handleKeyDown = interactive
    ? (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick?.()
        }
      }
    : undefined

  return (
    <div
      data-slot="avatar"
      data-shape={shape}
      data-type={resolvedType}
      data-size={size}
      data-active={active || undefined}
      role={interactive ? "button" : undefined}
      // An interactive avatar is a button and needs a name: `alt` names it
      // for every type (the <img> alt alone doesn't name the button wrapper).
      aria-label={interactive && alt ? alt : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? () => onClick?.() : undefined}
      onKeyDown={handleKeyDown}
      className={cn(
        "avatar",
        `avatar--${shape}`,
        active && "avatar--active",
        interactive && "avatar--interactive cursor-pointer",
        "relative inline-flex shrink-0 items-center justify-center",
        className,
      )}
      style={{ "--avatar-size": `${AVATAR_SIZE_PX[size]}px`, ...style } as React.CSSProperties}
      {...props}
    >
      {resolvedType === "image" && src ? (
        <img alt={alt} src={src} className="avatar__image" />
      ) : resolvedType === "initials" ? (
        <span className="avatar__initials">{initials}</span>
      ) : (
        <span className="avatar__icon inline-flex items-center justify-center">
          {icon ?? <User aria-hidden="true" />}
        </span>
      )}

      {indicator ? (
        <span className="avatar__indicator" aria-hidden="true" />
      ) : null}
    </div>
  )
}

export { Avatar, AVATAR_SIZE_PX }
export type { AvatarProps, AvatarType, AvatarShape, AvatarSize }
