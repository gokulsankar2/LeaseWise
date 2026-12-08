import * as React from "react"
import { ToggleGroup } from "radix-ui"
import { Check } from "lucide-react"

import { cn } from "@/lib/utils"
import { segmentedButtonItemVariants, segmentedButtonVariants } from "./segmented-button-variants"

/**
 * Ion SegmentedButton — a single row of joined segments where the user picks one
 * (`type="single"`) or several (`type="multiple"`) options. Translated from Figma
 * "Segmented Button" (container set 43568:21337) + "Segments" (item set 43568:21246).
 *
 * This is NOT a ToggleButton: a ToggleButton is one standalone on/off button; a
 * SegmentedButton is a joined GROUP with shared chrome (one outer border, dividers,
 * first/last corner rounding) and group selection semantics. Built on Radix
 * ToggleGroup (roving focus, arrow-key navigation, aria-pressed / radio semantics).
 *
 *   <SegmentedButton>      Figma "Segmented Button": size, Hug vs Fill → width
 *   <SegmentedButtonItem>  Figma "Segments": Select → data-state, Label on/off →
 *                          children present/absent, left_icon/Icon → icon,
 *                          Position → derived from DOM order, Status → CSS states
 *
 * Group-level props (size, bordered, showIndicator) flow to every item through
 * context, because Figma only draws segments of ONE size/border style per container.
 */

type SegmentedButtonSize = "sm" | "md" | "lg"
type SegmentedButtonWidth = "hug" | "fill"

type SegmentedButtonContextValue = {
  size: SegmentedButtonSize
  bordered: boolean
  width: SegmentedButtonWidth
  showIndicator: boolean
  /** Radix ToggleGroup type — the check indicator only exists in `multiple`. */
  type: "single" | "multiple"
}

const SegmentedButtonContext = React.createContext<SegmentedButtonContextValue>({
  size: "sm",
  bordered: true,
  width: "hug",
  showIndicator: true,
  type: "single",
})

type SegmentedButtonOwnProps = {
  /** Figma `Size` — default `sm` (the Figma default). 28 / 32 / 36px tall. */
  size?: SegmentedButtonSize
  /** Figma `Hug vs Fill` — `hug` (=no, default) sizes to content; `fill` (=yes) stretches to the parent, segments share the width equally. */
  width?: SegmentedButtonWidth
  /** Figma Segments `Border` — default `true` (dividers + first/last rounding). `false` = no dividers; the selected segment is a 4px-rounded chip. */
  bordered?: boolean
  /** Figma Segments `Multi Select Indicator` — default `true`. Shows the trailing
   *  check on selected LABELED segments (never on icon-only), and ONLY when
   *  `type="multiple"`: a single-select group never shows the check (the
   *  selected fill alone marks the one choice). */
  showIndicator?: boolean
}

type SegmentedButtonProps = React.ComponentProps<typeof ToggleGroup.Root> & SegmentedButtonOwnProps

function SegmentedButton({
  className,
  size = "sm",
  width = "hug",
  bordered = true,
  showIndicator = true,
  children,
  ...props
}: SegmentedButtonProps) {
  const type = props.type
  const ctx = { size, bordered, width, showIndicator, type }
  return (
    <SegmentedButtonContext.Provider value={ctx}>
      <ToggleGroup.Root
        data-slot="segmented-button"
        data-size={size}
        data-width={width}
        data-bordered={bordered}
        className={cn(segmentedButtonVariants({ width }), className)}
        {...props}
      >
        {children}
      </ToggleGroup.Root>
    </SegmentedButtonContext.Provider>
  )
}

type SegmentedButtonItemProps = React.ComponentProps<typeof ToggleGroup.Item> & {
  /**
   * Icon glyph (lucide-react). With a label it is the leading icon (Figma `left_icon` +
   * `Left Icon`); without a label the segment is icon-only (Figma `Label=off` + `Icon`)
   * and `aria-label` is required.
   */
  icon?: React.ReactNode
}

function SegmentedButtonItem({ className, icon, children, ...props }: SegmentedButtonItemProps) {
  const { size, bordered, width, showIndicator, type } = React.useContext(SegmentedButtonContext)
  const iconOnly = children == null || children === false || children === ""

  if (import.meta.env.DEV && iconOnly && !props["aria-label"] && !props["aria-labelledby"]) {
    console.warn("SegmentedButtonItem: icon-only segments need an aria-label.")
  }

  return (
    <ToggleGroup.Item
      data-slot="segmented-button-item"
      data-size={size}
      data-icon-only={iconOnly || undefined}
      className={cn(
        segmentedButtonItemVariants({ size, iconOnly, bordered, fill: width === "fill" }),
        className,
      )}
      {...props}
    >
      {icon ? (
        <span data-icon={iconOnly ? "only" : "inline-start"} aria-hidden="true" className="inline-flex">
          {icon}
        </span>
      ) : null}
      {iconOnly ? null : children}
      {!iconOnly && showIndicator && type === "multiple" ? (
        <Check
          data-slot="segmented-button-indicator"
          aria-hidden="true"
          className="hidden group-data-[state=on]/segment:block"
        />
      ) : null}
    </ToggleGroup.Item>
  )
}

export { SegmentedButton, SegmentedButtonItem }
export type { SegmentedButtonProps, SegmentedButtonItemProps, SegmentedButtonSize, SegmentedButtonWidth }
