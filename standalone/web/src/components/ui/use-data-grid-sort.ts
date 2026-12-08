import * as React from "react"

import type { SortDirection } from "@/components/ui/data-grid"

/**
 * useDataGridSort — consumer-owned, single-column sort state for DataGrid.
 *
 * DataGrid is presentational: `<DataGridHead sortDirection onSort>` renders the
 * arrow and emits a click; it never sorts rows. This hook owns WHICH column is
 * sorted and in which direction, and sorts any row array for you, so every
 * sortable column works the same way without hand-rolled state per page.
 *
 *   const sort = useDataGridSort<"name" | "amount">({ key: "name", direction: "asc" })
 *   const rows = sort.sortRows(data, { name: (r) => r.name, amount: (r) => r.amount })
 *   <DataGridHead {...sort.headProps("name")}>Name</DataGridHead>
 *   <DataGridHead align="right" {...sort.headProps("amount")}>Amount</DataGridHead>
 *
 * Click cycle (one column at a time):
 *   - a column that is NOT the sorted one → ascending (the previous column resets);
 *   - the sorted column → asc → desc → unsorted (original order).
 *
 * `sortRows` compares numbers numerically and everything else with
 * `localeCompare(…, { numeric: true })`, so "Item 2" sorts before "Item 10".
 * It is stable and never mutates the input. With a paged grid, sort the FULL
 * (filtered) dataset, then slice the page.
 */
export type DataGridSortState<K extends string> = { key: K; direction: Exclude<SortDirection, null> } | null

export type DataGridSortValue = string | number | Date | null | undefined

export type DataGridSort<K extends string> = {
  /** The sorted column + direction, or null when unsorted. */
  state: DataGridSortState<K>
  /** The arrow state for one column: "asc" / "desc" on the sorted column, else null. */
  directionFor: (key: K) => SortDirection
  /** Advance the click cycle for `key` (wire to `<DataGridHead onSort>`). */
  toggle: (key: K) => void
  /** Set the sort directly (null = unsorted). */
  setState: (state: DataGridSortState<K>) => void
  /** Spread onto a header: `{ sortDirection, onSort }`. */
  headProps: (key: K) => { sortDirection: SortDirection; onSort: () => void }
  /** Return a sorted copy of `rows` using the accessor for the sorted column. */
  sortRows: <Row>(rows: readonly Row[], accessors: Partial<Record<K, (row: Row) => DataGridSortValue>>) => Row[]
}

function compareValues(a: DataGridSortValue, b: DataGridSortValue): number {
  // Empty values always sink to the bottom-most position for ascending order.
  if (a == null || a === "") return b == null || b === "" ? 0 : 1
  if (b == null || b === "") return -1
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime()
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" })
}

/**
 * Pure sort used by `useDataGridSort().sortRows` — exported for tests and for
 * consumers that keep sort state elsewhere. Stable, never mutates `rows`, and
 * keeps empty values last in BOTH directions.
 */
export function sortDataGridRows<Row, K extends string>(
  rows: readonly Row[],
  state: DataGridSortState<K>,
  accessors: Partial<Record<K, (row: Row) => DataGridSortValue>>,
): Row[] {
  const get = state ? accessors[state.key] : undefined
  if (!state || !get) return [...rows]
  const sign = state.direction === "asc" ? 1 : -1
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const va = get(a.row)
      const vb = get(b.row)
      const aEmpty = va == null || va === ""
      const bEmpty = vb == null || vb === ""
      if (aEmpty || bEmpty) return aEmpty === bEmpty ? a.index - b.index : aEmpty ? 1 : -1
      return sign * compareValues(va, vb) || a.index - b.index
    })
    .map(({ row }) => row)
}

/** The click cycle: another column → asc; the sorted column → asc → desc → unsorted. */
export function nextDataGridSortState<K extends string>(prev: DataGridSortState<K>, key: K): DataGridSortState<K> {
  if (prev == null || prev.key !== key) return { key, direction: "asc" }
  if (prev.direction === "asc") return { key, direction: "desc" }
  return null
}

export function useDataGridSort<K extends string>(initial: DataGridSortState<K> = null): DataGridSort<K> {
  const [state, setState] = React.useState<DataGridSortState<K>>(initial)

  const toggle = (key: K) => {
    setState((prev) => nextDataGridSortState(prev, key))
  }

  const directionFor = (key: K): SortDirection => (state != null && state.key === key ? state.direction : null)

  const headProps = (key: K) => ({ sortDirection: directionFor(key), onSort: () => toggle(key) })

  const sortRows = <Row,>(rows: readonly Row[], accessors: Partial<Record<K, (row: Row) => DataGridSortValue>>): Row[] =>
      sortDataGridRows(rows, state, accessors)

  return { state, directionFor, toggle, setState, headProps, sortRows }
}
