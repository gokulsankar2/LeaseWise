import { cva } from "class-variance-authority"

/**
 * Button cva variants — 20 visual combinations (variant × appearance) plus size
 * and focus-ring axes. Color, hover/pressed overlay, focus ring, and disabled
 * all live here as Tailwind classes referencing --c3-style-* tokens.
 *
 * Kept in a sibling module so button.tsx exports only components (React Fast
 * Refresh: react-refresh/only-export-components). Import from here directly.
 */
export const buttonVariants = cva(
  [
    // layout
    "group/button relative isolate inline-flex shrink-0 items-center justify-center",
    "border border-solid border-transparent",
    "rounded-[var(--c3-style-border-radius-4)]",
    "font-sans text-c3-bold-label-l2 whitespace-nowrap select-none outline-none",
    "transition-[background-color,color,border-color] duration-[120ms] ease-[ease]",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    // hover/pressed overlay — a translucent layer painted over the base bg. Inset is set PER VARIANT
    // (below), but ALL variants use -inset-px + rounded-[inherit] so the darken reaches the button's
    // true border-box edge with the outer 4px corner. Figma draws each hover state as ONE rounded rect
    // (fill + border share the corner, fill edge-to-edge): solid/soft/ghost have a transparent border,
    // and outline's ~5%-black bg-hover fill (#0a0a0a0d, node 3585:8470) also spans the whole shape under
    // its opaque accent border — 5% black over #2563eb is negligible, so the border stays pure while the
    // fill corner matches the border corner. See references/tailwind-styling-gotchas.md (Gotcha 2).
    "after:content-[''] after:absolute after:pointer-events-none",
    "after:bg-transparent after:transition-[background-color] after:duration-[120ms]",
    "hover:after:bg-[var(--c3-style-basic-bg-hover)] active:after:bg-[var(--c3-style-basic-bg-pressed)]",
    // disabled (native + aria)
    "disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed",
    "aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:cursor-not-allowed",
    // loading also sets disabled/aria-disabled (to block clicks), but it is BUSY, not
    // unavailable — keep it full-opacity. 3-part selector outranks the 2-part disabled ones.
    "[&[data-loading][disabled]]:opacity-100 [&[data-loading][aria-disabled]]:opacity-100 [&[data-loading]]:cursor-wait",
  ].join(" "),
  {
    variants: {
      size: {
        // Icons stay 16px at sm: every sm Left icon and the Solid/Outline/Ghost Right icons
        // are 16×16 at y=6 in the 28px box (e.g. 3750:50742 solid, 3750:55283 outline,
        // 3750:57578 ghost). The base `size-4` applies. Soft sm is the one exception:
        // its Right icon is 12×12 (compound variant below).
        sm: "gap-[var(--c3-style-spacing-4)] px-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-8)] min-w-[var(--c3-style-width-w-56)] h-[var(--c3-style-height-h-28)] text-c3-bold-label-l3",
        md: "gap-[var(--c3-style-spacing-8)] px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-8)] min-w-[var(--c3-style-width-w-64)] h-[var(--c3-style-height-h-32)]",
        lg: "gap-[var(--c3-style-spacing-8)] px-[var(--c3-style-spacing-16)] py-[var(--c3-style-spacing-12)] min-w-[var(--c3-style-width-w-80)] h-[var(--c3-style-height-h-36)]",
        "icon-sm": "w-[var(--c3-style-width-w-28)] h-[var(--c3-style-height-h-28)]",
        "icon-md": "w-[var(--c3-style-width-w-32)] h-[var(--c3-style-height-h-32)]",
        "icon-lg": "w-[var(--c3-style-width-w-36)] h-[var(--c3-style-height-h-36)]",
      },
      variant: {
        // Transparent-border variants: overlay at -inset-px (border-box outer edge), so its
        // rounded-[inherit] (4px) is concentric with the button's outer 4px corner.
        solid: "after:-inset-px after:rounded-[inherit]",
        soft: "after:-inset-px after:rounded-[inherit]",
        // Figma's outline hover (node 3585:8470) is ONE rounded rect: the ~5%-black bg-hover fill
        // (#0a0a0a0d) and the 1px accent border share the same 4px corner, fill painted edge-to-edge
        // (border included). So the overlay must match the button's OUTER 4px corner, not a smaller
        // nested curve — -inset-px + rounded-[inherit] like the other variants. (A 3px inset overlay
        // rendered the hover fill's corners tighter than the border, the mismatch this fixes.)
        outline: "bg-transparent after:-inset-px after:rounded-[inherit]",
        ghost: "bg-transparent after:-inset-px after:rounded-[inherit]",
      },
      appearance: {
        // "neutral" (Figma name) consumes the existing shadow-ring-secondary token —
        // that IS the neutral ring; only the appearance is renamed, not the token.
        neutral: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-secondary)]",
        accent: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-accent)]",
        success: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-success)]",
        danger: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-danger)]",
        warning: "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-warning)]",
      },
    },
    compoundVariants: [
      // SOLID — bold inverse fill, inverse text
      { variant: "solid", appearance: "accent", class: "bg-[var(--c3-style-basic-bg-accent-inverse)] text-[var(--c3-style-basic-fg-inverse)]" },
      { variant: "solid", appearance: "neutral", class: "bg-[var(--c3-style-basic-bg-neutral-inverse)] text-[var(--c3-style-basic-fg-inverse)]" },
      { variant: "solid", appearance: "success", class: "bg-[var(--c3-style-basic-bg-success-inverse)] text-[var(--c3-style-basic-fg-inverse)]" },
      { variant: "solid", appearance: "danger", class: "bg-[var(--c3-style-basic-bg-danger-inverse)] text-[var(--c3-style-basic-fg-inverse)]" },
      { variant: "solid", appearance: "warning", class: "bg-[var(--c3-style-basic-bg-warning-inverse)] text-[var(--c3-style-basic-fg-inverse)]" },
      // SOFT — subtle tint bg, appearance text
      { variant: "soft", appearance: "accent", class: "bg-[var(--c3-style-basic-bg-accent)] text-[var(--c3-style-basic-fg-accent)]" },
      { variant: "soft", appearance: "neutral", class: "bg-[var(--c3-style-basic-bg-secondary)] text-[var(--c3-style-basic-fg-neutral)]" },
      { variant: "soft", appearance: "success", class: "bg-[var(--c3-style-basic-bg-success)] text-[var(--c3-style-basic-fg-success)]" },
      { variant: "soft", appearance: "danger", class: "bg-[var(--c3-style-basic-bg-danger)] text-[var(--c3-style-basic-fg-danger)]" },
      { variant: "soft", appearance: "warning", class: "bg-[var(--c3-style-basic-bg-warning)] text-[var(--c3-style-basic-fg-warning)]" },
      // OUTLINE — transparent fill (base), appearance border + text. Focus adds the soft
      // fill Figma draws under the ring (Outline Button 3585:8372 + Outline Icon Button
      // 3622:7689 focus variants, every size): basic/bg/accent · secondary (neutral) ·
      // success · danger · warning.
      { variant: "outline", appearance: "accent", class: "border-[var(--c3-style-basic-border-accent)] text-[var(--c3-style-basic-fg-accent)] focus-visible:bg-[var(--c3-style-basic-bg-accent)]" },
      { variant: "outline", appearance: "neutral", class: "border-[var(--c3-style-basic-border-action)] text-[var(--c3-style-basic-fg-neutral)] focus-visible:bg-[var(--c3-style-basic-bg-secondary)]" },
      { variant: "outline", appearance: "success", class: "border-[var(--c3-style-basic-border-success)] text-[var(--c3-style-basic-fg-success)] focus-visible:bg-[var(--c3-style-basic-bg-success)]" },
      { variant: "outline", appearance: "danger", class: "border-[var(--c3-style-basic-border-danger)] text-[var(--c3-style-basic-fg-danger)] focus-visible:bg-[var(--c3-style-basic-bg-danger)]" },
      { variant: "outline", appearance: "warning", class: "border-[var(--c3-style-basic-border-warning)] text-[var(--c3-style-basic-fg-warning)] focus-visible:bg-[var(--c3-style-basic-bg-warning)]" },
      // GHOST — text only. Focus adds the same soft fill (Ghost Button 3586:2736 + Ghost
      // Icon Button 3622:9610 focus variants, every size).
      { variant: "ghost", appearance: "accent", class: "text-[var(--c3-style-basic-fg-accent)] focus-visible:bg-[var(--c3-style-basic-bg-accent)]" },
      { variant: "ghost", appearance: "neutral", class: "text-[var(--c3-style-basic-fg-neutral)] focus-visible:bg-[var(--c3-style-basic-bg-secondary)]" },
      { variant: "ghost", appearance: "success", class: "text-[var(--c3-style-basic-fg-success)] focus-visible:bg-[var(--c3-style-basic-bg-success)]" },
      { variant: "ghost", appearance: "danger", class: "text-[var(--c3-style-basic-fg-danger)] focus-visible:bg-[var(--c3-style-basic-bg-danger)]" },
      { variant: "ghost", appearance: "warning", class: "text-[var(--c3-style-basic-fg-warning)] focus-visible:bg-[var(--c3-style-basic-bg-warning)]" },
      // SOFT sm — the Right icon is 12×12 at y=8 (centered in 28px) on all 25 Soft sm
      // variants (3750:53134; every appearance × state); the Left icon stays 16×16.
      // User decision 2026-10-19: follow Figma. An explicit `size-*` class still wins.
      { variant: "soft", size: "sm", class: "[&>[data-icon=inline-end]_svg:not([class*='size-'])]:size-3" },
    ],
    defaultVariants: {
      size: "md",
      // Fallback only — every Button must set `variant` + `appearance` explicitly
      // (library rule; see button.md → Usage). Ghost neutral = tertiary, the lowest
      // emphasis, so a Button that forgets its props can never out-shout the primary.
      variant: "ghost",
      appearance: "neutral",
    },
  }
)
