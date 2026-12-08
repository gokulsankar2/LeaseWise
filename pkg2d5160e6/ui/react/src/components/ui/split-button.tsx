import * as React from "react"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button, type ButtonVariant, type ButtonAppearance } from "./button"
import { DropdownMenu, DropdownMenuTrigger } from "./dropdown-menu"

/**
 * Ion SplitButton — a primary action button joined to a chevron trigger that opens a
 * menu of related/secondary actions. Translated from Figma "Split Button": four style
 * sheets — Solid (50000:90841), Soft (50000:92987), Outline (50000:93573), Ghost
 * (50000:94101) — each a `style` × `size` grid (style = accent/neutral/danger/warning/
 * success; size = sm/md/lg).
 *
 * Structure (read from the node): the component is literally TWO Button instances in a
 * horizontal row —
 *   • the MAIN button (Figma "<Style> Button"): the label (+ optional leading icon),
 *     left corners rounded, right corners square.
 *   • the TRIGGER button (Figma "<Style> Icon Button"): an icon-only button holding a
 *     chevron-down (Lucide `chevron-down`, 16px in every size), right corners rounded,
 *     left corners square.
 * The two sub-buttons share the outer 4px radius; solid/soft draw a 1px gap between
 * them (the page shows through the seam), outline/ghost abut with no gap.
 *
 * The chevron trigger is a menu trigger: the consumer supplies `menu` (the
 * DropdownMenu items), and the trigger opens it. The main button fires its own action
 * via `onClick` — the two are independent, exactly as the pattern intends.
 *
 *   <SplitButton variant="solid" appearance="accent" onClick={save}
 *     menu={<>
 *       <DropdownMenuItem label="Save As…" onSelect={saveAs} />
 *       <DropdownMenuItem label="Save a Copy" onSelect={saveCopy} />
 *     </>}
 *   >Save</SplitButton>
 *
 * (cva lives in button-variants.ts — this component reuses Button, so there is no
 * split-button-specific recipe; it only orchestrates two Buttons + the menu.)
 */

type SplitButtonSize = "sm" | "md" | "lg"

type SplitButtonProps = Omit<
  React.ComponentProps<"button">,
  "color" | "children"
> & {
  /** Figma style sheet. solid | soft | outline | ghost. Default `ghost` (fallback only; always set it). */
  variant?: ButtonVariant
  /** Figma `style`. neutral | accent | danger | warning | success. Default `neutral`. */
  appearance?: ButtonAppearance
  /** Figma `size`. sm | md | lg (28 / 32 / 36px tall). Default `md`. */
  size?: SplitButtonSize
  /** The main button's label. */
  children: React.ReactNode
  /** Optional leading icon on the main button (lucide glyph). */
  leadingIcon?: React.ReactNode
  /** Loading spinner on the main button; also disables both halves. */
  loading?: boolean
  /** Disables both halves. */
  disabled?: boolean
  /**
   * The dropdown menu contents — `DropdownMenuItem` / `DropdownMenuSeparator` /
   * `DropdownMenuLabel` children, exactly as passed to `DropdownMenu`.
   */
  menu?: React.ReactNode
  /** Controlled open state of the menu. */
  menuOpen?: boolean
  /** Uncontrolled initial open state of the menu. */
  defaultMenuOpen?: boolean
  /** Called when the menu open state changes. */
  onMenuOpenChange?: (open: boolean) => void
  /** aria-label for the chevron trigger. Default "More actions". */
  triggerAriaLabel?: string
  /** onClick for the MAIN action button (the chevron trigger opens the menu instead). */
  onClick?: React.MouseEventHandler<HTMLButtonElement>
  /** className on the outer wrapper. */
  className?: string
}

// Maps the SplitButton size to the icon-trigger Button's icon-* size (28/32/36 square).
const triggerSizeFor: Record<SplitButtonSize, "icon-sm" | "icon-md" | "icon-lg"> = {
  sm: "icon-sm",
  md: "icon-md",
  lg: "icon-lg",
}

// React 19: ref flows through the main button via props — no forwardRef needed.
function SplitButton({
  className,
  variant = "ghost",
  appearance = "neutral",
  size = "md",
  children,
  leadingIcon,
  loading = false,
  disabled = false,
  menu,
  menuOpen,
  defaultMenuOpen,
  onMenuOpenChange,
  triggerAriaLabel = "More actions",
  onClick,
  ...props
}: SplitButtonProps) {
  const isDisabled = disabled || loading

  const trigger = (
    <Button
      data-slot="split-button-trigger"
      variant={variant}
      appearance={appearance}
      size={triggerSizeFor[size]}
      disabled={isDisabled}
      aria-label={triggerAriaLabel}
      // The two halves share the outer 4px radius: the trigger rounds only its right
      // corners (left corners square so it butts against the main button).
      className="rounded-l-none"
    >
      {/* Figma draws the chevron at 16px in every size (node size [16,16]); the
          icon-sm Button default would render 12px, so pin it to size-4. */}
      <ChevronDown className="size-4" />
    </Button>
  )

  return (
    <div
      data-slot="split-button"
      data-variant={variant}
      data-appearance={appearance}
      data-size={size}
      className={cn(
        "inline-flex items-center justify-center rounded-[var(--c3-style-border-radius-4)]",
        // Solid/soft draw a 1px seam between the halves (the page shows through);
        // outline/ghost abut (their borders/edges meet with no gap). There is no
        // --c3-style 1px spacing step, so the raw 1px spacing primitive is used
        // directly for this one-off seam (Figma `t--spacing-px` = 1px).
        variant === "solid" || variant === "soft"
          ? "gap-[var(--spacing-px)]"
          : "gap-0",
        className,
      )}
    >
      <Button
        data-slot="split-button-main"
        variant={variant}
        appearance={appearance}
        size={size}
        disabled={isDisabled}
        loading={loading}
        leadingIcon={leadingIcon}
        onClick={onClick}
        // Rounds only its left corners (right corners square to meet the trigger).
        // In outline, drop the main button's RIGHT border so the seam is a single 1px
        // line (the trigger's left border) — Figma draws the main as border-t/b/l only
        // (node 50000:93590), so the two halves share one 1px divider, not two abutting
        // borders. (solid/soft/ghost borders are transparent, so this is a no-op there.)
        className={cn("rounded-r-none", variant === "outline" && "border-r-0")}
        {...props}
      >
        {children}
      </Button>
      {menu != null ? (
        <DropdownMenu
          open={menuOpen}
          defaultOpen={defaultMenuOpen}
          onOpenChange={onMenuOpenChange}
        >
          <DropdownMenuTrigger>{trigger}</DropdownMenuTrigger>
          {menu}
        </DropdownMenu>
      ) : (
        trigger
      )}
    </div>
  )
}

export { SplitButton }
export type { SplitButtonProps, SplitButtonSize }
