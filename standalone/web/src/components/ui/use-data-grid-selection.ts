import * as React from "react"

/**
 * useDataGridSelection — consumer-owned row selection for DataGrid (and any other
 * view of the same rows, e.g. a card view).
 *
 * DataGrid is presentational: it never stores which rows are checked. This hook is
 * the canonical way to own that state ONE level above the grid, so the same
 * selection can drive the grid's checkboxes, the toolbar's bulk mode
 * (`<DataGridToolbar selectedCount={…} bulkActions={…}>`), and — when a page
 * switches between table and card views — the cards too, without losing it.
 *
 *   const selection = useDataGridSelection(rows.map((r) => r.id))
 *   <Checkbox checked={selection.headerChecked} onCheckedChange={selection.toggleAll} />
 *   <Checkbox checked={selection.isSelected(id)} onCheckedChange={() => selection.toggle(id)} />
 *   <DataGridToolbar selectedCount={selection.count} bulkActions={…} />
 *
 * `ids` is the set of selectable ids currently in scope (e.g. the visible page).
 * `toggleAll` / `headerChecked` are computed against it; ids that leave scope are
 * kept selected unless you call `clear()` or `setSelected()`.
 */
export type DataGridSelection<Id extends string | number = string> = {
  /** The selected ids. */
  selected: ReadonlySet<Id>
  /** Number of selected ids (feed this to `DataGridToolbar selectedCount`). */
  count: number
  isSelected: (id: Id) => boolean
  toggle: (id: Id) => void
  /** Select every id in scope, or clear them all if every one is already selected. */
  toggleAll: () => void
  clear: () => void
  setSelected: (ids: Iterable<Id>) => void
  /** Ready for the select-all `<Checkbox checked>`: true / false / "indeterminate". */
  headerChecked: boolean | "indeterminate"
}

export function useDataGridSelection<Id extends string | number = string>(
  ids: readonly Id[],
  initial: Iterable<Id> = [],
): DataGridSelection<Id> {
  const [selected, setSelectedState] = React.useState<Set<Id>>(() => new Set(initial))

  const inScope = ids.filter((id) => selected.has(id)).length
  const allChecked = ids.length > 0 && inScope === ids.length
  const headerChecked: boolean | "indeterminate" = allChecked ? true : inScope > 0 ? "indeterminate" : false

  const toggle = (id: Id) => {
    setSelectedState((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    setSelectedState((prev) => {
      const next = new Set(prev)
      const every = ids.length > 0 && ids.every((id) => prev.has(id))
      for (const id of ids) {
        if (every) next.delete(id)
        else next.add(id)
      }
      return next
    })
  }

  const clear = () => setSelectedState(new Set())
  const setSelected = (next: Iterable<Id>) => setSelectedState(new Set(next))
  const isSelected = (id: Id) => selected.has(id)

  return { selected, count: selected.size, isSelected, toggle, toggleAll, clear, setSelected, headerChecked }
}
