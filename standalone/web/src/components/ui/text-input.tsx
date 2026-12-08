import * as React from "react"
import { type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { inputWrapperVariants as inputLayout } from "./input-variants"
import "./input.scss"

/**
 * c3 TextInput — verified against Figma node 43439-7640 (parity: verified).
 * Approved deviation: the :hover overlay in input.scss (--c3-style-basic-bg-hover)
 * is code-added; Figma's State axis has no Hover variant (kept as an
 * interactive affordance; see figma-parity/components/text-input.json).
 *
 * Prop vocabulary (canonical for the c3 system):
 *   size:        "sm" | "md" | "lg" — default "md", or the size an enclosing
 *                <TextInputSizeProvider> sets (e.g. AiChatQuestion → "sm"). An
 *                explicit `size` prop always wins.
 *   appearance:  "default" | "success" | "danger" — semantic palette swatch.
 *                Interaction states (hover, focus, disabled) are CSS-driven
 *                via :hover / :focus-within / [disabled], not props.
 *   readOnly:    boolean — Figma State=Read Only. Strips the chrome (no bg, no
 *                border, no inline padding) so the value reads as plain text
 *                while keeping the per-size height/py. Mutually exclusive with
 *                the interactive states (it can't be focused/edited); when set,
 *                `appearance` no longer paints a border. Passes native readOnly.
 *   leftIcon, rightIcon: ReactNode slots for inline 16px icons.
 *
 * Theming (bg, border per appearance, focus ring, disabled opacity) lives in
 * input.scss — see references/scss-bem-convention.md.
 */

type TextInputAppearance = "default" | "success" | "danger"
type TextInputSize = "sm" | "md" | "lg"

// Default size for every <TextInput> beneath a provider (a surface whose Figma
// draws all its text inputs at one size). Never exported — use TextInputSizeProvider.
const TextInputSizeContext = React.createContext<TextInputSize | undefined>(undefined)

/** Sets the default `size` of every `<TextInput>` inside it. An explicit `size` prop still wins. */
function TextInputSizeProvider({ size, children }: { size: TextInputSize; children?: React.ReactNode }) {
  return <TextInputSizeContext.Provider value={size}>{children}</TextInputSizeContext.Provider>
}

type TextInputProps = Omit<React.ComponentProps<"input">, "size"> &
  VariantProps<typeof inputLayout> & {
    appearance?: TextInputAppearance
    leftIcon?: React.ReactNode
    rightIcon?: React.ReactNode
  }

function TextInput({
  className,
  size,
  appearance,
  leftIcon,
  rightIcon,
  disabled,
  readOnly,
  ...props
}: TextInputProps) {
  const inheritedSize = React.useContext(TextInputSizeContext)
  const resolvedSize: TextInputSize = size ?? inheritedSize ?? "md"
  const resolvedAppearance: TextInputAppearance = appearance ?? "default"
  return (
    <div
      data-slot="input"
      data-appearance={resolvedAppearance}
      data-size={resolvedSize}
      data-readonly={readOnly || undefined}
      className={cn(
        "input",
        readOnly ? "input--readonly" : `input--appearance-${resolvedAppearance}`,
        inputLayout({ size: resolvedSize }),
        className,
      )}
    >
      {leftIcon != null && <span className="input__icon inline-flex shrink-0">{leftIcon}</span>}
      <input
        disabled={disabled}
        readOnly={readOnly}
        className={cn(
          "input__field",
          "min-w-0 flex-1",
        )}
        {...props}
      />
      {rightIcon != null && <span className="input__icon inline-flex shrink-0">{rightIcon}</span>}
    </div>
  )
}

export { TextInput, TextInputSizeProvider }
export type { TextInputAppearance, TextInputSize }
