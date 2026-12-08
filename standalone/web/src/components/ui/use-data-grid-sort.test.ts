import { describe, expect, it } from "vitest"
import { nextDataGridSortState, sortDataGridRows } from "./use-data-grid-sort"

type Row = { id: number; name: string | null; amount: number | null; at?: Date }

const ROWS: Row[] = [
  { id: 1, name: "Item 10", amount: 3 },
  { id: 2, name: "Item 2", amount: null },
  { id: 3, name: null, amount: 1 },
  { id: 4, name: "item 2", amount: 3 },
]
const accessors = { name: (r: Row) => r.name, amount: (r: Row) => r.amount }
const ids = (rows: Row[]) => rows.map((r) => r.id)

describe("nextDataGridSortState", () => {
  it("cycles asc → desc → unsorted on the same column", () => {
    const asc = nextDataGridSortState(null, "name")
    expect(asc).toEqual({ key: "name", direction: "asc" })
    const desc = nextDataGridSortState(asc, "name")
    expect(desc).toEqual({ key: "name", direction: "desc" })
    expect(nextDataGridSortState(desc, "name")).toBeNull()
  })
  it("resets to asc when switching columns", () => {
    expect(nextDataGridSortState({ key: "name", direction: "desc" }, "amount")).toEqual({
      key: "amount",
      direction: "asc",
    })
  })
})

describe("sortDataGridRows", () => {
  it("returns a copy in original order when unsorted or no accessor", () => {
    expect(ids(sortDataGridRows(ROWS, null, accessors))).toEqual([1, 2, 3, 4])
    expect(ids(sortDataGridRows<Row, "missing">(ROWS, { key: "missing", direction: "asc" }, {}))).toEqual([1, 2, 3, 4])
    expect(sortDataGridRows(ROWS, null, accessors)).not.toBe(ROWS)
  })
  it("sorts text naturally and case-insensitively, stable on ties, empties last", () => {
    expect(ids(sortDataGridRows(ROWS, { key: "name", direction: "asc" }, accessors))).toEqual([2, 4, 1, 3])
  })
  it("keeps empties last when descending too", () => {
    expect(ids(sortDataGridRows(ROWS, { key: "name", direction: "desc" }, accessors))).toEqual([1, 2, 4, 3])
    expect(ids(sortDataGridRows(ROWS, { key: "amount", direction: "desc" }, accessors))).toEqual([1, 4, 3, 2])
  })
  it("sorts numbers and dates by value", () => {
    expect(ids(sortDataGridRows(ROWS, { key: "amount", direction: "asc" }, accessors))).toEqual([3, 1, 4, 2])
    const dated = [
      { id: 1, name: "", amount: 0, at: new Date(2026, 5, 1) },
      { id: 2, name: "", amount: 0, at: new Date(2025, 5, 1) },
    ]
    expect(ids(sortDataGridRows(dated, { key: "at", direction: "asc" }, { at: (r: Row) => r.at }))).toEqual([2, 1])
  })
  it("does not mutate the input", () => {
    const copy = [...ROWS]
    sortDataGridRows(ROWS, { key: "amount", direction: "asc" }, accessors)
    expect(ROWS).toEqual(copy)
  })
})
