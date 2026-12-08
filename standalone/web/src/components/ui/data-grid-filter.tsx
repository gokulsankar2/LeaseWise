import * as React from "react"

import { ActionGroup } from "@/components/ui/action-group"
import { Button } from "@/components/ui/button"
import { Combobox, type ComboboxOption } from "@/components/ui/combobox"
import { DatePicker, DateRangePicker } from "@/components/ui/date-picker"
import { TextInput } from "@/components/ui/text-input"
import { InputFrame } from "@/components/ui/input-frame"
import { MultiSelectInput } from "@/components/ui/multi-select-input"
import { PopoverSurface, PopoverSurfaceBody } from "@/components/ui/popover"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DATA_GRID_FILTER_OPERATORS,
  fromDateKey,
  isFilterComplete,
  operatorDef,
  toDateKey,
  type DataGridColumnFilter,
  type DataGridFilterOperator,
  type DataGridFilterType,
} from "@/components/ui/data-grid-filter-model"

/**
 * DataGridFilterPopover — the content of a column header's filter popover
 * (Figma: Filter frame 52566-8379 · popover 52566-7556).
 *
 *   ┌ Filter by                                ┐   InputFrame
 *   │ [   Condition   |     Values      ]      │   boxed sm Tabs, width="fill"
 *   │ Condition                                │   InputFrame
 *   │ [Contains ▾]                             │   Combobox sm
 *   │ [value input(s)]                         │   Input sm: 0 / 1 / 2 operands
 *   │ ─ or ─ Values [chip × chip ×   ▾]        │   InputFrame + MultiSelectInput sm
 *   │ [Filter] [Reset] Cancel                  │   ActionGroup inline sm
 *   └──────────────────────────────────────────┘
 *
 * Every input in the popover is size `sm` and fills the 256px body.
 *
 * Behavior (user-approved 2026-10-06):
 *   - Condition and Values are mutually exclusive per column — Filter applies the
 *     ACTIVE tab's filter and replaces any other.
 *   - Filter: apply + close. Disabled until the active tab is complete.
 *   - Reset: remove this column's filter NOW; inputs clear; popover stays open.
 *   - Cancel: close and discard unapplied edits.
 *
 * Normally rendered for you by `useDataGridFilters().headProps(key)` → DataGridHead.
 */
type DataGridFilterPopoverProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Column name (used for accessible names). */
  label: string
  type?: DataGridFilterType
  /** The column's applied filter (null = none). Seeds the inputs. */
  filter: DataGridColumnFilter | null
  /** Values offered by "Filter by Values" (cascading: after the OTHER columns' filters). */
  valueOptions: ComboboxOption[]
  onApply: (filter: DataGridColumnFilter) => void
  onReset: () => void
  onClose: () => void
}

type Draft = { operator: DataGridFilterOperator; value: string; value2: string; values: string[] }

function initialDraft(type: DataGridFilterType, filter: DataGridColumnFilter | null): Draft {
  const first = DATA_GRID_FILTER_OPERATORS[type][0].value
  if (filter?.kind === "condition") {
    return { operator: filter.operator, value: filter.value ?? "", value2: filter.value2 ?? "", values: [] }
  }
  return { operator: first, value: "", value2: "", values: filter?.kind === "values" ? filter.values : [] }
}

function DataGridFilterPopover({
  label,
  type = "text",
  filter,
  valueOptions,
  onApply,
  onReset,
  onClose,
  className,
  ...props
}: DataGridFilterPopoverProps) {
  const [tab, setTab] = React.useState<"condition" | "values">(filter?.kind === "values" ? "values" : "condition")
  const [draft, setDraft] = React.useState<Draft>(() => initialDraft(type, filter))
  const operators = DATA_GRID_FILTER_OPERATORS[type]
  const operands = operatorDef(type, draft.operator)?.operands ?? 1

  const candidate: DataGridColumnFilter =
    tab === "values"
      ? { kind: "values", values: draft.values }
      : {
          kind: "condition",
          operator: draft.operator,
          ...(operands >= 1 ? { value: draft.value } : {}),
          ...(operands === 2 ? { value2: draft.value2 } : {}),
        }
  const complete = isFilterComplete(type, candidate)

  const apply = () => {
    if (!complete) return
    onApply(candidate)
    onClose()
  }
  const reset = () => {
    setDraft(initialDraft(type, null))
    onReset()
  }

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))

  const operandInputs = () => {
    if (operands === 0) return null
    if (type === "date") {
      // Date pickers always fill the popover body.
      if (operands === 2) {
        return (
          <DateRangePicker
            size="sm"
            className="w-full"
            value={{ from: fromDateKey(draft.value), to: fromDateKey(draft.value2) }}
            onChange={(r) => set({ value: r?.from ? toDateKey(r.from) : "", value2: r?.to ? toDateKey(r.to) : "" })}
          />
        )
      }
      return (
        <DatePicker
          size="sm"
          className="w-full"
          value={fromDateKey(draft.value)}
          onChange={(d) => set({ value: d ? toDateKey(d) : "" })}
        />
      )
    }
    const numeric = type === "number"
    const field = (key: "value" | "value2", placeholder: string, aria: string) => (
      <TextInput
        size="sm"
        value={draft[key]}
        onChange={(e) => set({ [key]: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Enter") apply()
        }}
        placeholder={placeholder}
        aria-label={aria}
        inputMode={numeric ? "decimal" : undefined}
      />
    )
    if (operands === 2) {
      // Two operands share the row equally and always fill it (each field
      // flex-1 + min-w-0 so neither overflows the 256px popover body).
      return (
        <div className="flex w-full items-center gap-[var(--c3-style-spacing-8)] [&>*]:min-w-0 [&>*]:flex-1">
          {field("value", "From", `${label} filter from`)}
          {field("value2", "To", `${label} filter to`)}
        </div>
      )
    }
    return field("value", "Value", `${label} filter value`)
  }

  return (
    // Figma 52566-7556 — the structured Ion Popover (set 43813-23546):
    // contentWidth=Contained, Overflow=No, Size-Spacing="12 - SM" (p-12 gap-12),
    // header slot OFF. The "Filter by" title is an InputFrame label INSIDE the
    // body (node 52566:7833), not the surface header — so there's no
    // PopoverSurfaceHeader; the whole panel is the Container slot (48926:102782).
    // The dialog role + name live on the PopoverContent (DataGridHead); this
    // panel is a named group, never a second dialog nested inside it.
    <PopoverSurface size="sm" contentWidth="contained" className={className} {...props}>
      {/* Container slot I52566:7556;48926:102782: the two InputFrames + the
          inline ActionGroup, stacked 16px apart (the slot's itemSpacing). */}
      <PopoverSurfaceBody
        data-slot="data-grid-filter-popover"
        className="c3-data-grid-filter-popover flex flex-col gap-[var(--c3-style-spacing-16)]"
        role="group"
        aria-label={`Filter ${label}`}
      >
        {/* Figma 52566-7556: an InputFrame "Filter by" whose input is fill-width
            boxed sm Tabs (Condition | Values). InputFrame defaults to w-72
            (288px) — every frame here is w-full to fill the body. */}
        <InputFrame label="Filter by" className="w-full">
          <Tabs
            variant="boxed"
            size="sm"
            width="fill"
            value={tab}
            onValueChange={(v) => setTab(v as "condition" | "values")}
          >
            <TabsList aria-label="Filter by">
              <TabsTrigger value="condition">Condition</TabsTrigger>
              <TabsTrigger value="values">Values</TabsTrigger>
            </TabsList>
          </Tabs>
        </InputFrame>

        {tab === "condition" ? (
          // One InputFrame "Condition" holding the operator Combobox and its
          // operand input(s), stacked 8px apart (Figma 52585-9882). All sm.
          <InputFrame label="Condition" className="w-full">
            <div className="flex w-full flex-col gap-[var(--c3-style-spacing-8)]">
              <Combobox
                size="sm"
                clearable={false}
                options={operators.map((o) => ({ value: o.value, label: o.label }))}
                value={draft.operator}
                onValueChange={(v) => v && set({ operator: v as DataGridFilterOperator })}
              />
              {operandInputs()}
            </div>
          </InputFrame>
        ) : (
          <InputFrame label="Values" className="w-full">
            {/* Grows with the selection, but never past 5 rows of chips — the
                rest collapse into a "+N" pill (popovers must stay compact). */}
            <MultiSelectInput
              size="sm"
              maxRows={5}
              options={valueOptions}
              values={draft.values}
              onValuesChange={(values) => set({ values })}
            />
          </InputFrame>
        )}

        <ActionGroup
          scenario="inline"
          size="sm"
          primary={<Button variant="solid" appearance="accent" onClick={apply} disabled={!complete}>Filter</Button>}
          secondary={<Button variant="outline" appearance="neutral" onClick={reset}>Reset</Button>}
          tertiary={<Button variant="ghost" appearance="neutral" onClick={onClose}>Cancel</Button>}
        />
      </PopoverSurfaceBody>
    </PopoverSurface>
  )
}

export { DataGridFilterPopover }
export type { DataGridFilterPopoverProps }
