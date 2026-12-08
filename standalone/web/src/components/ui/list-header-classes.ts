import { cn } from "@/lib/utils"

/**
 * Shared label/value class recipes — the single source of truth for List Header
 * typography, consumed both by list-header.tsx and by embedders (e.g. MetricTile)
 * so the label/value block cannot drift between them.
 *
 * Kept in this sibling module (not list-header.tsx) so the component file only
 * exports components — a non-component export there breaks React Fast Refresh
 * (react-refresh/only-export-components). Re-exported from list-header.tsx so the
 * public import path (`@/components/ui/list-header`) is unchanged.
 *
 * - `labelEmphasis` false → P3 12/16 regular fg-secondary; true → L3 12/12
 *   medium fg-primary + py-0.5 (Figma `Label Emphasis`).
 * - the plain value is P3 12/16; `valueEmphasis` toggles only its COLOR
 *   (primary ↔ secondary). Figma models the value text style as a swappable
 *   `List/TextTypography` slot, so embedders may override it (MetricTile → H4).
 */
export function listHeaderLabelClass(labelEmphasis: boolean): string {
  return labelEmphasis
    ? "text-c3-regular-label-l3 py-0.5 text-[var(--c3-style-basic-fg-primary)]"
    : "text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]"
}

export function listHeaderValueClass(valueEmphasis: boolean): string {
  return cn(
    "text-c3-regular-body-p3",
    valueEmphasis
      ? "text-[var(--c3-style-basic-fg-primary)]"
      : "text-[var(--c3-style-basic-fg-secondary)]",
  )
}
