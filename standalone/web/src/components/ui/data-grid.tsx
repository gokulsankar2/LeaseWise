import * as React from "react"
import { ArrowDown, ArrowDownUp, ArrowUp, ChevronRight, Columns3, Download, ListFilter, MoreHorizontal, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { ActionGroup } from "@/components/ui/action-group"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Listbox, ListboxItem } from "@/components/ui/listbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import "./data-grid.scss"

/**
 * c3 DataGrid — a composable, presentational data table (Figma node 43967-28031).
 *
 * Compose it like an HTML table:
 *   <DataGrid>
 *     <DataGridHeader>
 *       <DataGridRow>
 *         <DataGridHead select sortable={false} filterable={false}><Checkbox …/></DataGridHead>
 *         <DataGridHead sortable sortDirection="asc" onSort={…}>Name</DataGridHead>
 *         <DataGridHead align="right">Amount</DataGridHead>
 *       </DataGridRow>
 *     </DataGridHeader>
 *     <DataGridBody>
 *       <DataGridRow selected>
 *         <DataGridCell select><Checkbox …/></DataGridCell>
 *         <DataGridCell><Link>…</Link></DataGridCell>
 *         <DataGridCell align="right"><Badge …/></DataGridCell>
 *       </DataGridRow>
 *     </DataGridBody>
 *   </DataGrid>
 *
 * Cell *content* is bring-your-own composition of existing primitives — Avatar,
 * Link, Badge/DotBadge, Progress (+ a "%" label), lucide icons + Tooltip, inputs.
 * Sort/filter/selection are presentational: they render state and emit callbacks
 * (onSort / onFilter / a Checkbox's onChange); the consumer owns the data.
 *
 * Sort + filter affordances default ON for every <DataGridHead>; pass
 * sortable={false} / filterable={false} to hide them (e.g. the select and
 * actions columns). Selection checkboxes in cells should be size="sm".
 *
 * <DataGridToolbar> is the band above the table: a search slot on the left and an
 * <ActionGroup> on the right whose icon group is columns-3 (show/hide columns) ·
 * download (CSV of the full dataset — rendered only when `onDownload` is set) ·
 * ellipsis (overflow menu). It carries the bottom border that separates it from
 * the header row. Pass `selectedCount` + `bulkActions` and it switches to bulk
 * mode while rows are selected (Figma Row/Action `Bulk Action=yes`); `bulkOnly`
 * makes a toolbar that exists only in bulk mode. Own selection with
 * `useDataGridSelection` (./use-data-grid-selection).
 *
 * NB: the BEM family is prefixed `c3-data-grid*` because `table`, `table-row`, and
 * `table-cell` are all Tailwind display utilities (collision — see
 * [[feedback_twmerge_custom_utilities]]). Spacing/borders/colors live in data-grid.scss.
 *
 * Note: this component is a simpler, fully-presentational grid (no headless
 * table engine) — distinct from any TanStack-Table-backed DataGrid elsewhere in
 * the design system. A separate, more minimal `Table` (no sort/filter/toolbar)
 * is planned for cases that don't need any of this.
 */

type Align = "left" | "right"
type SortDirection = "asc" | "desc" | null

type DataGridProps = React.ComponentProps<"table"> & {
  /** Alternate row background on even body rows (Figma Row/Main `zebra`). */
  zebra?: boolean
  /** Header sort/filter icons. `"hover"` (default, Figma Filter frame 52566-8379):
   *  INACTIVE icons are hidden at rest and appear on header hover / keyboard focus;
   *  active ones (sorted column, filtered column, open popover) always show.
   *  `"always"`: every icon visible at rest. */
  headerActions?: "hover" | "always"
  /** Column widths. `"lock"` (default, user 2026-10-07): widths are measured
   *  once from the first layout and then LOCKED — sort, filter, search,
   *  paging, expanding, and editing never resize a column. They re-measure
   *  only when the grid's container is resized or the set of columns changes
   *  (e.g. a column is hidden). Cells clip content that's wider than the
   *  locked width. `"auto"`: the browser re-sizes columns to the visible rows. */
  columnSizing?: "lock" | "auto"
  /** Accessible name of the horizontal-scroll region, announced when it takes focus.
   *  Defaults to the table's own `aria-label`, else `"Table"`. Only used while the
   *  table is wider than its container (the region is a tab stop only then). */
  scrollLabel?: string
}

function DataGrid({ className, zebra, headerActions = "hover", columnSizing = "lock", scrollLabel, ref, ...props }: DataGridProps) {
  const tableRef = React.useRef<HTMLTableElement | null>(null)
  const setRef = (el: HTMLTableElement | null) => {
    tableRef.current = el
    if (typeof ref === "function") ref(el)
    else if (ref) (ref as React.RefObject<HTMLTableElement | null>).current = el
  }

  // Horizontal overflow → the scroll wrapper becomes a focusable, named region so
  // keyboard people can scroll it with the arrow keys (WCAG 2.1.1 / axe
  // `scrollable-region-focusable`). A table that fits stays out of the tab order.
  const [scrollable, setScrollable] = React.useState(false)
  React.useLayoutEffect(() => {
    const table = tableRef.current
    const scroll = table?.parentElement
    if (!table || !scroll) return
    // Next frame, not inside the observer delivery (see the width-lock effect below).
    let raf = 0
    const check = () => setScrollable(scroll.scrollWidth - scroll.clientWidth > 1)
    check()
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(check)
    })
    ro.observe(scroll)
    ro.observe(table)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  React.useLayoutEffect(() => {
    const table = tableRef.current
    const scroll = table?.parentElement
    if (columnSizing !== "lock" || !table || !scroll) return
    const headRow = () => table.tHead?.rows[0]
    // Column "shape": count + labels. Sort / filter only change attributes and
    // icons, never this, so they don't trigger a re-measure.
    const signature = () => {
      const r = headRow()
      return r
        ? [...r.cells].map((c) => `${c.colSpan}:${c.querySelector(".c3-data-grid__head-label")?.textContent ?? ""}`).join("|")
        : ""
    }
    let sig = ""
    const unlock = () => {
      table.style.tableLayout = ""
      table.removeAttribute("data-locked")
      for (const c of headRow()?.cells ?? []) c.style.width = ""
    }
    const measure = () => {
      const r = headRow()
      if (!r || scroll.clientWidth === 0) return // hidden (e.g. inactive tab): stay auto
      unlock()
      const cells = [...r.cells]
      const widths = cells.map((c) => c.getBoundingClientRect().width)
      cells.forEach((c, i) => (c.style.width = `${widths[i]}px`))
      table.style.tableLayout = "fixed"
      table.setAttribute("data-locked", "")
      sig = signature()
    }
    measure()
    let lastWidth = scroll.clientWidth
    // Re-measure on the next frame, not inside the observer callback: writing
    // widths during a ResizeObserver delivery re-triggers it in the same frame
    // ("ResizeObserver loop completed with undelivered notifications").
    let raf = 0
    const schedule = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(measure)
    }
    const ro = new ResizeObserver(() => {
      const w = scroll.clientWidth
      if (Math.abs(w - lastWidth) > 0.5) {
        lastWidth = w
        schedule()
      }
    })
    ro.observe(scroll)
    const mo = new MutationObserver(() => {
      if (signature() !== sig) schedule()
    })
    if (table.tHead) mo.observe(table.tHead, { childList: true, subtree: true, characterData: true })
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      mo.disconnect()
      unlock()
    }
  }, [columnSizing])

  return (
    <div
      className="c3-data-grid__scroll"
      data-slot="data-grid-scroll"
      data-scrollable={scrollable || undefined}
      {...(scrollable
        ? { role: "region", tabIndex: 0, "aria-label": scrollLabel ?? props["aria-label"] ?? "Table" }
        : {})}
    >
      <table
        ref={setRef}
        data-slot="data-grid"
        data-column-sizing={columnSizing}
        data-zebra={zebra || undefined}
        data-header-actions={headerActions}
        className={cn("c3-data-grid", className)}
        {...props}
      />
    </div>
  )
}

function DataGridHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="data-grid-header" className={cn("c3-data-grid__header", className)} {...props} />
}

function DataGridBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody data-slot="data-grid-body" className={cn("c3-data-grid__body", className)} {...props} />
}

type DataGridRowProps = React.ComponentProps<"tr"> & { selected?: boolean }

function DataGridRow({ className, selected, ...props }: DataGridRowProps) {
  return (
    <tr
      data-slot="data-grid-row"
      data-selected={selected || undefined}
      className={cn("c3-data-grid__row", className)}
      {...props}
    />
  )
}

// Header label: single line, truncates with an ellipsis (user 2026-10-07).
// When — and only when — the text is actually truncated, hovering it (or
// keyboard-focusing it) shows the full label in a Tooltip. Truncation is
// checked at the moment the tooltip wants to open, so resized columns are
// always reflected.
function HeadLabel({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const [open, setOpen] = React.useState(false)
  const [truncated, setTruncated] = React.useState(false)
  const isTruncated = () => {
    const el = ref.current
    return !!el && el.scrollWidth > el.clientWidth + 0.5
  }
  // Track truncation as the column resizes (not just on hover), so a keyboard
  // user can Tab to a truncated label and get its tooltip.
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setTruncated(el.scrollWidth > el.clientWidth + 0.5))
    })
    ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])
  const text = typeof children === "string" || typeof children === "number" ? String(children) : null
  const label = (
    <span
      ref={ref}
      className="c3-data-grid__head-label text-c3-regular-label-l2"
      data-truncated={truncated || undefined}
      // Focusable only while truncated, so keyboard users can reach the tooltip.
      tabIndex={text && truncated ? 0 : undefined}
    >
      {children}
    </span>
  )
  if (!text) return label
  return (
    <Tooltip
      open={open}
      onOpenChange={(next) => {
        const t = isTruncated()
        setTruncated(t)
        setOpen(next && t)
      }}
    >
      <TooltipTrigger asChild>{label}</TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}

type DataGridHeadProps = Omit<React.ComponentProps<"th">, "onClick"> & {
  align?: Align
  columnBorder?: boolean
  sortable?: boolean
  sortDirection?: SortDirection
  onSort?: () => void
  filterable?: boolean
  filterActive?: boolean
  onFilter?: () => void
  /** Header filter popover content (Figma Filter by Condition / Values). When
   *  set, the funnel toggle opens a popover anchored to it. A function receives
   *  `{ close }`. Usually supplied by `useDataGridFilters().headProps(key)`. */
  filterPopover?: React.ReactNode | ((api: { close: () => void }) => React.ReactNode)
  /** Fixed-width selection column (checkbox/radio) — shrinks to its control,
   *  never stretches like a content column (Figma Cell/Row Selection = fixed). */
  select?: boolean
}

function DataGridHead({
  className,
  align = "left",
  columnBorder = false,
  sortable = true,
  sortDirection = null,
  onSort,
  filterable = true,
  filterActive = false,
  onFilter,
  filterPopover,
  select = false,
  children,
  ...props
}: DataGridHeadProps) {
  const SortIcon = sortDirection === "asc" ? ArrowUp : sortDirection === "desc" ? ArrowDown : ArrowDownUp
  const hasActions = sortable || filterable
  const [filterOpen, setFilterOpen] = React.useState(false)
  const close = () => setFilterOpen(false)
  // The filter popover (a Radix dialog) and the header's Sort / Filter buttons
  // are named after the column ("Sort Status"), so a screen reader can tell
  // every column's buttons apart (WCAG 2.4.6, 4.1.2; user decision 2026-10-19).
  const headText =
    typeof children === "string" || typeof children === "number" ? String(children) : props["aria-label"]

  const filterButton = (
    <button
      type="button"
      onClick={onFilter}
      aria-label={headText ? `Filter ${headText}` : "Filter column"}
      aria-pressed={filterActive}
      data-active={filterActive || undefined}
      className="c3-data-grid__head-action"
    >
      <ListFilter />
    </button>
  )

  return (
    <th
      data-slot="data-grid-head"
      data-align={align}
      data-column-border={columnBorder || undefined}
      data-select={select || undefined}
      scope="col"
      aria-sort={
        sortable ? (sortDirection === "asc" ? "ascending" : sortDirection === "desc" ? "descending" : "none") : undefined
      }
      className={cn("c3-data-grid__head", className)}
      {...props}
    >
      <div className="c3-data-grid__head-inner">
        <HeadLabel>
          {children ??
            // A visually empty header (e.g. a row-actions column) still needs
            // header text for screen readers — `aria-label` alone doesn't
            // count as a <th>'s content, so mirror it as sr-only text.
            (props["aria-label"] ? <span className="sr-only">{props["aria-label"]}</span> : null)}
        </HeadLabel>
        {hasActions ? (
          <span className="c3-data-grid__head-actions">
            {filterable ? (
              filterPopover != null ? (
                <Popover open={filterOpen} onOpenChange={setFilterOpen}>
                  <PopoverTrigger asChild>{filterButton}</PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="c3-data-grid-filter-popover__content"
                    aria-label={headText ? `Filter ${headText}` : "Filter column"}
                  >
                    {typeof filterPopover === "function" ? filterPopover({ close }) : filterPopover}
                  </PopoverContent>
                </Popover>
              ) : (
                filterButton
              )
            ) : null}
            {sortable ? (
              <button
                type="button"
                onClick={onSort}
                aria-label={headText ? `Sort ${headText}` : "Sort column"}
                data-active={sortDirection != null || undefined}
                className="c3-data-grid__head-action"
              >
                <SortIcon />
              </button>
            ) : null}
          </span>
        ) : null}
      </div>
      {hasActions ? (
        // Reserves the column's width for the label + every icon, so hover-mode
        // icons showing / hiding never resize the column (see data-grid.scss).
        <div className="c3-data-grid__head-sizer text-c3-regular-label-l2" aria-hidden>
          <span>{typeof children === "string" || typeof children === "number" ? children : null}</span>
          {filterable ? <span className="c3-data-grid__head-sizer-action" /> : null}
          {sortable ? <span className="c3-data-grid__head-sizer-action" /> : null}
        </div>
      ) : null}
    </th>
  )
}

type DataGridCellProps = React.ComponentProps<"td"> & {
  align?: Align
  /** Info-tinted "edited" cell (Figma Cell/Main `edited` — bg-info + corner mark). */
  edited?: boolean
  /** Fixed-width selection cell (checkbox/radio) — shrinks to its control,
   *  never stretches like a content column (Figma Cell/Row Selection = fixed). */
  select?: boolean
  /** Right column divider (Figma Cell/Main `Column Border`) — same 1px
   *  border-border rule as `DataGridHead columnBorder`. Default false. */
  columnBorder?: boolean
}

function DataGridCell({ className, align = "left", edited, select, columnBorder = false, children, ...props }: DataGridCellProps) {
  return (
    <td
      data-slot="data-grid-cell"
      data-align={align}
      data-edited={edited || undefined}
      data-select={select || undefined}
      data-column-border={columnBorder || undefined}
      className={cn("c3-data-grid__cell", className)}
      {...props}
    >
      {edited ? <span aria-hidden className="c3-data-grid__cell-edited" /> : null}
      {/* Content wrapper centers cell content vertically (Figma Cell/Main +
          Cell/Row Selection are `flex items-center`). Relying on the <td>'s
          `vertical-align: middle` alone mis-centers inline controls — a bare
          checkbox rides ~4px high, inline badges ~2px low — because inline
          `middle` uses line-box baseline math, not the cell's geometric center.
          The flex row makes every cell type center identically. */}
      <div className="c3-data-grid__cell-content">{children}</div>
    </td>
  )
}

// Nested-row disclosure: a chevron that rotates when expanded, plus per-level
// indentation (Figma "Level Spacing" L1–L4 + "Toggle/Collapse"). Presentational
// — the consumer owns `expanded` and which child rows render. Drop it as the
// first thing inside a name/primary <DataGridCell>; set `level` (1-based) for
// the indent and `hasChildren={false}` on leaf rows to reserve the space
// without a chevron.
type DataGridExpandToggleProps = Omit<React.ComponentProps<"button">, "onClick"> & {
  level?: number
  hasChildren?: boolean
  expanded?: boolean
  onToggle?: () => void
}

function DataGridExpandToggle({
  className,
  level = 1,
  hasChildren = true,
  expanded = false,
  onToggle,
  ...props
}: DataGridExpandToggleProps) {
  // Figma Level Spacing (set 43781-48857): the slot is 16px per level (L1 16 ·
  // L2 32 · L3 48 · L4 64) with the 16px chevron right-aligned, so each level
  // moves the chevron 16px right.
  const indent = Math.max(0, level - 1) * 16
  return (
    <span
      data-slot="data-grid-expand"
      data-level={level}
      className="c3-data-grid__expand"
      style={{ paddingLeft: indent ? `${indent}px` : undefined }}
    >
      {hasChildren ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse row" : "Expand row"}
          data-expanded={expanded || undefined}
          className={cn("c3-data-grid__expand-toggle", className)}
          {...props}
        >
          <ChevronRight />
        </button>
      ) : (
        <span className="c3-data-grid__expand-spacer" aria-hidden />
      )}
    </span>
  )
}

// Nested component area (user 2026-10-07) — the full-width "child area" row
// rendered directly under an expanded parent row. Unlike Nested Rows (child
// rows share the parent's columns), the child area is an empty slot that can
// hold ANY component, e.g. a Container with its own DataGrid and different
// columns. Pair the parent row with <DataGridExpandToggle> and render this row
// right after it while expanded. `colSpan` = the parent grid's column count.
type DataGridDetailRowProps = React.ComponentProps<"tr"> & {
  colSpan: number
}

function DataGridDetailRow({ colSpan, className, children, ...props }: DataGridDetailRowProps) {
  return (
    <tr data-slot="data-grid-detail-row" className={cn("c3-data-grid__detail-row", className)} {...props}>
      <td colSpan={colSpan} className="c3-data-grid__detail-cell">
        {children}
      </td>
    </tr>
  )
}

type DataGridRowActionsProps = React.ComponentProps<"div"> & {
  /** Hide the actions at rest and reveal them only on row hover, when the row
   *  is selected, or on keyboard focus-within. Default `false` — actions are
   *  always visible (Figma Row/Main draws Row Actions on every row, selected or
   *  not — Container 48870-51750). Opt in only if the design hides them. */
  revealOnHover?: boolean
}

// End-of-row action cluster (edit / delete / overflow). Visible on every row by
// default; `revealOnHover` switches to the hover/selected/focus-within reveal
// (logic lives in data-grid.scss). Drop inside a <DataGridCell align="right">.
function DataGridRowActions({ className, revealOnHover = false, ...props }: DataGridRowActionsProps) {
  return (
    <div
      data-slot="data-grid-row-actions"
      data-reveal-on-hover={revealOnHover || undefined}
      className={cn("c3-data-grid__row-actions inline-flex items-center justify-end", className)}
      {...props}
    />
  )
}

// ---------------------------------------------------------------------------
// Filter-result band — the "Filtered by …" row of removable tags (Figma
// Row/Filter Result 46307-10582). Sits between the toolbar and the header row.
// Presentational: each tag emits onRemove; the consumer owns the filter state.
// ---------------------------------------------------------------------------

type DataGridFilterResultProps = React.ComponentProps<"div"> & {
  /** The leading label (Figma: "Filtered by"). */
  label?: React.ReactNode
  /** Clear every filter (Figma "Clear All" ghost sm button, 52592-20102,
   *  pinned at the end of the row). Omit to hide the button. */
  onClearAll?: () => void
  clearAllLabel?: string
}

function DataGridFilterResult({
  className,
  label = "Filtered by",
  onClearAll,
  clearAllLabel = "Clear All",
  children,
  ...props
}: DataGridFilterResultProps) {
  // Turned on only while a filter is applied: with no pills, render nothing.
  if (React.Children.toArray(children).length === 0) return null
  return (
    <div
      data-slot="data-grid-filter-result"
      className={cn("c3-data-grid-filter-result", className)}
      {...props}
    >
      <span className="c3-data-grid-filter-result__title text-c3-regular-label-l2">{label}</span>
      <div className="c3-data-grid-filter-result__tags">{children}</div>
      {onClearAll ? (
        <div className="c3-data-grid-filter-result__clear">
          <Button variant="ghost" appearance="neutral" size="sm" onClick={onClearAll}>
            {clearAllLabel}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

type DataGridFilterTagProps = Omit<React.ComponentProps<"span">, "onClick"> & {
  onRemove?: () => void
  removeLabel?: string
  /** Hover / focus tooltip with the pill's full text. Defaults to the label
   *  when it's a string; pass `false` to turn it off. */
  tooltip?: React.ReactNode | false
}

// A single removable filter chip (Figma Soft Badge neutral: opacity/neutral/10 fill, L3 label, 4px
// radius, an X). Compose them inside <DataGridFilterResult>. A pill never grows
// past the row's width: long labels truncate with an ellipsis, and the full
// text shows in a Tooltip on hover / keyboard focus.
function DataGridFilterTag({
  className,
  children,
  onRemove,
  removeLabel = "Remove filter",
  tooltip,
  ...props
}: DataGridFilterTagProps) {
  const tip = tooltip === false ? null : tooltip ?? (typeof children === "string" ? children : null)
  const label = (
    <span className="c3-data-grid-filter-result__tag-label" tabIndex={tip ? 0 : undefined}>
      {children}
    </span>
  )
  return (
    <span
      data-slot="data-grid-filter-tag"
      className={cn("c3-data-grid-filter-result__tag text-c3-regular-label-l3", className)}
      {...props}
    >
      {tip ? (
        <Tooltip>
          <TooltipTrigger asChild>{label}</TooltipTrigger>
          <TooltipContent>{tip}</TooltipContent>
        </Tooltip>
      ) : (
        label
      )}
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          className="c3-data-grid-filter-result__tag-remove"
        >
          <X />
        </button>
      ) : null}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Toolbar — the band above the table.
// ---------------------------------------------------------------------------

type ActionGroupSize = "sm" | "md" | "lg"
const ICON_SIZE: Record<ActionGroupSize, "icon-sm" | "icon-md" | "icon-lg"> = {
  sm: "icon-sm",
  md: "icon-md",
  lg: "icon-lg",
}

/** A toggleable column for the columns-3 show/hide popover. */
type DataGridColumnToggle = { id: string; label: string }

// columns-3: a multi-select popover listing every column; checking/unchecking
// shows/hides it. Controlled via `visibleColumns`, else manages its own state
// (all columns visible to start).
function DataGridColumnsToggle({
  columns,
  visibleColumns,
  onVisibleColumnsChange,
  size = "md",
}: {
  columns: DataGridColumnToggle[]
  visibleColumns?: string[]
  onVisibleColumnsChange?: (ids: string[]) => void
  size?: ActionGroupSize
}) {
  const allIds = columns.map((c) => c.id)
  const [values, commit] = useControllableState(visibleColumns, allIds, onVisibleColumnsChange)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          appearance="neutral"
          size={ICON_SIZE[size]}
          aria-label="Show or hide columns"
        >
          <Columns3 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="c3-data-grid-toolbar__columns" aria-label="Show or hide columns">
        <Listbox mode="multiple" values={values} onValuesChange={commit} aria-label="Toggle columns">
          {columns.map((c) => (
            <ListboxItem key={c.id} value={c.id} label={c.label} />
          ))}
        </Listbox>
      </PopoverContent>
    </Popover>
  )
}

type DataGridToolbarProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Left-aligned search slot — pass a <SearchInput>. */
  search?: React.ReactNode
  /** Quick filters (Figma Row/Action "Quick Filters", Filter frame 52566-8379):
   *  optional, user-defined controls after the search — Combobox, MultiSelectInput,
   *  SegmentedButton… bound via `useDataGridFilters().getValues/setValues`.
   *  Hidden in bulk mode (Figma `Bulk Action=yes` has none). */
  quickFilters?: React.ReactNode
  /** ActionGroup hierarchy buttons (set variant + appearance explicitly; ActionGroup fills only missing props). */
  tertiary?: React.ReactNode
  secondary?: React.ReactNode
  primary?: React.ReactNode
  /** columns-3: the toggleable columns. Omit to hide the columns button. */
  columns?: DataGridColumnToggle[]
  visibleColumns?: string[]
  onVisibleColumnsChange?: (ids: string[]) => void
  /** download: invoked by the download icon button. When omitted, the download
   *  icon is not rendered (some toolbars expose no download action). Build the
   *  CSV with downloadDataGridCsv (include hidden columns). */
  onDownload?: () => void
  /** ellipsis: <DropdownMenuItem>s for the always-present overflow menu. */
  menu?: React.ReactNode
  menuLabel?: string
  size?: ActionGroupSize
  /** Bulk mode (Figma Row/Action `Bulk Action=yes`, 43967-24419): how many rows
   *  are selected. With `bulkActions` set and `selectedCount > 0`, the toolbar
   *  switches to bulk mode — bg-secondary band, "N Selected", the bulk actions —
   *  and hides its default actions (hierarchy buttons + icon group). The search
   *  slot is kept as-is. Own the count with `useDataGridSelection`. */
  selectedCount?: number
  /** The bulk-mode actions — ghost neutral `md` `<Button>`s with a `leadingIcon`
   *  (Figma Global Actions in `Bulk Action=yes`). Omit to never enter bulk mode
   *  (e.g. bulk actions live outside the grid — see data-grid.md). */
  bulkActions?: React.ReactNode
  /** Formats the selected-count label. Default: `${count} Selected` (Title Case). */
  selectedLabel?: (count: number) => React.ReactNode
  /** Bulk-only toolbar: for a grid that has NO toolbar of its own. Renders
   *  nothing until a row is selected, then appears in bulk mode. Search is off by
   *  default here — pass `search` only if the design shows it. */
  bulkOnly?: boolean
}

const defaultSelectedLabel = (count: number) => `${count} Selected`

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function DataGridToolbar({
  className,
  search,
  quickFilters,
  tertiary,
  secondary,
  primary,
  columns,
  visibleColumns,
  onVisibleColumnsChange,
  onDownload,
  menu,
  menuLabel = "More table actions",
  size = "md",
  selectedCount = 0,
  bulkActions,
  selectedLabel = defaultSelectedLabel,
  bulkOnly = false,
  ...props
}: DataGridToolbarProps) {
  const bulk = bulkActions != null && selectedCount > 0

  // Bulk-only toolbar: no bar at all until something is selected.
  if (bulkOnly && !bulk) return null

  if (bulk) {
    return (
      <div
        data-slot="data-grid-toolbar"
        data-bulk=""
        className={cn("c3-data-grid-toolbar c3-data-grid-toolbar--bulk flex items-center", className)}
        {...props}
      >
        <div className="c3-data-grid-toolbar__search min-w-0 flex-1">
          {search ? <div className="c3-data-grid-toolbar__search-box">{search}</div> : null}
        </div>
        <span
          className="c3-data-grid-toolbar__count text-c3-regular-label-l2 min-w-0 truncate text-right"
          aria-live="polite"
        >
          {selectedLabel(selectedCount)}
        </span>
        <div className="c3-data-grid-toolbar__bulk-actions flex shrink-0 items-center justify-end">
          {bulkActions}
        </div>
      </div>
    )
  }

  // The fixed icon group: columns-3 · download · ellipsis. Download renders only
  // when an onDownload handler is supplied (some toolbars — e.g. Figma node
  // 1803-30073's Row/Action — expose only column-toggle + ⋯, no download).
  const iconActions = (
    <>
      {columns ? (
        <DataGridColumnsToggle
          columns={columns}
          visibleColumns={visibleColumns}
          onVisibleColumnsChange={onVisibleColumnsChange}
          size={size}
        />
      ) : null}
      {onDownload ? (
        <Button
          variant="ghost"
          appearance="neutral"
          size={ICON_SIZE[size]}
          aria-label="Download CSV"
          onClick={onDownload}
        >
          <Download />
        </Button>
      ) : null}
      <DropdownMenu align="end">
        <DropdownMenuTrigger>
          <Button variant="ghost" appearance="neutral" size={ICON_SIZE[size]} aria-label={menuLabel}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        {menu}
      </DropdownMenu>
    </>
  )

  return (
    <div
      data-slot="data-grid-toolbar"
      className={cn("c3-data-grid-toolbar flex items-center gap-[var(--c3-style-spacing-8)]", className)}
      {...props}
    >
      {quickFilters != null ? (
        // Figma Row/Action with Quick Filters: search (max 280px) then the quick
        // filters (8px apart, left-aligned, flex-1) then the actions.
        <div className="c3-data-grid-toolbar__search flex min-w-0 flex-1 items-center gap-[var(--c3-style-spacing-8)]">
          {search ? <div className="c3-data-grid-toolbar__search-box">{search}</div> : null}
          <div className="c3-data-grid-toolbar__quick-filters flex min-w-0 flex-1 items-center gap-[var(--c3-style-spacing-8)]">
            {quickFilters}
          </div>
        </div>
      ) : (
        <div className="c3-data-grid-toolbar__search min-w-0 flex-1">
          <div className="c3-data-grid-toolbar__search-box">{search}</div>
        </div>
      )}
      <ActionGroup
        size={size}
        tertiary={tertiary}
        secondary={secondary}
        primary={primary}
        iconActions={iconActions}
      />
    </div>
  )
}

export {
  DataGrid,
  DataGridHeader,
  DataGridBody,
  DataGridRow,
  DataGridHead,
  DataGridCell,
  DataGridExpandToggle,
  DataGridDetailRow,
  DataGridRowActions,
  DataGridFilterResult,
  DataGridFilterTag,
  DataGridToolbar,
}
export type {
  DataGridProps,
  DataGridHeadProps,
  DataGridCellProps,
  DataGridExpandToggleProps,
  DataGridRowProps,
  DataGridRowActionsProps,
  DataGridDetailRowProps,
  DataGridFilterResultProps,
  DataGridFilterTagProps,
  DataGridToolbarProps,
  DataGridColumnToggle,
  Align,
  SortDirection,
}
