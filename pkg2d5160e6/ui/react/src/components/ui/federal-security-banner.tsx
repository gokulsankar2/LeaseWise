import * as React from "react"
import { type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { federalSecurityBannerVariants as bannerVariants } from "./federal-security-banner-variants"

/**
 * c3 FederalSecurityBanner — the classification bar pinned to the top/bottom of
 * a federal application viewport (Figma component set 44549-311, "Federal
 * Security Banner").
 *
 * ALWAYS used as a matching PAIR: one banner pinned to the top edge of the
 * screen and an identical one pinned to the bottom. It is never shown alone —
 * the top and bottom bars frame the entire application shell (see region A in
 * the Constructing Screens guide).
 *
 * Structure (from the Figma node): a full-width bar, `px-8 py-4`, laid out as a
 * 3-column grid with an 8px gap. Column 1 = a left context slot (the Figma
 * sample reads `C3 AI Dev Team  |  john.doe@email.com`), column 2 = the centered
 * classification label, column 3 = an empty spacer so the label stays optically
 * centered. All text is the C3 Bold/Label/L4 style (Inter, 10px / 10px lh /
 * weight 600), truncated with ellipsis.
 *
 * The eight `securityLevel` values map 1:1 to the Figma variants. Figma's
 * variant SYMBOL names carry legacy typos ("Confidental", "Security Level7/8");
 * the source of truth is the rendered center label + fill each variant paints,
 * captured below:
 *
 *   securityLevel        Figma variant           label               bg / fg
 *   -------------------  ----------------------  ------------------  -----------------------
 *   unclassified (def)   Unclassified            UNCLASSIFIED        green-600  / white
 *   protected-a          Protected               PROTECTED A         sky-600    / white
 *   protected-b          Security Level7         PROTECTED B         fuschia-600/ white
 *   protected-c          Security Level8         PROTECTED C         violet-700 / white
 *   confidential         Confidental             CONFIDENTIAL        blue-700   / white
 *   secret               Secret (Demo Only)      SECRET              red-600    / white
 *   top-secret           Top Secret              TOP SECRET          orange-500 / white
 *   top-secret-sci       Top Secret // SCI       TOP SECRET // SCI   yellow-400 / BLACK
 *
 * Colors reference the raw palette tokens (var(--color-*)) the Figma node
 * consumes, resolved in tokens.css to the exact hexes read from the node.
 * (cva variants live in ./federal-security-banner-variants for Fast Refresh.)
 */

type FederalSecurityLevel =
  | "unclassified"
  | "protected-a"
  | "protected-b"
  | "protected-c"
  | "confidential"
  | "secret"
  | "top-secret"
  | "top-secret-sci"

// The center classification label rendered for each level (read from Figma).
const SECURITY_LEVEL_LABELS: Record<FederalSecurityLevel, string> = {
  unclassified: "UNCLASSIFIED",
  "protected-a": "PROTECTED A",
  "protected-b": "PROTECTED B",
  "protected-c": "PROTECTED C",
  confidential: "CONFIDENTIAL",
  secret: "SECRET",
  "top-secret": "TOP SECRET",
  "top-secret-sci": "TOP SECRET // SCI",
}

type FederalSecurityBannerProps = React.ComponentProps<"div"> &
  VariantProps<typeof bannerVariants> & {
    /**
     * Left context slot (Figma column 1). Typically the current user / team —
     * the Figma sample shows `C3 AI Dev Team  |  john.doe@email.com`. Omit to
     * leave the column empty.
     */
    context?: React.ReactNode
  }

// React 19: ref flows through props spread — no forwardRef needed.
function FederalSecurityBanner({
  className,
  securityLevel = "unclassified",
  context,
  ...props
}: FederalSecurityBannerProps) {
  const level: FederalSecurityLevel = securityLevel ?? "unclassified"

  return (
    <div
      data-slot="federal-security-banner"
      data-security-level={level}
      role="note"
      aria-label={`Security classification: ${SECURITY_LEVEL_LABELS[level]}`}
      className={cn(bannerVariants({ securityLevel: level }), className)}
      {...props}
    >
      {/* Column 1 — left context (user / team). */}
      <div className="col-start-1 flex min-w-0 items-center">
        <span className="truncate">{context}</span>
      </div>
      {/* Column 2 — centered classification label. */}
      <div className="col-start-2 flex min-w-0 items-center justify-center">
        <span className="truncate text-center">{SECURITY_LEVEL_LABELS[level]}</span>
      </div>
      {/* Column 3 — empty spacer that keeps the label optically centered. */}
      <div className="col-start-3" aria-hidden="true" />
    </div>
  )
}

export { FederalSecurityBanner }
export type { FederalSecurityBannerProps, FederalSecurityLevel }
