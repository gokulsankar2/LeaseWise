import { cva } from "class-variance-authority"

/**
 * SegmentedButton cva recipes, translated from Figma "Segmented Button" (container set
 * 43568:21337) and "Segments" (item set 43568:21246). Kept in a sibling module so
 * segmented-button.tsx exports only components (react-refresh/only-export-components).
 *
 * CONTAINER (43568:21337 — Size {sm,md,lg} × Hug vs Fill {no,yes}):
 *   · 1px INSIDE stroke basic/border/border (#e5e5e5) on all sides, radius border radius/4,
 *     padding spacing/0, NO fill.
 *   · Button Slot gap = -1 → each segment overlaps the previous one by 1px.
 *   · Segments span the container's full box (md hug: 4×69 − 3 = 273 = container width;
 *     height 32 = segment height), i.e. the inside stroke overlays the segments' edges.
 *     Reproduced with a ::before stroke overlay (no layout border) so the outer box equals
 *     the segments' box exactly.
 *   · Hug vs Fill=no → segments HUG; =yes → container stretches, segments FILL (flex-1).
 *
 * SEGMENT (43568:21246 — Select × Border × Size × Label × Status × Position):
 *   · Unselected: no fill, text/icon basic/fg/neutral (#525252), C3 Regular/Label (500).
 *     Border=yes → 1px RIGHT stroke basic/border/border (divider); Border=no → no stroke.
 *   · Selected: fill basic/bg/accent (#eff6ff), 1px stroke ALL sides basic/border/accent
 *     (#2563eb), text/icon basic/fg/accent (#2563eb), C3 Bold/Label (600), trailing
 *     Lucide `check` when "Multi Select Indicator" is on (label-on variants only).
 *   · hover: adds basic/bg/hover (#0a0a0a0d) on top of the base fill (selected-hover node
 *     43903:47425 stacks bg/accent + bg/hover). Disabled: layer opacity 0.5.
 *   · Position (Border=yes only): First radius 4/0/0/4, Last 0/4/4/0, Middle 0.
 *     Border=no exists only as Middle: unselected radius 0, selected radius 4 all corners.
 *   · Strokes are INSIDE (don't affect layout) → drawn as an ::after overlay, so the
 *     padding stays the exact Figma value.
 *
 * Sizes (label on): sm 28h px8 gap4 L3 12/12, check 12px · md 32h px12 gap8 L2 14/16,
 * check 16px · lg 36h px16 gap8 L2 14/16, check 16px. Vertical padding (8/8/10) is
 * reproduced by fixed height + centering — lg's 10px has no --c3-style-spacing-10 token
 * (same approach as toggle-button-variants.ts).
 * Icon-only (Label=off): square 28/32/36, glyph 12/16/16px, no check indicator.
 */

/** Container. `before:` = the 1px inside stroke overlay (painted beneath the segments). */
export const segmentedButtonVariants = cva(
  [
    "relative isolate items-stretch",
    "rounded-[var(--c3-style-border-radius-4)]",
    "before:content-[''] before:absolute before:inset-0 before:pointer-events-none before:rounded-[inherit]",
    "before:border before:border-solid before:border-[var(--c3-style-basic-border-border)]",
  ].join(" "),
  {
    variants: {
      // Figma `Hug vs Fill`: no → hug, yes → fill. `w-fit` keeps hug from stretching
      // when a parent (a flex column, a grid cell) stretches its children — inline-flex
      // is blockified there and would otherwise fill the row with an empty tail.
      width: {
        hug: "inline-flex w-fit",
        fill: "flex w-full",
      },
    },
    defaultVariants: { width: "hug" },
  },
)

export const segmentedButtonItemVariants = cva(
  [
    "group/segment relative isolate inline-flex shrink-0 items-center justify-center",
    "whitespace-nowrap select-none outline-none cursor-pointer",
    "bg-transparent text-[var(--c3-style-basic-fg-neutral)]",
    // Gap -1: every segment after the first overlaps its neighbour by 1px.
    "[&:not(:first-child)]:-ml-px",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
    // hover overlay — under the label (-z within the isolated segment), over the base fill.
    "before:content-[''] before:absolute before:inset-0 before:-z-10 before:pointer-events-none before:rounded-[inherit]",
    "hover:before:bg-[var(--c3-style-basic-bg-hover)]",
    // stroke overlay (Figma INSIDE strokes) — width/colour set per variant below.
    "after:content-[''] after:absolute after:inset-0 after:pointer-events-none after:rounded-[inherit] after:border-solid after:border-0",
    // selected
    "data-[state=on]:bg-[var(--c3-style-basic-bg-accent)] data-[state=on]:text-[var(--c3-style-basic-fg-accent)]",
    "data-[state=on]:after:border data-[state=on]:after:border-[var(--c3-style-basic-border-accent)]",
    // focus — NOT drawn in Figma (Status has no focus value). Proposed a11y deviation
    // (pending design approval): the same 2px ring as ToggleButton neutral, raised so
    // neighbouring segments don't cover it.
    "focus-visible:z-10 focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-secondary)]",
    // disabled
    "disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed",
  ].join(" "),
  {
    variants: {
      size: { sm: "", md: "", lg: "" },
      // Figma `Label`: on → labeled, off → icon-only square.
      iconOnly: { true: "", false: "" },
      // Figma `Border`.
      bordered: {
        true: [
          "after:border-r after:border-[var(--c3-style-basic-border-border)]",
          "first:rounded-l-[var(--c3-style-border-radius-4)] last:rounded-r-[var(--c3-style-border-radius-4)]",
        ].join(" "),
        false: "data-[state=on]:rounded-[var(--c3-style-border-radius-4)]",
      },
      // Figma `Hug vs Fill=yes` → segments FILL.
      fill: { true: "flex-1 min-w-0", false: "" },
    },
    compoundVariants: [
      { size: "sm", iconOnly: false, class: "h-[var(--c3-style-height-h-28)] px-[var(--c3-style-spacing-8)] gap-[var(--c3-style-spacing-4)] text-c3-regular-label-l3 data-[state=on]:text-c3-bold-label-l3 [&_svg]:size-3" },
      { size: "md", iconOnly: false, class: "h-[var(--c3-style-height-h-32)] px-[var(--c3-style-spacing-12)] gap-[var(--c3-style-spacing-8)] text-c3-regular-label-l2 data-[state=on]:text-c3-bold-label-l2 [&_svg]:size-4" },
      { size: "lg", iconOnly: false, class: "h-[var(--c3-style-height-h-36)] px-[var(--c3-style-spacing-16)] gap-[var(--c3-style-spacing-8)] text-c3-regular-label-l2 data-[state=on]:text-c3-bold-label-l2 [&_svg]:size-4" },
      { size: "sm", iconOnly: true, class: "h-[var(--c3-style-height-h-28)] w-[var(--c3-style-width-w-28)] [&_svg]:size-3" },
      { size: "md", iconOnly: true, class: "h-[var(--c3-style-height-h-32)] w-[var(--c3-style-width-w-32)] [&_svg]:size-4" },
      { size: "lg", iconOnly: true, class: "h-[var(--c3-style-height-h-36)] w-[var(--c3-style-width-w-36)] [&_svg]:size-4" },
    ],
    defaultVariants: { size: "sm", iconOnly: false, bordered: true, fill: false },
  },
)
