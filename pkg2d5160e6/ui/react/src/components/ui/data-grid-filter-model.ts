/**
 * DataGrid filter model — pure types + logic (no React, no UI).
 *
 * Two filter kinds per column, MUTUALLY EXCLUSIVE (applying one replaces the other):
 *   - condition: one operator + 0/1/2 operand(s), e.g. Contains "abc", Between 10 and 20
 *   - values:    include rows whose value is one of the picked values
 *
 * Quick filters (action row) and the header "Filter by Values" tab are the SAME
 * filter for a column — they read/write `{ kind: "values" }`.
 *
 * Used by useDataGridFilters (state) and DataGridFilterPopover (UI).
 */

export type DataGridFilterType = "text" | "number" | "date"

export type DataGridTextOperator =
  | "contains"
  | "notContains"
  | "is"
  | "isNot"
  | "startsWith"
  | "endsWith"
  | "isEmpty"
  | "isNotEmpty"
export type DataGridNumberOperator = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "between" | "isEmpty"
export type DataGridDateOperator = "on" | "before" | "after" | "between" | "isEmpty"
export type DataGridFilterOperator = DataGridTextOperator | DataGridNumberOperator | DataGridDateOperator

export type DataGridConditionFilter = {
  kind: "condition"
  operator: DataGridFilterOperator
  /** First operand. Text as typed; numbers as typed; dates as `YYYY-MM-DD`. */
  value?: string
  /** Second operand — only for `between`. */
  value2?: string
}
export type DataGridValuesFilter = { kind: "values"; values: string[] }
export type DataGridColumnFilter = DataGridConditionFilter | DataGridValuesFilter

export type DataGridFilterRawValue = string | number | Date | null | undefined

/** How a column is filtered. `accessor` reads the underlying data, not the rendered cell. */
export type DataGridFilterColumn<Row, K extends string = string> = {
  key: K
  /** Column name — shown in the result pill ("Status: Active, Paused"). */
  label: string
  /** Drives the condition list and operand inputs. Default `"text"`. */
  type?: DataGridFilterType
  accessor: (row: Row) => DataGridFilterRawValue
  /** Display text for one value (values list + pills). Default: String(value); dates MM/DD/YYYY. */
  formatValue?: (value: DataGridFilterRawValue) => string
}

type OperatorDef = {
  value: DataGridFilterOperator
  /** Menu label — Title Case (Typography best practices). */
  label: string
  /** Short form for the result pill. */
  short: string
  operands: 0 | 1 | 2
}

export const DATA_GRID_FILTER_OPERATORS: Record<DataGridFilterType, OperatorDef[]> = {
  text: [
    { value: "contains", label: "Contains", short: "contains", operands: 1 },
    { value: "notContains", label: "Does Not Contain", short: "does not contain", operands: 1 },
    { value: "is", label: "Is", short: "is", operands: 1 },
    { value: "isNot", label: "Is Not", short: "is not", operands: 1 },
    { value: "startsWith", label: "Starts With", short: "starts with", operands: 1 },
    { value: "endsWith", label: "Ends With", short: "ends with", operands: 1 },
    { value: "isEmpty", label: "Is Empty", short: "is empty", operands: 0 },
    { value: "isNotEmpty", label: "Is Not Empty", short: "is not empty", operands: 0 },
  ],
  number: [
    { value: "eq", label: "Equals", short: "=", operands: 1 },
    { value: "neq", label: "Does Not Equal", short: "≠", operands: 1 },
    { value: "gt", label: "Greater Than", short: ">", operands: 1 },
    { value: "gte", label: "Greater Than or Equal To", short: "≥", operands: 1 },
    { value: "lt", label: "Less Than", short: "<", operands: 1 },
    { value: "lte", label: "Less Than or Equal To", short: "≤", operands: 1 },
    { value: "between", label: "Between", short: "between", operands: 2 },
    { value: "isEmpty", label: "Is Empty", short: "is empty", operands: 0 },
  ],
  date: [
    { value: "on", label: "Is", short: "is", operands: 1 },
    { value: "before", label: "Before", short: "before", operands: 1 },
    { value: "after", label: "After", short: "after", operands: 1 },
    { value: "between", label: "Between", short: "between", operands: 2 },
    { value: "isEmpty", label: "Is Empty", short: "is empty", operands: 0 },
  ],
}

export function operatorDef(type: DataGridFilterType, operator: DataGridFilterOperator): OperatorDef | undefined {
  return DATA_GRID_FILTER_OPERATORS[type].find((o) => o.value === operator)
}

const pad = (n: number) => String(n).padStart(2, "0")

/** Local-date `YYYY-MM-DD` (the canonical string for date operands + value keys). */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** `YYYY-MM-DD` → local Date (midnight). */
export function fromDateKey(key: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined
}

function formatDateKey(key: string): string {
  const d = fromDateKey(key)
  return d ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}` : key
}

const isEmptyValue = (v: DataGridFilterRawValue) => v == null || (typeof v === "string" && v.trim() === "")

/** The canonical string a value is matched/listed by ("values" filters compare these). */
export function valueKey<Row>(_column: DataGridFilterColumn<Row>, raw: DataGridFilterRawValue): string {
  if (isEmptyValue(raw)) return ""
  if (raw instanceof Date) return toDateKey(raw)
  return String(raw)
}

/** Display text for one value key. */
export function formatValueKey<Row>(column: DataGridFilterColumn<Row>, key: string): string {
  if (key === "") return "(Empty)"
  if (column.formatValue) {
    const raw = column.type === "date" ? fromDateKey(key) : column.type === "number" ? Number(key) : key
    return column.formatValue(raw)
  }
  return column.type === "date" ? formatDateKey(key) : key
}

/** True when the filter has everything it needs to apply (e.g. Contains needs a value). */
export function isFilterComplete(type: DataGridFilterType, filter: DataGridColumnFilter): boolean {
  if (filter.kind === "values") return filter.values.length > 0
  const def = operatorDef(type, filter.operator)
  if (!def) return false
  const filled = (v?: string) => v != null && v.trim() !== "" && (type !== "number" || Number.isFinite(Number(v)))
  if (def.operands === 0) return true
  if (def.operands === 1) return filled(filter.value)
  return filled(filter.value) && filled(filter.value2)
}

/** Does one row's raw value pass the filter? */
export function matchesFilter<Row>(
  column: DataGridFilterColumn<Row>,
  raw: DataGridFilterRawValue,
  filter: DataGridColumnFilter,
): boolean {
  const type = column.type ?? "text"
  if (filter.kind === "values") return filter.values.includes(valueKey(column, raw))

  const { operator, value = "", value2 = "" } = filter
  if (operator === "isEmpty") return isEmptyValue(raw)
  if (operator === "isNotEmpty") return !isEmptyValue(raw)
  if (isEmptyValue(raw)) return operator === "notContains" || operator === "isNot" || operator === "neq"

  if (type === "number") {
    const n = typeof raw === "number" ? raw : Number(raw)
    const a = Number(value)
    const b = Number(value2)
    switch (operator) {
      case "eq": return n === a
      case "neq": return n !== a
      case "gt": return n > a
      case "gte": return n >= a
      case "lt": return n < a
      case "lte": return n <= a
      case "between": return n >= Math.min(a, b) && n <= Math.max(a, b)
      default: return true
    }
  }

  if (type === "date") {
    const k = valueKey(column, raw) // YYYY-MM-DD compares correctly as a string
    const [lo, hi] = value <= value2 ? [value, value2] : [value2, value]
    switch (operator) {
      case "on": return k === value
      case "before": return k < value
      case "after": return k > value
      case "between": return k >= lo && k <= hi
      default: return true
    }
  }

  const s = String(raw).toLowerCase()
  const q = value.toLowerCase()
  switch (operator) {
    case "contains": return s.includes(q)
    case "notContains": return !s.includes(q)
    case "is": return s === q
    case "isNot": return s !== q
    case "startsWith": return s.startsWith(q)
    case "endsWith": return s.endsWith(q)
    default: return true
  }
}

/** Result-pill text — Figma Row/Filter Result: "column name: value_A, value_B, value_C". */
export function describeFilter<Row>(column: DataGridFilterColumn<Row>, filter: DataGridColumnFilter): string {
  const type = column.type ?? "text"
  if (filter.kind === "values") {
    return `${column.label}: ${filter.values.map((v) => formatValueKey(column, v)).join(", ")}`
  }
  const def = operatorDef(type, filter.operator)
  const fmt = (v?: string) => (v == null ? "" : type === "date" ? formatDateKey(v) : v)
  if (!def) return column.label
  if (def.operands === 0) return `${column.label}: ${def.short}`
  if (def.operands === 2) return `${column.label}: ${def.short} ${fmt(filter.value)} and ${fmt(filter.value2)}`
  return `${column.label}: ${def.short} ${fmt(filter.value)}`
}

/* -----------------------------------------------------------------------------
   Whole-dataset helpers (pure) — used by useDataGridFilters, exported for tests
   and for consumers that keep filter state elsewhere.
   ----------------------------------------------------------------------------- */

/** Active filter per column key. */
export type DataGridFilterState<K extends string> = Partial<Record<K, DataGridColumnFilter>>

/** Keys with a filter set AND a matching column (stale keys ignored), in the order applied. */
export function activeFilterKeys<Row, K extends string>(
  columns: readonly DataGridFilterColumn<Row, K>[],
  filters: DataGridFilterState<K>,
): K[] {
  return (Object.keys(filters) as K[]).filter((k) => filters[k] != null && columns.some((c) => c.key === k))
}

/**
 * Rows passing every active filter (AND across columns), original order.
 * `except` skips one column's own filter — the cascading value list uses it so a
 * column's filter never hides its own options.
 */
export function filterDataGridRows<Row, K extends string>(
  data: readonly Row[],
  columns: readonly DataGridFilterColumn<Row, K>[],
  filters: DataGridFilterState<K>,
  except?: K,
): Row[] {
  const active = columns.filter((c) => c.key !== except && filters[c.key] != null)
  if (active.length === 0) return [...data]
  return data.filter((row) => active.every((c) => matchesFilter(c, c.accessor(row), filters[c.key]!)))
}

/**
 * Cascading "Filter by Values" list for one column: the values still present
 * after the OTHER columns' filters, plus any currently-included values. Sorted
 * (numbers numerically, text naturally), "(Empty)" last.
 */
export function dataGridValueOptions<Row, K extends string>(
  data: readonly Row[],
  columns: readonly DataGridFilterColumn<Row, K>[],
  filters: DataGridFilterState<K>,
  key: K,
): { value: string; label: string }[] {
  const col = columns.find((c) => c.key === key)
  if (!col) return []
  const keys = new Set<string>()
  for (const r of filterDataGridRows(data, columns, filters, key)) keys.add(valueKey(col, col.accessor(r)))
  const own = filters[key]
  if (own?.kind === "values") for (const v of own.values) keys.add(v)
  return [...keys]
    .sort((a, b) => {
      if (a === "") return 1
      if (b === "") return -1
      if (col.type === "number") return Number(a) - Number(b)
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
    })
    .map((v) => ({ value: v, label: formatValueKey(col, v) }))
}
