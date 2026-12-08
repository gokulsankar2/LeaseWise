import { cva } from 'class-variance-authority';

/**
 * Spinner cva variants. Kept in a sibling module (not spinner.tsx) so the
 * component file only exports components — otherwise a non-component export
 * breaks React Fast Refresh (react-refresh/only-export-components). Re-exported
 * from spinner.tsx so the public import path is unchanged.
 *
 * FIGMA (Spinner/Icon, set 45367-5338): fixed 24×24, monochrome
 * `--basic-fg-primary` #0a0a0a. The Figma component has NO size axis and NO
 * tone axis — the `size` and `tone` variants below are code-only utility
 * EXTENSIONS (flagged as deviations in spinner.md + the parity registry). Their
 * DEFAULTS are set to the Figma truth: `base` = 24px, `tone` = fg-primary.
 */
export const spinnerVariants = cva('animate-spin', {
  variants: {
    size: {
      sm: 'size-3.5', // 14px
      md: 'size-4', // 16px
      lg: 'size-5', // 20px
      base: 'size-6', // 24px — matches the Figma Spinner/Icon size
      xl: 'size-7', // 28px
      // No size class — inherit the host slot's icon sizing (e.g. a Button /
      // Badge icon slot that sets `[&_svg]:size-*`). Use inside those slots.
      inherit: '',
    },
    tone: {
      // Figma truth: the spinner is monochrome fg-primary #0a0a0a.
      'fg-primary': 'text-[var(--c3-style-basic-fg-primary)]',
      // Code-only utility tones (no Figma basis — deviations):
      secondary: 'text-[var(--c3-style-basic-fg-secondary)]',
      accent: 'text-[var(--c3-style-basic-fg-accent)]',
      'on-accent': 'text-[var(--c3-style-basic-fg-inverse)]',
      danger: 'text-[var(--c3-style-basic-fg-danger)]',
      // No text-color class — inherit `currentColor` from the host (e.g. a
      // Button whose text color already drives its icon color). Use in slots.
      inherit: '',
    },
  },
  defaultVariants: { size: 'base', tone: 'fg-primary' },
});
