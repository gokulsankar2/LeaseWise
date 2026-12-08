import * as React from "react"

import type { DataGridColumnFilter, DataGridFilterColumn } from "@/components/ui/data-grid-filter-model"
import { useDataGridFilters, type DataGridFilters } from "@/components/ui/use-data-grid-filters"
import { useDataGridSelection, type DataGridSelection } from "@/components/ui/use-data-grid-selection"
import {
  useDataGridSort,
  type DataGridSort,
  type DataGridSortState,
  type DataGridSortValue,
} from "@/components/ui/use-data-grid-sort"

/**
 * useDataGrid — the ONE wiring of a DataGrid's data behavior. Every feature
 * works together the same way wherever a grid is built:
 *
 *   rows ─▶ search ─▶ filters (quick + header) ─▶ sort ─▶ page
 *                                                   │
 *                         selection (by row id) ◀───┘ pruned to visible rows
 *
 * Rules (user-approved 2026-10-06):
 *   - Search / filters / sort run on the FULL dataset, then the page is sliced.
 *   - Any change to search, filters, sort, or page size returns to page 1.
 *   - Selection is keyed by row id and persists across pages; select-all acts
 *     on the current page; rows hidden by search/filter are DESELECTED.
 *   - Bulk mode: feed `selection.count` to `<DataGridToolbar selectedCount>`.
 *
 *   const grid = useDataGrid({ rows, getRowId: (r) => r.id, filterColumns, sortAccessors, searchText })
 *   <DataGridToolbar search={<SearchInput {...grid.searchProps} />} selectedCount={grid.selection.count} bulkActions={…} />
 *   <DataGridFilterResult>{grid.pills.map(…)}</DataGridFilterResult>
 *   <DataGridHead {...grid.headProps("status")}>Status</DataGridHead>
 *   {grid.pageRows.map(…)}
 *   <Pagination type="full" {...grid.paginationProps} />
 *
 * The grid component stays presentational; this hook is the consumer-side
 * state it renders. Use the lower-level hooks (useDataGridSort / Filters /
 * Selection) only when a screen needs a custom pipeline.
 */
export type UseDataGridOptions<Row, K extends string> = {
  rows: readonly Row[]
  getRowId: (row: Row) => string
  /** Header + quick filter definitions (one per filterable column). */
  filterColumns?: readonly DataGridFilterColumn<Row, K>[]
  /** What each sortable column sorts by. */
  sortAccessors?: Partial<Record<K, (row: Row) => DataGridSortValue>>
  /** Text a row is searched by (search box). Omit = no search filtering. */
  searchText?: (row: Row) => string
  initialSort?: DataGridSortState<K>
  initialFilters?: Partial<Record<K, DataGridColumnFilter>>
  initialSelected?: Iterable<string>
  initialPageSize?: number
  /** Turn header filters off for this grid (quick filters still work). Default true. */
  headerFilters?: boolean
  /** Rows with unsaved edits, by id → their ORIGINAL (pre-edit) values. While
   *  an id is here, search / filters / sort use the original values, so an
   *  edited row stays where it was (it doesn't jump pages or vanish) until the
   *  edit is saved or discarded; the grid still renders the edited values. */
  pendingOriginals?: Readonly<Record<string, Row>>
}

export type DataGrid<Row, K extends string> = {
  /** All rows after search + filters + sort (every page). */
  rows: Row[]
  /** The current page's rows. */
  pageRows: Row[]
  query: string
  setQuery: (q: string) => void
  /** Spread onto <SearchInput>. */
  searchProps: { value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }
  sort: DataGridSort<K>
  filters: DataGridFilters<Row, K>
  selection: DataGridSelection
  /** Spread onto <DataGridHead>: sort + (header filter, unless disabled). */
  headProps: (key: K) => ReturnType<DataGridSort<K>["headProps"]> &
    (ReturnType<DataGridFilters<Row, K>["headProps"]> | { filterable: false })
  /** Quick-filter binding for one column (its "values" filter). */
  quickFilter: (key: K) => { values: string[]; setValues: (values: string[]) => void; options: { value: string; label: string }[] }
  pills: DataGridFilters<Row, K>["pills"]
  page: number
  pageCount: number
  pageSize: number
  setPage: (page: number) => void
  setPageSize: (size: number) => void
  /** Spread onto <Pagination type="full">. */
  paginationProps: {
    page: number
    pageCount: number
    totalItems: number
    pageSize: number
    onPageChange: (page: number) => void
    onPageSizeChange: (size: number) => void
  }
}

export function useDataGrid<Row, K extends string>({
  rows: data,
  getRowId,
  filterColumns = [],
  sortAccessors = {},
  searchText,
  initialSort = null,
  initialFilters = {},
  initialSelected = [],
  initialPageSize = 12,
  headerFilters = true,
  pendingOriginals,
}: UseDataGridOptions<Row, K>): DataGrid<Row, K> {
  const [query, setQuery] = React.useState("")
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(initialPageSize)
  const sort = useDataGridSort<K>(initialSort)

  // Search / filter / sort run on the "frozen" view: rows with unsaved edits
  // use their original values (pendingOriginals), so they keep their place.
  // The live (edited) row objects are swapped back in for rendering.
  const frozen = pendingOriginals ? data.map((r) => pendingOriginals[getRowId(r)] ?? r) : data
  const liveById = new Map(data.map((r) => [getRowId(r), r]))

  const searched = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return q && searchText ? frozen.filter((r) => searchText(r).toLowerCase().includes(q)) : frozen
  }, [frozen, query, searchText])

  const filters = useDataGridFilters<Row, K>(searched, filterColumns, initialFilters)
  const rows = sort.sortRows(filters.rows, sortAccessors).map((r) => liveById.get(getRowId(r)) ?? r)

  // Any change to search / filters / sort / page size → back to page 1
  // (render-time "previous value" pattern; no setState-in-effect).
  const resetKey = JSON.stringify([query, filters.filters, sort.state, pageSize])
  const [prevResetKey, setPrevResetKey] = React.useState(resetKey)
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey)
    setPage(1)
  }

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const current = Math.min(page, pageCount)
  const pageRows = rows.slice((current - 1) * pageSize, current * pageSize)
  const pageIds = pageRows.map(getRowId)
  const selection = useDataGridSelection(pageIds, initialSelected)

  // Rows hidden by search / filters are deselected (bulk actions only ever
  // touch rows the user can see). Same render-time pattern.
  const visibleKey = rows.map(getRowId).join("\u0000")
  const [prevVisibleKey, setPrevVisibleKey] = React.useState(visibleKey)
  if (visibleKey !== prevVisibleKey) {
    setPrevVisibleKey(visibleKey)
    const visible = new Set(rows.map(getRowId))
    const kept = [...selection.selected].filter((id) => visible.has(id))
    if (kept.length !== selection.selected.size) selection.setSelected(kept)
  }

  const headProps = (key: K) => ({
    ...sort.headProps(key),
    ...(headerFilters ? filters.headProps(key) : { filterable: false as const }),
  })

  const quickFilter = (key: K) => ({
    values: filters.getValues(key),
    setValues: (values: string[]) => filters.setValues(key, values),
    options: filters.valueOptions(key),
  })

  return {
    rows,
    pageRows,
    query,
    setQuery,
    searchProps: { value: query, onChange: (e) => setQuery(e.target.value) },
    sort,
    filters,
    selection,
    headProps,
    quickFilter,
    pills: filters.pills,
    page: current,
    pageCount,
    pageSize,
    setPage,
    setPageSize,
    paginationProps: {
      page: current,
      pageCount,
      totalItems: rows.length,
      pageSize,
      onPageChange: setPage,
      onPageSizeChange: setPageSize,
    },
  }
}
