import * as React from "react"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import "./pagination.scss"

/**
 * c3 Pagination — a presentational, controlled pager (Figma set 44734-12271,
 * page cells from `_Pagination Button` set 44002-19201).
 *
 * The consumer owns the page state: pass `page` (1-based) + `pageCount` and react
 * to `onPageChange`. Two layouts:
 *   controls — prev · page cells · next
 *   full     — items-per-page select · range label · the same controls,
 *              right-aligned (for a table footer)
 *
 * Page cells always fill 7 slots once there are more than 7 pages: the first and
 * last page stay visible and a non-interactive "..." cell replaces each hidden
 * run (Figma `Type=Page Controls Only` at page 1 → `1 2 3 4 5 ... 10`;
 * `Type=With Truncation` at page 6 → `1 ... 5 6 7 ... 10`). A constant slot count
 * means the arrows never move as people page.
 *
 * Reuses Button (ghost icon) for the arrows and DropdownMenu for the items-per-page
 * select. The page cells are a small dedicated element; their sizing/colors/states
 * live in pagination.scss.
 */

type PaginationType = "controls" | "full"

type PaginationProps = Omit<React.ComponentProps<"nav">, "onChange"> & {
  /** Current page, 1-based. Controlled. */
  page: number
  /** Total number of pages. */
  pageCount: number
  /** Called with the page people chose (a page cell or an arrow). */
  onPageChange: (page: number) => void
  /** `controls` = prev · pages · next. `full` adds items-per-page + range label. Default `controls`. */
  type?: PaginationType
  /** `full` only: total item count, for the range label. */
  totalItems?: number
  /** `full` only: items per page, for the range label and the select. */
  pageSize?: number
  /** `full` only: items-per-page options. Default `[12, 24, 48, 96]`. */
  pageSizeOptions?: number[]
  /** `full` only: called with the new page size. Reset `page` to 1 when it fires. */
  onPageSizeChange?: (size: number) => void
  /** `full` only: show the items-per-page select (Figma `Show Items per Page Control`). Default `true`. */
  showItemsPerPage?: boolean
  /** `full` only: show the range label (Figma `Show Pagination Label`). Default `true`. */
  showRangeLabel?: boolean
}

type PageItem = number | "ellipsis-start" | "ellipsis-end"

// 7 slots = first + last + current ± 1 + two ellipses (Figma Pages slot: 7 × 28px cells).
const SLOTS = 7

function pageItems(page: number, pageCount: number): PageItem[] {
  if (pageCount <= SLOTS) {
    return Array.from({ length: pageCount }, (_, i) => i + 1)
  }
  const current = Math.min(Math.max(page, 1), pageCount)
  if (current <= 4) {
    return [1, 2, 3, 4, 5, "ellipsis-end", pageCount]
  }
  if (current >= pageCount - 3) {
    return [1, "ellipsis-start", pageCount - 4, pageCount - 3, pageCount - 2, pageCount - 1, pageCount]
  }
  return [1, "ellipsis-start", current - 1, current, current + 1, "ellipsis-end", pageCount]
}

function PageButton({
  n,
  current,
  onClick,
}: {
  n: number
  current: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      data-slot="pagination-page"
      onClick={onClick}
      aria-label={`Page ${n}`}
      aria-current={current ? "page" : undefined}
      className={cn(
        "pagination__page",
        current && "pagination__page--current",
        "inline-flex items-center justify-center",
        current ? "text-c3-bold-label-l3" : "text-c3-regular-label-l3",
      )}
    >
      {n}
    </button>
  )
}

// Figma `Type=Ellipsis (Not Interactable)` (53019:112898): same 28px cell, "..." in
// regular L3, no hover/pressed. Hidden from assistive tech; the page labels carry the numbers.
function PageEllipsis() {
  return (
    <span
      data-slot="pagination-ellipsis"
      aria-hidden="true"
      className="pagination__page pagination__page--ellipsis inline-flex items-center justify-center text-c3-regular-label-l3"
    >
      ...
    </span>
  )
}

// React 19: ref flows through React.ComponentProps<"nav"> + spread — no forwardRef.
function Pagination({
  className,
  page,
  pageCount,
  onPageChange,
  type = "controls",
  totalItems,
  pageSize,
  pageSizeOptions = [12, 24, 48, 96],
  onPageSizeChange,
  showItemsPerPage = true,
  showRangeLabel = true,
  ...props
}: PaginationProps) {
  const items = pageItems(page, pageCount)
  const atStart = page <= 1
  const atEnd = page >= pageCount
  const perPageLabelId = React.useId()
  const perPageTriggerId = React.useId()

  // An arrow that reaches the first/last page disables itself; a disabled button
  // can't hold focus, so the browser drops it to <body>. Move it to the current
  // page cell instead, so keyboard and screen-reader users keep their place.
  const controlsRef = React.useRef<HTMLDivElement>(null)
  const refocusCurrent = React.useRef(false)
  React.useEffect(() => {
    if (!refocusCurrent.current) return
    refocusCurrent.current = false
    const root = controlsRef.current
    const active = document.activeElement
    const lost = !root?.contains(active) || (active instanceof HTMLButtonElement && active.disabled)
    if (lost) root?.querySelector<HTMLElement>('[aria-current="page"]')?.focus()
  }, [page])

  const goByArrow = (target: number) => {
    refocusCurrent.current = target <= 1 || target >= pageCount
    onPageChange(target)
  }

  const controls = (
    <div ref={controlsRef} data-slot="pagination-controls" className="pagination__controls inline-flex items-center">
      <Button
        variant="ghost"
        appearance="neutral"
        size="icon-sm"
        aria-label="Previous page"
        disabled={atStart}
        onClick={() => goByArrow(page - 1)}
      >
        <ChevronLeft />
      </Button>
      <div data-slot="pagination-pages" className="pagination__pages inline-flex items-center">
        {items.map((item) =>
          typeof item === "number" ? (
            <PageButton
              key={item}
              n={item}
              current={item === page}
              onClick={() => onPageChange(item)}
            />
          ) : (
            <PageEllipsis key={item} />
          ),
        )}
      </div>
      <Button
        variant="ghost"
        appearance="neutral"
        size="icon-sm"
        aria-label="Next page"
        disabled={atEnd}
        onClick={() => goByArrow(page + 1)}
      >
        <ChevronRight />
      </Button>
    </div>
  )

  // Announced on every page change. A visible range label is the status itself
  // (VA.gov pattern); otherwise a visually hidden "Page N of M" carries it.
  const pageStatus = (
    <span data-slot="pagination-status" role="status" aria-atomic="true" className="sr-only">
      {pageCount > 0 ? `Page ${page} of ${pageCount}` : ""}
    </span>
  )

  if (type === "controls") {
    return (
      <nav
        data-slot="pagination"
        data-type="controls"
        aria-label="Pagination"
        className={cn("pagination inline-flex items-center", className)}
        {...props}
      >
        {controls}
        {pageStatus}
      </nav>
    )
  }

  // full: items-per-page select · range label · controls (right-aligned).
  // An empty list keeps the drawn "A - B of N items" shape: "0 - 0 of 0 items".
  const rangeLabel =
    totalItems != null && pageSize != null
      ? `${totalItems === 0 ? 0 : (page - 1) * pageSize + 1} - ${Math.min(page * pageSize, totalItems)} of ${totalItems} items`
      : null
  const showRange = showRangeLabel && rangeLabel != null

  return (
    <nav
      data-slot="pagination"
      data-type="full"
      aria-label="Pagination"
      className={cn("pagination flex w-full items-center", className)}
      {...props}
    >
      {showItemsPerPage && pageSize != null ? (
        <div data-slot="pagination-per-page" className="pagination__per-page flex flex-1 items-center">
          <span id={perPageLabelId} className="pagination__per-page-label text-c3-regular-label-l3">
            Items per page:
          </span>
          <DropdownMenu align="start" matchTriggerWidth>
            <DropdownMenuTrigger>
              <button
                type="button"
                id={perPageTriggerId}
                aria-labelledby={`${perPageLabelId} ${perPageTriggerId}`}
                className="pagination__per-page-select inline-flex items-center justify-between text-c3-regular-body-p2"
              >
                {pageSize}
                <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
              </button>
            </DropdownMenuTrigger>
            {pageSizeOptions.map((n) => (
              <DropdownMenuItem
                key={n}
                label={String(n)}
                selected={n === pageSize}
                onSelect={() => onPageSizeChange?.(n)}
              />
            ))}
          </DropdownMenu>
        </div>
      ) : null}
      {showRange ? (
        <span
          data-slot="pagination-range"
          role="status"
          aria-atomic="true"
          className="pagination__range text-c3-regular-label-l3"
        >
          {rangeLabel}
        </span>
      ) : null}
      {controls}
      {showRange ? null : pageStatus}
    </nav>
  )
}

export { Pagination }
export type { PaginationProps, PaginationType }
