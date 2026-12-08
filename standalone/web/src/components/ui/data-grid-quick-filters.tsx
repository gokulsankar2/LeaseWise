import * as React from "react"
import { ChevronDown, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Combobox } from "@/components/ui/combobox"
import {
  DropdownMenu,
  DropdownMenuHeader,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MultiSelectInput } from "@/components/ui/multi-select-input"
import { SegmentedButton, SegmentedButtonItem } from "@/components/ui/segmented-button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import "./data-grid.scss"

/**
 * DataGridQuickFilters — the action row's quick filters, with RESPONSIVE
 * OVERFLOW (revised 2026-10-07).
 *
 * FORM (decided up front, never as a reaction to the user's clicks):
 *   - `single`   → boxed Tabs.
 *   - `multiple` → SegmentedButton, measured at its MAXIMUM width (every item
 *     checked, so the check icons are counted). If the row can't hold every
 *     filter at that width, multi filters (rightmost first) are rendered as a
 *     MultiSelectInput instead, so the user never sees a segmented button that
 *     would later outgrow the row when items get checked. `compact: true`
 *     forces the dropdown form (Tabs → Combobox, Segmented → MultiSelectInput).
 *   The form is re-decided only when the filter definitions or their measured
 *   widths change (e.g. fonts finish loading), NOT on resize or selection.
 *
 * OVERFLOW (on resize): starting from the RIGHTMOST filter, filters move
 *   DIRECTLY into a `More ▾` outline button. There's no intermediate
 *   "turn into a dropdown" step. The More menu lists each filter as
 *   `Label [count] ›`; › opens a submenu with the real selection UI
 *   (multi: Search + Select All/Reset + checkboxes; single: "All" + list).
 *   Counts are `info` badges (soft in the menu rows; the More button's follows
 *   Button's Figma pairing, outline → solid). More shows the total selected.
 *
 * Search (rendered by DataGridToolbar) never overflows. Bind each filter to
 * `useDataGrid().quickFilter(key)` (values / setValues / options).
 *
 *   <DataGridToolbar quickFilters={<DataGridQuickFilters filters={[
 *     { id: "status", label: "Status", selection: "single", ...grid.quickFilter("status") },
 *     { id: "type", label: "Type", selection: "multiple", ...grid.quickFilter("type") },
 *   ]} />} />
 */
export type DataGridQuickFilterDef = {
  id: string
  label: string
  /** `single` = boxed Tabs; `multiple` = SegmentedButton (MultiSelectInput when it can't fit). */
  selection: "single" | "multiple"
  options: { value: string; label: string }[]
  values: string[]
  setValues: (values: string[]) => void
  /** Always use the dropdown form (Combobox / MultiSelectInput). Default false. */
  compact?: boolean
}

type DataGridQuickFiltersProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The quick filters, left to right; the rightmost overflow into "More" first. */
  filters: DataGridQuickFilterDef[]
}

// Widths of the compact controls (Figma Row/Action Combobox 140 / 205px).
const COMPACT_W = { single: 160, multiple: 205 } as const
const GAP = 8

type Form = "inline" | "compact"
type Layout = { forms: Form[]; inMore: number }

const rowWidth = (widths: number[]) => widths.reduce((a, b) => a + b, 0) + GAP * Math.max(0, widths.length - 1)

function DataGridQuickFilters({ filters, className, ...props }: DataGridQuickFiltersProps) {
  const rowRef = React.useRef<HTMLDivElement>(null)
  const measureRef = React.useRef<HTMLDivElement>(null)
  const [layout, setLayout] = React.useState<Layout | null>(null)
  const n = filters.length

  // Re-run only when the filters' SHAPE changes, not on every render / value
  // change (consumers rebuild the `filters` array each render).
  const shape = JSON.stringify(filters.map((f) => [f.id, f.selection, !!f.compact, f.options.map((o) => o.label)]))

  React.useLayoutEffect(() => {
    const row = rowRef.current
    const measure = measureRef.current
    if (!row || !measure) return
    let forms: Form[] | null = null
    const compute = (redecideForms: boolean) => {
      const available = row.clientWidth
      if (available === 0) return // hidden (inactive tab / collapsed docs block)
      const fs = (JSON.parse(shape) as [string, DataGridQuickFilterDef["selection"], boolean][]).map(
        ([, selection, compact]) => ({ selection, compact }),
      )
      const inlineW = [...measure.querySelectorAll<HTMLElement>("[data-measure-inline]")].map((el) => el.offsetWidth)
      const moreW = measure.querySelector<HTMLElement>("[data-measure-more]")?.offsetWidth ?? 0
      const widthOf = (f: Form[], i: number) => (f[i] === "inline" ? inlineW[i] : COMPACT_W[fs[i].selection])

      if (redecideForms || !forms) {
        const next: Form[] = fs.map((f) => (f.compact ? "compact" : "inline"))
        // Multi filters whose MAX width can't fit become MultiSelectInputs, rightmost first.
        for (let i = fs.length - 1; i >= 0; i--) {
          if (rowWidth(fs.map((_, j) => widthOf(next, j))) <= available) break
          if (fs[i].selection === "multiple" && next[i] === "inline") next[i] = "compact"
        }
        forms = next
      }
      const f = forms
      // Smallest number of filters (from the right) moved into More that fits.
      let inMore = fs.length
      for (let k = 0; k <= fs.length; k++) {
        const widths = fs.slice(0, fs.length - k).map((_, i) => widthOf(f, i))
        if (k > 0) widths.push(moreW)
        if (rowWidth(widths) <= available) {
          inMore = k
          break
        }
      }
      setLayout((prev) =>
        prev && prev.inMore === inMore && prev.forms.join() === f.join() ? prev : { forms: f, inMore },
      )
    }
    compute(true)
    // Observers schedule work for the next frame instead of re-rendering
    // inside their callback (avoids the ResizeObserver loop error).
    let raf = 0
    let redecide = false
    const schedule = (forms: boolean) => {
      redecide = redecide || forms
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        compute(redecide)
        redecide = false
      })
    }
    // Row resized → only the More split changes.
    const rowRO = new ResizeObserver(() => schedule(false))
    rowRO.observe(row)
    // Measured widths changed (fonts loaded, labels changed) → re-decide forms.
    let first = true
    const measureRO = new ResizeObserver(() => {
      if (first) return void (first = false) // initial observe callback
      schedule(true)
    })
    measureRO.observe(measure)
    for (const el of measure.children) measureRO.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      rowRO.disconnect()
      measureRO.disconnect()
    }
  }, [shape])

  const forms = layout?.forms ?? filters.map((f) => (f.compact ? "compact" : "inline"))
  const visibleCount = n - (layout?.inMore ?? 0)
  const inMore = filters.slice(visibleCount)
  const moreCount = inMore.reduce((s, f) => s + f.values.length, 0)

  return (
    <div
      ref={rowRef}
      data-slot="data-grid-quick-filters"
      data-in-more={layout?.inMore ?? 0}
      className={cn("c3-data-grid-quick-filters relative flex min-w-0 flex-1 items-center gap-[var(--c3-style-spacing-8)]", className)}
      {...props}
    >
      {filters.slice(0, visibleCount).map((f, i) =>
        forms[i] === "inline" ? <ExpandedFilter key={f.id} filter={f} /> : <CompactFilter key={f.id} filter={f} />,
      )}
      {inMore.length > 0 ? <MoreFilters filters={inMore} count={moreCount} /> : null}

      {/* Hidden measuring layer: MAX widths of the inline controls (segmented
          buttons with every item checked) + the More button. Inert. */}
      <div ref={measureRef} className="c3-data-grid-quick-filters__measure" aria-hidden inert>
        {filters.map((f) => (
          <div key={f.id} data-measure-inline className="inline-flex">
            {f.compact ? (
              <div style={{ width: COMPACT_W[f.selection] }} />
            ) : (
              // Fixed, selection-independent values so clicking never changes
              // a measurement: multi = all checked (max width), single = "All".
              <ExpandedFilter filter={{ ...f, values: f.selection === "multiple" ? f.options.map((o) => o.value) : [] }} />
            )}
          </div>
        ))}
        <div data-measure-more className="inline-flex">
          <MoreButton count={99} />
        </div>
      </div>
    </div>
  )
}

function ExpandedFilter({ filter: f }: { filter: DataGridQuickFilterDef }) {
  if (f.selection === "multiple") {
    // Table quick filters: SegmentedButton is MULTI-select, size md (32px).
    return (
      <SegmentedButton type="multiple" size="md" aria-label={`${f.label} quick filter`} value={f.values} onValueChange={f.setValues}>
        {f.options.map((o) => (
          <SegmentedButtonItem key={o.value} value={o.value}>{o.label}</SegmentedButtonItem>
        ))}
      </SegmentedButton>
    )
  }
  // Single choice: boxed Tabs, size md (32px). "All" clears.
  return (
    <Tabs variant="boxed" size="md" value={f.values[0] ?? "all"} onValueChange={(v) => f.setValues(v === "all" ? [] : [v])}>
      <TabsList aria-label={`${f.label} quick filter`}>
        <TabsTrigger value="all">All</TabsTrigger>
        {f.options.map((o) => (
          <TabsTrigger key={o.value} value={o.value}>{o.label}</TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

function CompactFilter({ filter: f }: { filter: DataGridQuickFilterDef }) {
  if (f.selection === "multiple") {
    return (
      <div className="shrink-0" style={{ width: COMPACT_W.multiple }}>
        <MultiSelectInput overflow="collapse" aria-label={`${f.label} quick filter`} placeholder={f.label} options={f.options} values={f.values} onValuesChange={f.setValues} />
      </div>
    )
  }
  return (
    <div className="shrink-0" style={{ width: COMPACT_W.single }}>
      <Combobox aria-label={`${f.label} quick filter`} placeholder={f.label} options={f.options} value={f.values[0] ?? null} onValueChange={(v) => f.setValues(v ? [v] : [])} />
    </div>
  )
}

function MoreButton({ count, ...props }: { count: number } & React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="outline"
      appearance="neutral"
      size="md"
      trailingIcon={<ChevronDown />}
      badge={count > 0 ? count : undefined}
      badgeAppearance="info"
      {...props}
    >
      More
    </Button>
  )
}

/** "More ▾" — the overflowed filters as `Label [count] ›` rows, each opening a
 *  submenu with the real selection UI. */
function MoreFilters({ filters, count }: { filters: DataGridQuickFilterDef[]; count: number }) {
  const [open, setOpen] = React.useState(false)
  const [sub, setSub] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState("")
  const menuRef = React.useRef<HTMLDivElement>(null)
  const close = (o: boolean) => {
    setOpen(o)
    if (!o) {
      setSub(null)
      setQuery("")
    }
  }
  const active = filters.find((f) => f.id === sub)
  const q = query.trim().toLowerCase()
  const visibleOptions = active ? active.options.filter((o) => !q || o.label.toLowerCase().includes(q)) : []

  return (
    <DropdownMenu align="end" open={open} onOpenChange={close} contentRef={menuRef} className="min-w-[200px]">
      <DropdownMenuTrigger>
        <MoreButton count={count} aria-label={count > 0 ? `More filters, ${count} selected` : "More filters"} />
      </DropdownMenuTrigger>
      {filters.map((f) => (
        <DropdownMenuItem
          key={f.id}
          value={f.id}
          label={f.label}
          badge={f.values.length > 0 ? <Badge variant="soft" appearance="info" size="sm">{f.values.length}</Badge> : undefined}
          trailingIcon={<ChevronRight />}
          closeOnSelect={false}
          onSelect={() => {
            setQuery("")
            setSub((s) => (s === f.id ? null : f.id))
          }}
          submenuOpen={sub === f.id}
          onSubmenuOpenChange={(o) => setSub(o ? f.id : null)}
        />
      ))}
      {/* The selection submenu, opening beside the More menu. Rendered inside
          the More menu's tree so presses in it don't dismiss the parent; the
          hidden <li> stops its key events reaching the parent list. */}
      <li role="none" className="hidden" onKeyDown={(e) => e.stopPropagation()}>
        {active ? (
          <DropdownMenu
            // Opens to the RIGHT of the More menu (the library's submenu
            // convention); Radix flips it left when there isn't room.
            side="right"
            align="start"
            className="max-h-[320px] w-[220px]"
            multiple={active.selection === "multiple"}
            anchorRef={menuRef}
            open={open && sub != null}
            onOpenChange={(o) => {
              if (!o) setSub(null)
            }}
          >
            {active.selection === "multiple" ? (
              <DropdownMenuHeader
                search
                searchValue={query}
                onSearchChange={setQuery}
                selectAll
                selectAllCount={visibleOptions.length}
                onSelectAll={() => active.setValues([...new Set([...active.values, ...visibleOptions.map((o) => o.value)])])}
                onReset={() => active.setValues([])}
              />
            ) : (
              <DropdownMenuItem value="__all" label="All" selected={active.values.length === 0} onSelect={() => active.setValues([])} closeOnSelect={false} />
            )}
            {visibleOptions.map((o) => (
              <DropdownMenuItem
                key={o.value}
                value={o.value}
                label={o.label}
                selected={active.values.includes(o.value)}
                closeOnSelect={false}
                onSelect={() =>
                  active.selection === "multiple"
                    ? active.setValues(active.values.includes(o.value) ? active.values.filter((v) => v !== o.value) : [...active.values, o.value])
                    : active.setValues([o.value])
                }
              />
            ))}
          </DropdownMenu>
        ) : null}
      </li>
    </DropdownMenu>
  )
}

export { DataGridQuickFilters }
export type { DataGridQuickFiltersProps }
