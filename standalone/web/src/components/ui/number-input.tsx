import * as React from "react"
import { Minus, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "./button"
import { TextInput } from "./text-input"
import "./number-input.scss"

/**
 * c3 NumberInput — verified against Figma node 43465-10609. A bordered frame
 * that owns the visible border + appearance styling, wrapping a <TextInput>
 * numeric field plus two ghost icon stepper Buttons. Figma's `Value Type` axis
 * drives two structurally different layouts:
 *
 *   valueType="integer" (Figma "Integer", node 43536:2663) — steppers FLANK a
 *     CENTER-aligned field:  [− btn] [ 0.00 ] [+ btn]. No unit slots.
 *   valueType="float"   (Figma "Float / Others", node 51471:9038) — a
 *     RIGHT-aligned field, then both steppers GROUPED on the right split by a
 *     vertical hairline separator:  [ 0.00 | Unit ] [− btn] | [+ btn].
 *     Adds optional unitLeft / unitRight text slots (Figma fg-secondary).
 *
 * The frame contributes the visible border + focus ring + appearance color; the
 * inner <TextInput> contributes text + placeholder color from the shared Input
 * token cascade.
 */

type NumberInputSize = "sm" | "md" | "lg"
type NumberInputAppearance = "default" | "success" | "danger"
type NumberInputValueType = "integer" | "float"

const FRAME_HEIGHT: Record<NumberInputSize, string> = {
  sm: "h-7",
  md: "h-8",
  lg: "h-9",
}

const BUTTON_SIZE: Record<NumberInputSize, "icon-sm" | "icon-md" | "icon-lg"> = {
  sm: "icon-sm",
  md: "icon-md",
  lg: "icon-lg",
}

type NumberInputProps = Omit<React.ComponentProps<"input">, "size" | "type"> & {
  size?: NumberInputSize
  appearance?: NumberInputAppearance
  /**
   * Figma `Value Type` axis. `"integer"` (default) → steppers flank a centered
   * field. `"float"` → right-aligned field with both steppers grouped on the
   * right, separated by a vertical hairline. Only `"float"` exposes the unit slots.
   */
  valueType?: NumberInputValueType
  incrementButtons?: boolean
  /** `float` only — inline text before the value (Figma "Unit Left"). */
  unitLeft?: React.ReactNode
  /** `float` only — inline text after the value (Figma "Unit Right"). */
  unitRight?: React.ReactNode
  onIncrement?: () => void
  onDecrement?: () => void
}

function NumberInput({
  className,
  size = "md",
  appearance,
  valueType = "integer",
  incrementButtons = true,
  unitLeft,
  unitRight,
  onIncrement,
  onDecrement,
  disabled,
  defaultValue,
  value,
  onChange,
  placeholder = "0.00",
  ...props
}: NumberInputProps) {
  const resolvedAppearance: NumberInputAppearance = appearance ?? "default"
  const isFloat = valueType === "float"

  const [internal, setInternal] = React.useState<string>(
    defaultValue !== undefined ? String(defaultValue) : "",
  )
  const current = value !== undefined ? String(value) : internal

  const emit = (next: string) => {
    if (value === undefined) setInternal(next)
    onChange?.({
      target: { value: next },
      currentTarget: { value: next },
    } as unknown as React.ChangeEvent<HTMLInputElement>)
  }

  const step = (delta: number) => {
    const n = Number(current || 0) || 0
    emit(String(n + delta))
  }

  const decrementButton = incrementButtons ? (
    <Button
      variant="ghost"
      appearance="neutral"
      size={BUTTON_SIZE[size]}
      aria-label="Decrease"
      onClick={() => (onDecrement ? onDecrement() : step(-1))}
      disabled={disabled}
      className="number-input__stepper"
    >
      <Minus />
    </Button>
  ) : null

  const incrementButton = incrementButtons ? (
    <Button
      variant="ghost"
      appearance="neutral"
      size={BUTTON_SIZE[size]}
      aria-label="Increase"
      onClick={() => (onIncrement ? onIncrement() : step(1))}
      disabled={disabled}
      className="number-input__stepper"
    >
      <Plus />
    </Button>
  ) : null

  const field = (
    <TextInput
      size={size}
      appearance="default"
      type="number"
      inputMode="numeric"
      disabled={disabled}
      value={current}
      onChange={(e) => emit(e.target.value)}
      placeholder={placeholder}
      leftIcon={isFloat && unitLeft != null ? <span className="number-input__unit">{unitLeft}</span> : undefined}
      rightIcon={isFloat && unitRight != null ? <span className="number-input__unit">{unitRight}</span> : undefined}
      className={cn(
        "number-input__field",
        "min-w-0 flex-1",
        isFloat ? "[&_input]:text-right" : "[&_input]:text-center",
        "[&_input]:[appearance:textfield]",
        "[&_input::-webkit-outer-spin-button]:appearance-none [&_input::-webkit-inner-spin-button]:appearance-none",
      )}
      {...props}
    />
  )

  return (
    <div
      data-slot="number-input"
      data-appearance={resolvedAppearance}
      data-size={size}
      data-value-type={valueType}
      className={cn(
        "number-input",
        `number-input--appearance-${resolvedAppearance}`,
        `number-input--${valueType}`,
        incrementButtons && "number-input--steppers",
        "flex w-full items-stretch overflow-hidden",
        FRAME_HEIGHT[size],
        className,
      )}
    >
      {isFloat ? (
        <>
          {field}
          {incrementButtons && (
            <>
              {decrementButton}
              <span aria-hidden className="number-input__divider" />
              {incrementButton}
            </>
          )}
        </>
      ) : (
        <>
          {decrementButton}
          {field}
          {incrementButton}
        </>
      )}
    </div>
  )
}

export { NumberInput }
export type { NumberInputAppearance, NumberInputValueType }
