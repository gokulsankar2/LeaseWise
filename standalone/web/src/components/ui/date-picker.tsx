"use client"

import * as React from "react"
import { Calendar as CalendarIcon, ChevronDown, X } from "lucide-react"
import { type VariantProps } from "class-variance-authority"
import { useControllableState } from "@/lib/use-controllable-state"
import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { Calendar } from "./calendar"
import { inputWrapperVariants } from "./input-variants"
// The trigger composes the `.input` BEM classes for ALL base styling (border,
// bg, radius, size/height, hover, focus ring, appearance, disabled). Those
// rules live in input.scss — import it here so a standalone DatePicker (no
// sibling <Input> on the page) is styled. Without this the trigger renders as
// bare text (no border/fill/height) — see date-picker Figma 43547-4611.
import "./input.scss"
import "./date-picker.scss"

/**
 * c3 DatePicker — audited against Figma nodes 43547-4611 (Date Picker) and
 * 43547-4984 (Multi Date Picker) on 2026-09-29.
 *
 * The trigger composes the `.input` BEM classes for all base visuals (border,
 * bg, radius, size, hover, focus ring, appearance, disabled); those rules live
 * in input.scss, imported above so a standalone DatePicker is fully styled.
 *
 * The trigger inherits all visual from <Input> (size, appearance, hover,
 * focus, disabled, border, bg) by composing the same `.input` BEM classes.
 * Leading icon = calendar; trailing area shows chevron-down always plus an
 * X (clear) button when the picker has a value. "Filled" (has-value) is
 * reflected via `data-filled="true"` on the value span — derived from the
 * current value, never exposed as a prop.
 *
 * Modes:
 *   <DatePicker />              — single date
 *   <DateRangePicker />         — date range
 *
 * Theming lives in input.scss; date-picker.scss only owns the popover-content
 * reset and the placeholder-vs-filled value color toggle.
 */

type DatePickerAppearance = "default" | "success" | "danger"

function formatDate(d?: Date): string {
  if (!d) return ""
  const mm = String(d.getMonth() + 1).padStart(2, "0")
  const dd = String(d.getDate()).padStart(2, "0")
  const yyyy = d.getFullYear()
  return `${mm}/${dd}/${yyyy}`
}

type TriggerProps = React.ComponentProps<"button"> & {
  size?: VariantProps<typeof inputWrapperVariants>["size"]
  appearance: DatePickerAppearance
  hasValue: boolean
  label: string
  placeholder: string
  onClear: () => void
}

const DatePickerTrigger = function DatePickerTrigger({
  size,
  appearance,
  disabled,
  hasValue,
  label,
  placeholder,
  onClear,
  className,
  ref,
  onKeyDown,
  ...rest
}: TriggerProps & { ref?: React.Ref<HTMLButtonElement> }) {
  const handleClearPointerDown = (e: React.PointerEvent) => {
    // Stop the popover trigger from toggling on this same pointer event.
    e.preventDefault()
    e.stopPropagation()
  }
  const handleClearClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    onClear()
  }
  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled}
      data-appearance={appearance}
      className={cn(
        "input",
        `input--appearance-${appearance}`,
        inputWrapperVariants({ size }),
        "date-picker cursor-pointer text-left",
        className,
      )}
      {...rest}
      // Keyboard path for the clear X (which can't be a nested <button>):
      // Delete / Backspace on the focused trigger clears the value.
      aria-keyshortcuts={hasValue ? "Delete Backspace" : undefined}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.defaultPrevented || !hasValue || disabled) return
        if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault()
          onClear()
        }
      }}
    >
      <span className="input__icon inline-flex shrink-0">
        <CalendarIcon />
      </span>
      <span
        data-filled={hasValue || undefined}
        className={cn(
          "date-picker__value",
          "min-w-0 flex-1 truncate",
        )}
      >
        {hasValue ? label : placeholder}
      </span>
      {hasValue && (
        // Pointer shortcut only, hidden from assistive tech: it sits inside the
        // trigger <button> (no nested controls), and keyboard users clear with
        // Delete / Backspace on the trigger (see onKeyDown above).
        // engineering-ignore E1 -- pointer-only twin of the trigger's Delete/Backspace shortcut
        <span
          aria-hidden="true"
          onPointerDown={handleClearPointerDown}
          onClick={handleClearClick}
          className="input__icon date-picker__clear inline-flex shrink-0 cursor-pointer"
        >
          <X />
        </span>
      )}
      <span className="input__icon inline-flex shrink-0">
        <ChevronDown />
      </span>
    </button>
  )
}

// --- Single date ---------------------------------------------------------

type DatePickerProps = {
  size?: VariantProps<typeof inputWrapperVariants>["size"]
  appearance?: DatePickerAppearance
  value?: Date
  defaultValue?: Date
  onChange?: (date: Date | undefined) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  /** Controlled popover open state. Omit to let the picker manage it. */
  open?: boolean
  /** Initial open state when uncontrolled. Default `false`. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function DatePicker({
  value,
  defaultValue,
  onChange,
  placeholder = "MM/DD/YYYY",
  disabled,
  size,
  appearance,
  className,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
}: DatePickerProps) {
  // Owned here (not left to Radix) so picking a date can close it in BOTH
  // modes — `onOpenChange(false)` alone never closed an uncontrolled picker.
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
  const [internal, setInternal] = React.useState<Date | undefined>(defaultValue)
  const current = value !== undefined ? value : internal
  const hasValue = !!current
  const resolvedAppearance: DatePickerAppearance = appearance ?? "default"

  const handleSelect = (d: Date | undefined) => {
    if (value === undefined) setInternal(d)
    onChange?.(d)
    if (d) setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <DatePickerTrigger
          size={size}
          appearance={resolvedAppearance}
          disabled={disabled}
          hasValue={hasValue}
          label={formatDate(current)}
          placeholder={placeholder}
          onClear={() => handleSelect(undefined)}
          className={className}
        />
      </PopoverTrigger>
      <PopoverContent className="date-picker__popover w-auto min-w-[var(--radix-popover-trigger-width)]" align="start"
        // Named for its job, not the trigger (whose name is the current date).
        aria-label="Choose date"
      >
        {/* Menu is at least the input's width (global input-menu rule); `fill`
            widens the day columns evenly instead of leaving empty space. */}
        <Calendar
          fill
          mode="single"
          selected={current}
          onSelect={handleSelect}
          defaultMonth={current}
        />
      </PopoverContent>
    </Popover>
  )
}

// --- Date range ----------------------------------------------------------

type DateRange = { from?: Date; to?: Date }

type DateRangePickerProps = {
  size?: VariantProps<typeof inputWrapperVariants>["size"]
  appearance?: DatePickerAppearance
  value?: DateRange
  defaultValue?: DateRange
  onChange?: (range: DateRange | undefined) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  /** Controlled popover open state. Omit to let the picker manage it. */
  open?: boolean
  /** Initial open state when uncontrolled. Default `false`. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function DateRangePicker({
  value,
  defaultValue,
  onChange,
  placeholder = "MM/DD/YYYY - MM/DD/YYYY",
  disabled,
  size,
  appearance,
  className,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
}: DateRangePickerProps) {
  // See DatePicker: owned here so completing a range closes it in both modes.
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
  const [internal, setInternal] = React.useState<DateRange | undefined>(defaultValue)
  const current = value !== undefined ? value : internal
  const hasValue = !!current?.from
  const resolvedAppearance: DatePickerAppearance = appearance ?? "default"

  const handleSelect = (r: DateRange | undefined) => {
    if (value === undefined) setInternal(r)
    onChange?.(r)
    if (r?.from && r?.to) setOpen(false)
  }

  const label = hasValue
    ? current?.to
      ? `${formatDate(current.from)} - ${formatDate(current.to)}`
      : formatDate(current?.from)
    : ""

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <DatePickerTrigger
          size={size}
          appearance={resolvedAppearance}
          disabled={disabled}
          hasValue={hasValue}
          label={label}
          placeholder={placeholder}
          onClear={() => handleSelect(undefined)}
          className={className}
        />
      </PopoverTrigger>
      <PopoverContent className="date-picker__popover w-auto min-w-[var(--radix-popover-trigger-width)]" align="start"
        aria-label="Choose date range"
      >
        {/* Menu is at least the input's width (global input-menu rule); `fill`
            widens the day columns evenly instead of leaving empty space. */}
        <Calendar
          fill
          mode="range"
          selected={current as never}
          onSelect={handleSelect as never}
          numberOfMonths={2}
          resetOnSelect
          defaultMonth={current?.from}
        />
      </PopoverContent>
    </Popover>
  )
}

export { DatePicker, DateRangePicker }
export type { DatePickerAppearance }
