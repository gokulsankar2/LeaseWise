import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuItem,
} from "./dropdown-menu"
import "./combo-input.scss"

/**
 * c3 ComboInput — built against Figma "Combo Input" set 414-13265
 * (size sm|md|lg × Filled no|yes × State Default|Focus|Success|Danger|Disabled).
 *
 * An input group: a bordered frame that joins a flexible text field with one or
 * two adjoined segments (typically a select, e.g. the `https://` protocol or
 * the `.com` TLD in the canonical URL example). The frame owns the single
 * border + radius; each segment paints the `--c3-style-basic-bg-input` fill and
 * is divided from its neighbors by a 1px separator. The text field flexes to
 * fill; the leading/trailing segments hug their content.
 *
 * Compose it:
 *   <ComboInput
 *     leading={<ComboInputSelect value="https://" options={…} />}
 *     trailing={<ComboInputSelect value=".com" options={…} />}
 *   >
 *     <ComboInputField placeholder="yoururl" />
 *   </ComboInput>
 *
 * `leading` / `trailing` are optional (Figma `inputLeft` / `inputRight`) — a
 * ComboInput with only one, or neither, is valid. The children slot is the
 * flexible middle; pass a `ComboInputField` (or any input you wire yourself).
 *
 * State → prop map (Figma State axis):
 *   Default                     → appearance="default"
 *   Focus (accent 2px ring)     → driven by :focus-within (not a prop)
 *   Success (success 2px ring)  → appearance="success"
 *   Danger (error 2px ring)     → appearance="danger"
 *   Disabled (opacity 50%)      → disabled
 * `Filled` (placeholder vs value) is a runtime input state, not a prop.
 *
 * Theming (frame bg/border, segment fill, separators, focus/semantic ring,
 * disabled opacity, per-size padding) lives in combo-input.scss.
 */

type ComboInputSize = "sm" | "md" | "lg"
type ComboInputAppearance = "default" | "success" | "danger"

const ComboInputSizeContext = React.createContext<ComboInputSize>("md")

/**
 * Which edge of the frame a select segment sits on, so its dropdown menu aligns
 * to that edge: a leading segment opens left-aligned (`align="start"`), a
 * trailing segment opens right-aligned (`align="end"`) so the menu stays tied to
 * the control instead of overhanging its right edge. `ComboInput` sets this for
 * the `leading` / `trailing` slots; a select used on its own defaults to `start`.
 */
type ComboInputSide = "leading" | "trailing"
const ComboInputSideContext = React.createContext<ComboInputSide>("leading")

type ComboInputProps = Omit<React.ComponentProps<"div">, "size"> & {
  /** Height/padding scale — sm 28 · md 32 · lg 36. Default `md`. */
  size?: ComboInputSize
  /** Semantic validation color (success/danger ring). Default `default`. */
  appearance?: ComboInputAppearance
  /** Fades + blocks the whole frame (Figma State=Disabled). */
  disabled?: boolean
  /** Leading adjoined segment (Figma `inputLeft`) — usually a `ComboInputSelect`. */
  leading?: React.ReactNode
  /** Trailing adjoined segment (Figma `inputRight`) — usually a `ComboInputSelect`. */
  trailing?: React.ReactNode
  /** The flexible middle — a `ComboInputField` (or your own wired input). */
  children?: React.ReactNode
}

function ComboInputSeparator() {
  return (
    <div
      aria-hidden
      data-slot="combo-input-separator"
      className="combo-input__separator w-px self-stretch shrink-0"
    />
  )
}

function ComboInput({
  className,
  size = "md",
  appearance = "default",
  disabled = false,
  leading,
  trailing,
  children,
  ...props
}: ComboInputProps) {
  return (
    <ComboInputSizeContext.Provider value={size}>
      <div
        data-slot="combo-input"
        data-size={size}
        data-appearance={appearance}
        data-disabled={disabled || undefined}
        className={cn(
          "combo-input",
          `combo-input--size-${size}`,
          `combo-input--appearance-${appearance}`,
          disabled && "combo-input--disabled",
          "flex w-72 items-stretch overflow-hidden",
          "font-sans text-c3-regular-body-p2",
          className,
        )}
        {...props}
      >
        {leading != null && (
          <>
            <ComboInputSideContext.Provider value="leading">
              {leading}
            </ComboInputSideContext.Provider>
            <ComboInputSeparator />
          </>
        )}
        {children}
        {trailing != null && (
          <>
            <ComboInputSeparator />
            <ComboInputSideContext.Provider value="trailing">
              {trailing}
            </ComboInputSideContext.Provider>
          </>
        )}
      </div>
    </ComboInputSizeContext.Provider>
  )
}

/**
 * ComboInputField — the flexible text segment (Figma "Text Input"). A bare,
 * transparent `<input>` on the segment fill; flexes to fill the row. Takes all
 * native input props (placeholder, value, onChange, …).
 */
type ComboInputFieldProps = Omit<React.ComponentProps<"input">, "size">

function ComboInputField({ className, disabled, ...props }: ComboInputFieldProps) {
  return (
    <div
      data-slot="combo-input-field"
      className="combo-input__segment flex min-w-0 flex-1 items-center"
    >
      <input
        disabled={disabled}
        className={cn("combo-input__field-input min-w-0 flex-1", className)}
        {...props}
      />
    </div>
  )
}

/**
 * ComboInputSelect — an adjoined select segment (Figma "Combobox", a label +
 * chevron-down). Hugs its content; stays inline in the frame. Clicking it opens
 * an Ion dropdown menu (DropdownMenu = Popover + Listbox) of single-select
 * options; the chosen row is marked selected (menuitemradio semantics). Pass
 * `options` and the usual value / defaultValue / onValueChange.
 */
type ComboInputSelectOption = {
  value: string
  label?: React.ReactNode
  disabled?: boolean
}

type ComboInputSelectProps = {
  /** Option list for the menu. */
  options?: readonly ComboInputSelectOption[]
  /** Controlled selected value. */
  value?: string
  /** Uncontrolled initial value (defaults to the first option). */
  defaultValue?: string
  /** Fired with the newly-selected value. */
  onValueChange?: (value: string) => void
  disabled?: boolean
  /** Placeholder shown when nothing is selected. */
  placeholder?: React.ReactNode
  /**
   * Which edge the dropdown menu aligns to. By default a select in `ComboInput`'s
   * `leading` slot aligns `start` and one in `trailing` aligns `end` (so the menu
   * stays tied to the segment rather than overhanging). Pass to override.
   */
  align?: "start" | "center" | "end"
  /** Accessible name for the trigger button. */
  "aria-label"?: string
  className?: string
}

function ComboInputSelect({
  options,
  value,
  defaultValue,
  onValueChange,
  disabled,
  placeholder,
  align: alignProp,
  "aria-label": ariaLabel,
  className,
}: ComboInputSelectProps) {
  const side = React.useContext(ComboInputSideContext)
  const align = alignProp ?? (side === "trailing" ? "end" : "start")
  const optionList = options ?? []
  const [current, setCurrent] = useControllableState<string | undefined>(
    value,
    defaultValue ?? optionList[0]?.value,
  )
  const currentLabel =
    optionList.find((o) => o.value === current)?.label ?? current ?? placeholder

  const commit = (next: string) => {
    setCurrent(next)
    onValueChange?.(next)
  }

  return (
    <div
      data-slot="combo-input-select"
      className="combo-input__segment flex shrink-0 items-stretch"
    >
      <DropdownMenu matchTriggerWidth align={align} sideOffset={4}>
        <DropdownMenuTrigger>
          <button
            type="button"
            disabled={disabled}
            aria-label={ariaLabel}
            className={cn(
              "combo-input__select-trigger flex min-w-0 flex-1 items-center gap-[var(--c3-style-spacing-8)]",
              "cursor-pointer disabled:cursor-not-allowed",
              className,
            )}
          >
            <span className="min-w-0 truncate whitespace-nowrap">{currentLabel}</span>
            <ChevronDown aria-hidden className="combo-input__select-icon size-4 shrink-0" />
          </button>
        </DropdownMenuTrigger>
        {optionList.map((o) => (
          <DropdownMenuItem
            key={o.value}
            value={o.value}
            label={typeof o.label === "string" || o.label == null ? (o.label ?? o.value) : o.label}
            selected={o.value === current}
            disabled={o.disabled}
            onSelect={() => commit(o.value)}
          />
        ))}
      </DropdownMenu>
    </div>
  )
}

export { ComboInput, ComboInputField, ComboInputSelect }
export type {
  ComboInputProps,
  ComboInputFieldProps,
  ComboInputSelectProps,
  ComboInputSelectOption,
  ComboInputSize,
  ComboInputAppearance,
}
