import * as React from "react"
import { Clock } from "lucide-react"

import { TextInput } from "./text-input"
import { parseTime, formatTime } from "./time-picker-utils"

/**
 * c3 TimePicker — verified against Figma node 43568-20274 ("Input/Time Picker").
 *
 * A typed text field (no popover): the user types any valid time and it is
 * validated on blur and normalized to the canonical `hh:mm:ss A` string
 * (e.g. "10:30:00 AM"). Placeholder is always "00:00:00 AM".
 *
 * Composes <TextInput> directly, so it inherits every size / appearance / focus /
 * hover / disabled / read-only style from input.scss — there is no
 * time-picker.scss.
 *   size:        "sm" | "md" | "lg"            — default "md".
 *   appearance:  "default" | "success" | "danger".
 *   readOnly:    Figma State=Read Only — strips chrome, renders the value as
 *                plain text; not editable, so no validation runs.
 *   rightIcon:   Figma trailing-icon slot (instance-swap). Off by default.
 * A persistent Clock icon sits in Input's leading slot.
 *
 * On blur: valid → normalized string via onChange; empty → onChange(null);
 * invalid → keeps the text, forces appearance="danger", onChange(null).
 */

type TimePickerAppearance = "default" | "success" | "danger"

type TimePickerProps = Omit<
  React.ComponentProps<"input">,
  "size" | "type" | "value" | "defaultValue" | "onChange"
> & {
  size?: "sm" | "md" | "lg"
  appearance?: TimePickerAppearance
  /** Controlled canonical time string, e.g. "10:30:00 AM". */
  value?: string
  /** Uncontrolled initial value. */
  defaultValue?: string
  /** Fires on blur: canonical string when valid, null when empty or invalid. */
  onChange?: (value: string | null) => void
  placeholder?: string
  /**
   * Figma State=Read Only. Renders the value as plain text (no bg/border/inline
   * padding via input.scss `.input--readonly`); the field is not editable, so
   * blur validation is skipped.
   */
  readOnly?: boolean
  /** Figma trailing-icon slot (instance-swap). A 16px icon after the value. */
  rightIcon?: React.ReactNode
}

function TimePicker({
  size,
  appearance = "default",
  value,
  defaultValue,
  onChange,
  placeholder = "00:00:00 AM",
  disabled,
  readOnly,
  rightIcon,
  onBlur,
  ...props
}: TimePickerProps) {
  const isControlled = value !== undefined
  const [text, setText] = React.useState<string>(value ?? defaultValue ?? "")
  const [invalid, setInvalid] = React.useState(false)

  // Sync a controlled value in (and clear any stale error) when it changes,
  // without a setState-in-effect cascade — adjust during render on the frame the
  // prop flips (React's "storing information from previous renders" pattern).
  const [prevValue, setPrevValue] = React.useState(value)
  if (isControlled && value !== prevValue) {
    setPrevValue(value)
    setText(value ?? "")
    setInvalid(false)
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    // Read-only fields aren't editable, so there's nothing to (re)validate.
    if (readOnly) {
      onBlur?.(e)
      return
    }
    const raw = text.trim()
    if (raw === "") {
      setInvalid(false)
      onChange?.(null)
    } else {
      const parts = parseTime(raw)
      if (parts) {
        const canonical = formatTime(parts)
        setText(canonical)
        setInvalid(false)
        onChange?.(canonical)
      } else {
        setInvalid(true)
        onChange?.(null)
      }
    }
    onBlur?.(e)
  }

  const effectiveAppearance: TimePickerAppearance = invalid ? "danger" : appearance

  return (
    <TextInput
      data-slot="time-picker"
      size={size}
      appearance={effectiveAppearance}
      disabled={disabled}
      readOnly={readOnly}
      leftIcon={<Clock />}
      rightIcon={rightIcon}
      placeholder={placeholder}
      inputMode="numeric"
      aria-invalid={invalid || undefined}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        if (invalid) setInvalid(false)
      }}
      onBlur={handleBlur}
      {...props}
    />
  )
}

export { TimePicker }
export type { TimePickerAppearance }
