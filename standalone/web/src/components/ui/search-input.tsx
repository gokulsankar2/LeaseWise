import * as React from "react"
import { Search, X } from "lucide-react"
import { TextInput } from "./text-input"

/**
 * c3 SearchInput — audited against Figma node 43547-5166 (parity: 2026-09-29).
 *
 * A specialization of <TextInput> with a baked-in left Search icon. The right slot
 * is Figma's optional `rightIcon` property (default off): pass `showClear` to
 * render a Clear (X) button that appears once the field has a value.
 *
 * PARITY NOTE: `showClear` defaults to FALSE to match Figma's `rightIcon`
 * (default false). The Clear button + its X glyph are a code affordance
 * (Figma's sample slot glyph is a crossed-out magnifier); it is opt-in, so the
 * default render matches Figma exactly. Read Only (Figma State=Read Only) is
 * exposed via the inherited `readOnly` prop — it strips the chrome and
 * suppresses the clear button. See figma-parity/components/search-input.json.
 * Same size/state API as <TextInput>; filled colors match Figma (placeholder
 * fg-secondary, value fg-primary).
 */

type SearchInputProps = Omit<React.ComponentProps<typeof TextInput>, "leftIcon" | "rightIcon"> & {
  /**
   * Render a Clear (X) button on the right when the field has a value.
   * Default `false` (matches Figma `rightIcon` default). Ignored when `readOnly`.
   */
  showClear?: boolean
  /** Called when the user clicks the clear button. */
  onClear?: () => void
}

function SearchInput({
  value,
  defaultValue,
  showClear = false,
  onClear,
  readOnly,
  placeholder = "Search",
  ...props
}: SearchInputProps) {
  const [internal, setInternal] = React.useState(defaultValue ?? "")
  const current = value !== undefined ? value : internal
  const hasValue = String(current ?? "").length > 0

  const handleClear = () => {
    setInternal("")
    onClear?.()
  }

  // Read Only strips the chrome and is not editable, so the clear affordance
  // never applies (matches Figma State=Read Only, which has no right icon).
  const showClearButton = showClear && hasValue && !readOnly

  return (
    <TextInput
      {...props}
      readOnly={readOnly}
      placeholder={placeholder}
      value={current}
      onChange={(e) => {
        if (value === undefined) setInternal(e.target.value)
        props.onChange?.(e)
      }}
      leftIcon={<Search />}
      rightIcon={
        showClearButton ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={handleClear}
            className="inline-flex shrink-0 items-center justify-center text-[var(--c3-style-basic-fg-secondary)] transition-colors hover:text-[var(--c3-style-basic-fg-primary)] focus-visible:outline-none"
          >
            <X className="size-4" />
          </button>
        ) : undefined
      }
    />
  )
}

export { SearchInput }
