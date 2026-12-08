import { cva } from "class-variance-authority"

/**
 * ToggleButton / ToggleIconButton cva variants — the two-state (Toggled off/on)
 * counterpart to Button, translated from Figma "Toggle Button" (Outline node
 * 43568:21925, Ghost node 43568:22301) and "Toggle Icon Button" (Outline
 * 43568:24057, Ghost 43568:24208).
 *
 * Kept in a sibling module so toggle-button.tsx exports only components (React
 * Fast Refresh: react-refresh/only-export-components). Import from here directly.
 *
 * The toggle mechanic (read off the off/on symbol pairs, both directions):
 *   OFF  — the un-set look, per variant:
 *     · outline: transparent fill + a per-appearance border + per-appearance text.
 *       NOTE neutral-off uses basic-border-input (#d4d4d4), NOT border-action —
 *       this differs from Button outline neutral and is Figma's spec (43568:21946).
 *     · ghost:   transparent, text-only (per-appearance fg).
 *   ON   — the "set" look: the appearance's SOFT-tint fill (basic-bg-*) is painted;
 *          neutral toggles to the ACCENT swatch (bg-accent #eff6ff + fg-accent
 *          #2563eb), while the colored swatches keep their own bg/fg. Outline keeps
 *          its off border; ghost stays borderless. (43568:25411 neutral-on outline,
 *          43596:40033 neutral-on ghost, 43596:40053 success-on ghost.)
 *
 * Hover/pressed/focus/disabled reuse Button's exact machinery: an ::after overlay
 * painting basic-bg-hover (#0a0a0a0d) / basic-bg-pressed (#0a0a0a1a) over the base,
 * a 2px shadow-ring-* focus-visible ring, and disabled:opacity-50. Confirmed on the
 * state symbols (43568:25611 active-on shows bg-pressed over bg-accent; 43568:25646
 * hover-on shows bg-hover; 43568:22036 focus shows Shadow Ring/accent 2px spread).
 */

type ToggleAppearance = "neutral" | "accent" | "success" | "danger" | "warning"

/** Focus-visible ring per appearance — the same shadow-ring-* tokens Button uses. */
const focusRing: Record<ToggleAppearance, string> = {
  neutral: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-secondary)]",
  accent: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-accent)]",
  success: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-success)]",
  danger: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-danger)]",
  warning: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-warning)]",
}

/**
 * The base every toggle button shares. Mirrors Button's base: layout, transparent
 * border box, 4px radius, the ::after hover/pressed overlay at the border-box edge,
 * and disabled handling. Color, border, fill and the ON fill are compound variants.
 */
const baseClasses = [
  // layout
  "group/toggle-button relative isolate inline-flex shrink-0 items-center justify-center",
  "border border-solid border-transparent",
  "rounded-[var(--c3-style-border-radius-4)]",
  "whitespace-nowrap select-none outline-none cursor-pointer",
  "transition-[background-color,color,border-color] duration-[120ms] ease-[ease]",
  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  // hover/pressed overlay — a translucent layer over the base fill, spanning the
  // border-box outer edge so its 4px corner is concentric with the button's corner.
  "after:content-[''] after:absolute after:pointer-events-none after:-inset-px after:rounded-[inherit]",
  "after:bg-transparent after:transition-[background-color] after:duration-[120ms]",
  "hover:after:bg-[var(--c3-style-basic-bg-hover)] active:after:bg-[var(--c3-style-basic-bg-pressed)]",
  // Radix Toggle exposes data-state=on/off; keep the pressed overlay reachable via that too.
  // disabled (native + aria)
  "disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed",
  "aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:cursor-not-allowed",
].join(" ")

/**
 * OFF (un-set) per variant × appearance. cva compound variants.
 * outline: transparent fill + per-appearance border + per-appearance text.
 * ghost:   transparent, per-appearance text.
 */
const offCompounds = [
  // OUTLINE off — per Figma: neutral border paints #d4d4d4 (= basic-border-action;
  // the node's codeSyntax label misleadingly reads --basic-border-input, but the
  // RESOLVED value #d4d4d4 is the `action` role — input is #e5e5e5. Value wins.),
  // colors use border-<swatch>.
  { variant: "outline", pressed: false, appearance: "neutral", class: "border-[var(--c3-style-basic-border-action)] text-[var(--c3-style-basic-fg-neutral)]" },
  { variant: "outline", pressed: false, appearance: "accent", class: "border-[var(--c3-style-basic-border-accent)] text-[var(--c3-style-basic-fg-accent)]" },
  { variant: "outline", pressed: false, appearance: "success", class: "border-[var(--c3-style-basic-border-success)] text-[var(--c3-style-basic-fg-success)]" },
  { variant: "outline", pressed: false, appearance: "danger", class: "border-[var(--c3-style-basic-border-danger)] text-[var(--c3-style-basic-fg-danger)]" },
  { variant: "outline", pressed: false, appearance: "warning", class: "border-[var(--c3-style-basic-border-warning)] text-[var(--c3-style-basic-fg-warning)]" },
  // GHOST off — transparent, text-only.
  { variant: "ghost", pressed: false, appearance: "neutral", class: "text-[var(--c3-style-basic-fg-neutral)]" },
  { variant: "ghost", pressed: false, appearance: "accent", class: "text-[var(--c3-style-basic-fg-accent)]" },
  { variant: "ghost", pressed: false, appearance: "success", class: "text-[var(--c3-style-basic-fg-success)]" },
  { variant: "ghost", pressed: false, appearance: "danger", class: "text-[var(--c3-style-basic-fg-danger)]" },
  { variant: "ghost", pressed: false, appearance: "warning", class: "text-[var(--c3-style-basic-fg-warning)]" },
] as const

/**
 * ON (set) per variant × appearance. cva compound variants.
 * Both variants paint the appearance SOFT-tint fill (neutral → accent swatch);
 * text = neutral→fg-accent, colors→fg-<swatch>. Outline keeps its off border;
 * ghost stays borderless.
 */
const onCompounds = [
  // OUTLINE on — soft fill + off-border retained.
  { variant: "outline", pressed: true, appearance: "neutral", class: "bg-[var(--c3-style-basic-bg-accent)] border-[var(--c3-style-basic-border-action)] text-[var(--c3-style-basic-fg-accent)]" },
  { variant: "outline", pressed: true, appearance: "accent", class: "bg-[var(--c3-style-basic-bg-accent)] border-[var(--c3-style-basic-border-accent)] text-[var(--c3-style-basic-fg-accent)]" },
  { variant: "outline", pressed: true, appearance: "success", class: "bg-[var(--c3-style-basic-bg-success)] border-[var(--c3-style-basic-border-success)] text-[var(--c3-style-basic-fg-success)]" },
  { variant: "outline", pressed: true, appearance: "danger", class: "bg-[var(--c3-style-basic-bg-danger)] border-[var(--c3-style-basic-border-danger)] text-[var(--c3-style-basic-fg-danger)]" },
  { variant: "outline", pressed: true, appearance: "warning", class: "bg-[var(--c3-style-basic-bg-warning)] border-[var(--c3-style-basic-border-warning)] text-[var(--c3-style-basic-fg-warning)]" },
  // GHOST on — soft fill, borderless.
  { variant: "ghost", pressed: true, appearance: "neutral", class: "bg-[var(--c3-style-basic-bg-accent)] text-[var(--c3-style-basic-fg-accent)]" },
  { variant: "ghost", pressed: true, appearance: "accent", class: "bg-[var(--c3-style-basic-bg-accent)] text-[var(--c3-style-basic-fg-accent)]" },
  { variant: "ghost", pressed: true, appearance: "success", class: "bg-[var(--c3-style-basic-bg-success)] text-[var(--c3-style-basic-fg-success)]" },
  { variant: "ghost", pressed: true, appearance: "danger", class: "bg-[var(--c3-style-basic-bg-danger)] text-[var(--c3-style-basic-fg-danger)]" },
  { variant: "ghost", pressed: true, appearance: "warning", class: "bg-[var(--c3-style-basic-bg-warning)] text-[var(--c3-style-basic-fg-warning)]" },
] as const

const focusCompounds = (Object.keys(focusRing) as ToggleAppearance[]).map((a) => ({
  appearance: a,
  class: focusRing[a],
}))

/**
 * Text ToggleButton — labeled, sm/md/lg. Sizes mirror Button's non-icon sizes
 * (Figma sm 28h / md 32h / lg 36h; px 8/12/16; py 8/8/12; min-w 56/64/80; L3/L2/L2 text).
 */
export const toggleButtonVariants = cva(baseClasses, {
  variants: {
    variant: { outline: "", ghost: "" },
    appearance: { neutral: "", accent: "", success: "", danger: "", warning: "" },
    // `pressed` = Figma Toggled on/off.
    pressed: { true: "", false: "" },
    size: {
      sm: "gap-[var(--c3-style-spacing-4)] px-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-8)] min-w-[var(--c3-style-width-w-56)] h-[var(--c3-style-height-h-28)] text-c3-bold-label-l3 [&_svg:not([class*='size-'])]:size-3",
      md: "gap-[var(--c3-style-spacing-8)] px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-8)] min-w-[var(--c3-style-width-w-64)] h-[var(--c3-style-height-h-32)] text-c3-bold-label-l2",
      lg: "gap-[var(--c3-style-spacing-8)] px-[var(--c3-style-spacing-16)] py-[var(--c3-style-spacing-12)] min-w-[var(--c3-style-width-w-80)] h-[var(--c3-style-height-h-36)] text-c3-bold-label-l2",
    },
  },
  compoundVariants: [...offCompounds, ...onCompounds, ...focusCompounds],
  defaultVariants: { variant: "outline", appearance: "neutral", pressed: false, size: "md" },
})

/**
 * Icon-only ToggleIconButton — square, no label, sm/md/lg. Square sizes mirror
 * Button icon sizes (Figma sm 28 / md 32 / lg 36 square; icon 16px, centered).
 * Figma centers a 16px icon in each square (icon inset 6/8/10 = padding), which the
 * fixed w/h + flex centering reproduces exactly; there is no min-width and no gap.
 * (Figma lg padding is 10px, a t--spacing-2,5 step with no matching --c3-style-*
 * role token — centering a 16px glyph in the 36px box yields the same 10px inset,
 * so no padding token is needed. See toggle-button.md Constraints.)
 */
export const toggleIconButtonVariants = cva(baseClasses, {
  variants: {
    variant: { outline: "", ghost: "" },
    appearance: { neutral: "", accent: "", success: "", danger: "", warning: "" },
    pressed: { true: "", false: "" },
    size: {
      sm: "gap-0 w-[var(--c3-style-width-w-28)] h-[var(--c3-style-height-h-28)] [&_svg:not([class*='size-'])]:size-4",
      md: "gap-0 w-[var(--c3-style-width-w-32)] h-[var(--c3-style-height-h-32)] [&_svg:not([class*='size-'])]:size-4",
      lg: "gap-0 w-[var(--c3-style-width-w-36)] h-[var(--c3-style-height-h-36)] [&_svg:not([class*='size-'])]:size-4",
    },
  },
  compoundVariants: [...offCompounds, ...onCompounds, ...focusCompounds],
  defaultVariants: { variant: "outline", appearance: "neutral", pressed: false, size: "md" },
})

export type { ToggleAppearance }
