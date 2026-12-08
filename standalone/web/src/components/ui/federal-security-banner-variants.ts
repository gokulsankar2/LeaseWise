import { cva } from "class-variance-authority"

/**
 * FederalSecurityBanner cva — the 8 classification-level fills (Figma set
 * 44549-311). Colors reference the raw palette tokens the Figma node consumes.
 * Kept in a sibling module so the component file exports only components (React
 * Fast Refresh: react-refresh/only-export-components). Exported as
 * `federalSecurityBannerVariants` for consumers composing the base classes.
 */
export const federalSecurityBannerVariants = cva(
  // base: full-width 3-col grid bar; L4 bold label type; ellipsis-truncated.
  [
    "grid w-full grid-cols-3 items-center gap-[var(--c3-style-spacing-8)]",
    "px-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-4)]",
    "overflow-hidden font-sans text-c3-bold-label-l4 select-none",
  ].join(" "),
  {
    variants: {
      securityLevel: {
        unclassified: "bg-[var(--color-green-600)] text-[var(--color-base-white)]",
        "protected-a": "bg-[var(--color-sky-600)] text-[var(--color-base-white)]",
        "protected-b": "bg-[var(--color-fuschia-600)] text-[var(--color-base-white)]",
        "protected-c": "bg-[var(--color-violet-700)] text-[var(--color-base-white)]",
        confidential: "bg-[var(--color-blue-700)] text-[var(--color-base-white)]",
        secret: "bg-[var(--color-red-600)] text-[var(--color-base-white)]",
        "top-secret": "bg-[var(--color-orange-500)] text-[var(--color-base-white)]",
        "top-secret-sci": "bg-[var(--color-yellow-400)] text-[var(--color-base-black)]",
      },
    },
    defaultVariants: {
      securityLevel: "unclassified",
    },
  }
)
