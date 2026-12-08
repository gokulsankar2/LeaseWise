import * as React from "react"

import { DataGridFilterPopover } from "@/components/ui/data-grid-filter"
import {
  activeFilterKeys,
  dataGridValueOptions,
  describeFilter,
  filterDataGridRows,
  type DataGridColumnFilter,
  type DataGridFilterColumn,
  type DataGridFilterState,
} from "@/components/ui/data-grid-filter-model"

/**
 * useDataGridFilters — consumer-owned filter state for DataGrid.
 *
 * One hook drives BOTH filter surfaces + the result band:
 *   - Column header filters (default way to filter): spread `headProps(key)` on
 *     a <DataGridHead>. It wires the funnel toggle, its active state, and the
 *     Filter by Condition / Filter by Values popover.
 *   - Quick filters (optional, action row): any control you like (Combobox,
 *     MultiSelectInput, SegmentedButton…) bound with `getValues(key)` / `setValues(key, …)`.
 *     A quick filter IS that column's "values" filter — the header popover and
 *     the quick filter stay in sync, and they produce ONE pill.
 *   - Result band: render `pills` inside <DataGridFilterResult> (it hides itself
 *     when empty). Each pill's onRemove clears that column's filter.
 *
 * Rules (user-approved 2026-10-06):
 *   - Per column, condition XOR values (applying one replaces the other).
 *   - All active columns combine with AND.
 *   - "Filter by Values" lists values CASCADING: those still present after the
 *     OTHER columns' filters (a column's own filter doesn't hide its own options).
 *   - Filtering runs on the FULL dataset — page after filtering (and reset to page 1).
 *
 *   const filters = useDataGridFilters(ROWS, COLUMNS)
 *   const visible = sort.sortRows(filters.rows, accessors)
 *   <DataGridHead {...sort.headProps("status")} {...filters.headProps("status")}>Status</DataGridHead>
 */
export type DataGridFilterPill<K extends string> = { key: K; label: string; onRemove: () => void }

export type DataGridFilters<Row, K extends string> = {
  /** Rows passing every active filter (original order). */
  rows: Row[]
  /** Active filter per column key. */
  filters: Partial<Record<K, DataGridColumnFilter>>
  /** Number of columns with an active filter. */
  activeCount: number
  isActive: (key: K) => boolean
  getFilter: (key: K) => DataGridColumnFilter | null
  /** Set (or with null, clear) one column's filter. */
  setFilter: (key: K, filter: DataGridColumnFilter | null) => void
  clear: (key: K) => void
  clearAll: () => void
  /** Quick-filter binding: the column's included values ([] when none / a condition is active). */
  getValues: (key: K) => string[]
  /** Quick-filter binding: include these values ([] clears the filter). */
  setValues: (key: K, values: string[]) => void
  /** Cascading value list for a column: `{ value, label }[]`, sorted. */
  valueOptions: (key: K) => { value: string; label: string }[]
  /** One pill per active column for <DataGridFilterResult>. */
  pills: DataGridFilterPill<K>[]
  /** Spread onto <DataGridHead>: filterable + filterActive + filterPopover. */
  headProps: (key: K) => {
    filterable: true
    filterActive: boolean
    filterPopover: (api: { close: () => void }) => React.ReactNode
  }
}

export function useDataGridFilters<Row, K extends string>(
  data: readonly Row[],
  columns: readonly DataGridFilterColumn<Row, K>[],
  initial: Partial<Record<K, DataGridColumnFilter>> = {},
): DataGridFilters<Row, K> {
  const [filters, setFilters] = React.useState<DataGridFilterState<K>>(initial)

  const active = activeFilterKeys(columns, filters)
  const columnFor = (key: K) => columns.find((c) => c.key === key)

  // No manual memo: the React Compiler caches this on [data, columns, filters].
  const rows = filterDataGridRows(data, columns, filters)

  const setFilter = (key: K, filter: DataGridColumnFilter | null) => {
    setFilters((prev) => {
      const next = { ...prev }
      if (filter == null || (filter.kind === "values" && filter.values.length === 0)) delete next[key]
      else next[key] = filter
      return next
    })
  }

  const clear = (key: K) => setFilter(key, null)
  const clearAll = () => setFilters({})

  const getFilter = (key: K) => filters[key] ?? null
  const getValues = (key: K) => {
    const f = filters[key]
    return f?.kind === "values" ? f.values : []
  }
  const setValues = (key: K, values: string[]) => setFilter(key, { kind: "values", values })

  const valueOptions = (key: K) => dataGridValueOptions(data, columns, filters, key)

  const pills: DataGridFilterPill<K>[] = active.map((k) => ({
    key: k,
    label: describeFilter(columnFor(k)!, filters[k]!),
    onRemove: () => clear(k),
  }))

  const headProps = (key: K) => {
    const col = columnFor(key)
    return {
      filterable: true as const,
      filterActive: filters[key] != null,
      filterPopover: ({ close }: { close: () => void }) =>
        col
          ? React.createElement(DataGridFilterPopover, {
              label: col.label,
              type: col.type ?? "text",
              filter: filters[key] ?? null,
              valueOptions: valueOptions(key),
              onApply: (f) => setFilter(key, f),
              onReset: () => clear(key),
              onClose: close,
            })
          : null,
    }
  }

  return {
    rows,
    filters,
    activeCount: active.length,
    isActive: (key) => filters[key] != null,
    getFilter,
    setFilter,
    clear,
    clearAll,
    getValues,
    setValues,
    valueOptions,
    pills,
    headProps,
  }
}
