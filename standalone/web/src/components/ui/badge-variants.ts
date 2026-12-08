import { cva } from "class-variance-authority"

/**
 * Badge cva variants (base layout — non-thematic; theme lives in badge.scss).
 * Kept in a sibling module so badge.tsx exports only components (React Fast
 * Refresh: react-refresh/only-export-components). Import from here directly.
 */
export const badgeVariants = cva(
  // base layout — non-thematic; theme lives in badge.scss
  [
    "inline-flex shrink-0 items-center justify-center",
    // No `border` here: the outline variant draws its stroke as an INSET outline
    // (see badge.scss) so it doesn't add to the badge's intrinsic height — matching
    // Figma's inside-stroke (no +1px box growth). Filled variants have no stroke.
    "font-sans text-c3-regular-label-l3 whitespace-nowrap select-none outline-none",
    // gap is size-dependent (lives in the size variant): Figma 326-2134 draws
    // sm with a 2px content gap (--spacing-05) and md with 4px (--spacing-1).
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
  ].join(" "),
  {
    variants: {
      size: {
        // sm: 6px inline / 2px block / 2px gap · md: 8px inline / 6px block / 4px gap (Figma 326-2134)
        sm: "gap-[var(--c3-style-spacing-2)] px-[var(--c3-style-spacing-6)] py-[var(--c3-style-spacing-2)]",
        md: "gap-[var(--c3-style-spacing-4)] px-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-6)]",
      },
      shape: {
        square: "rounded-[var(--c3-style-border-radius-4)]",
        round: "rounded-[var(--c3-style-border-radius-rounded)]",
      },
    },
    defaultVariants: {
      // sm is the default (dense places: table rows, lists, cards). Use md where
      // there's room, such as a page header. Changed from md on 2026-10-13.
      size: "sm",
      shape: "square",
    },
  }
)
