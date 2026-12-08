import * as React from "react"
import { cn } from "@/lib/utils"
import "./textarea.scss"

/**
 * c3 TextAreaInput — verified against Figma node 3928-2374.
 *
 * Multi-line text input. Same `appearance` model as <TextInput> but no `size`
 * prop (single padding scheme: 12 inline / 8 block). Text uses P2 *regular*
 * (vs TextInput's P2 *bold*). All 3 appearances (default/success/danger) support
 * the same interaction states (hover, focus, disabled) via CSS pseudo classes
 * — see textarea.scss. Resize is height-only (`resize-y`).
 *
 * Theming (bg, border per appearance, focus ring, disabled) lives in
 * textarea.scss.
 */

type TextAreaInputAppearance = "default" | "success" | "danger"

type TextAreaInputProps = React.ComponentProps<"textarea"> & {
  appearance?: TextAreaInputAppearance
}

function TextAreaInput({ className, appearance, ...props }: TextAreaInputProps) {
  const resolvedAppearance: TextAreaInputAppearance = appearance ?? "default"
  return (
    <textarea
      data-slot="textarea"
      data-appearance={resolvedAppearance}
      className={cn(
        "textarea",
        `textarea--appearance-${resolvedAppearance}`,
        "flex w-full",
        "font-sans text-c3-regular-body-p2",
        "min-h-[60px] resize-y",
        className,
      )}
      {...props}
    />
  )
}

export { TextAreaInput }
export type { TextAreaInputAppearance }
