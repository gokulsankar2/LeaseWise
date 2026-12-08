import { describe, expect, it } from "vitest"
import {
  activeFilterKeys,
  dataGridValueOptions,
  describeFilter,
  filterDataGridRows,
  formatValueKey,
  fromDateKey,
  isFilterComplete,
  matchesFilter,
  toDateKey,
  valueKey,
  type DataGridFilterColumn,
  type DataGridFilterState,
} from "./data-grid-filter-model"

type Row = { name: string; status: string | null; amount: number | null; created: Date | null }

const ROWS: Row[] = [
  { name: "Alpha", status: "Active", amount: 10, created: new Date(2026, 0, 5) },
  { name: "Beta", status: "Paused", amount: 25, created: new Date(2026, 1, 1) },
  { name: "Gamma", status: "Active", amount: null, created: null },
  { name: "Delta", status: null, amount: 5, created: new Date(2026, 2, 10) },
]

type K = "name" | "status" | "amount" | "created"
const COLUMNS: DataGridFilterColumn<Row, K>[] = [
  { key: "name", label: "Name", accessor: (r) => r.name },
  { key: "status", label: "Status", accessor: (r) => r.status },
  { key: "amount", label: "Amount", type: "number", accessor: (r) => r.amount },
  { key: "created", label: "Created", type: "date", accessor: (r) => r.created },
]
const col = (k: K) => COLUMNS.find((c) => c.key === k)!

describe("date keys", () => {
  it("round-trips a local date", () => {
    const d = new Date(2026, 9, 9)
    expect(toDateKey(d)).toBe("2026-10-09")
    expect(fromDateKey("2026-10-09")?.getTime()).toBe(d.getTime())
  })
  it("rejects malformed keys", () => {
    expect(fromDateKey("10/09/2026")).toBeUndefined()
  })
})

describe("valueKey / formatValueKey", () => {
  it("maps empties to the empty key, shown as (Empty)", () => {
    expect(valueKey(col("status"), null)).toBe("")
    expect(valueKey(col("status"), "   ")).toBe("")
    expect(formatValueKey(col("status"), "")).toBe("(Empty)")
  })
  it("formats date keys as MM/DD/YYYY", () => {
    expect(formatValueKey(col("created"), "2026-01-05")).toBe("01/05/2026")
  })
  it("uses a column's formatValue with a typed raw value", () => {
    const money: DataGridFilterColumn<Row> = { ...col("amount"), formatValue: (v) => `$${(v as number).toFixed(2)}` }
    expect(formatValueKey(money, "10")).toBe("$10.00")
  })
})

describe("isFilterComplete", () => {
  it("needs operands for operand-taking operators", () => {
    expect(isFilterComplete("text", { kind: "condition", operator: "contains" })).toBe(false)
    expect(isFilterComplete("text", { kind: "condition", operator: "contains", value: "a" })).toBe(true)
    expect(isFilterComplete("text", { kind: "condition", operator: "isEmpty" })).toBe(true)
  })
  it("requires finite numbers and both operands for between", () => {
    expect(isFilterComplete("number", { kind: "condition", operator: "gt", value: "abc" })).toBe(false)
    expect(isFilterComplete("number", { kind: "condition", operator: "between", value: "1" })).toBe(false)
    expect(isFilterComplete("number", { kind: "condition", operator: "between", value: "1", value2: "5" })).toBe(true)
  })
  it("treats an empty values list as incomplete", () => {
    expect(isFilterComplete("text", { kind: "values", values: [] })).toBe(false)
  })
})

describe("matchesFilter", () => {
  it("matches text case-insensitively", () => {
    const f = { kind: "condition", operator: "contains", value: "ALP" } as const
    expect(matchesFilter(col("name"), "Alpha", f)).toBe(true)
    expect(matchesFilter(col("name"), "Beta", f)).toBe(false)
  })
  it("lets negative operators match empty values", () => {
    expect(matchesFilter(col("status"), null, { kind: "condition", operator: "isNot", value: "Active" })).toBe(true)
    expect(matchesFilter(col("status"), null, { kind: "condition", operator: "is", value: "Active" })).toBe(false)
  })
  it("handles number between in either operand order", () => {
    const f = { kind: "condition", operator: "between", value: "20", value2: "5" } as const
    expect(matchesFilter(col("amount"), 10, f)).toBe(true)
    expect(matchesFilter(col("amount"), 25, f)).toBe(false)
  })
  it("compares dates by local day", () => {
    expect(matchesFilter(col("created"), new Date(2026, 0, 5, 23, 59), { kind: "condition", operator: "on", value: "2026-01-05" })).toBe(true)
    expect(matchesFilter(col("created"), new Date(2026, 0, 5), { kind: "condition", operator: "before", value: "2026-01-05" })).toBe(false)
  })
  it("matches values filters by value key, including empties", () => {
    expect(matchesFilter(col("status"), null, { kind: "values", values: [""] })).toBe(true)
  })
})

describe("describeFilter", () => {
  it("renders the result-pill text", () => {
    expect(describeFilter(col("status"), { kind: "values", values: ["Active", ""] })).toBe("Status: Active, (Empty)")
    expect(describeFilter(col("amount"), { kind: "condition", operator: "gte", value: "10" })).toBe("Amount: ≥ 10")
    expect(
      describeFilter(col("created"), { kind: "condition", operator: "between", value: "2026-01-01", value2: "2026-02-01" }),
    ).toBe("Created: between 01/01/2026 and 02/01/2026")
  })
})

describe("filterDataGridRows", () => {
  it("returns a copy of all rows when nothing is filtered", () => {
    const out = filterDataGridRows(ROWS, COLUMNS, {})
    expect(out).toEqual(ROWS)
    expect(out).not.toBe(ROWS)
  })
  it("ANDs filters across columns", () => {
    const out = filterDataGridRows(ROWS, COLUMNS, {
      status: { kind: "values", values: ["Active"] },
      amount: { kind: "condition", operator: "gt", value: "1" },
    })
    expect(out.map((r) => r.name)).toEqual(["Alpha"])
  })
  it("skips the excepted column", () => {
    const out = filterDataGridRows(ROWS, COLUMNS, { status: { kind: "values", values: ["Paused"] } }, "status")
    expect(out).toHaveLength(ROWS.length)
  })
})

describe("activeFilterKeys", () => {
  it("keeps applied order and ignores keys with no column", () => {
    const filters = {
      amount: { kind: "condition", operator: "isEmpty" },
      bogus: { kind: "values", values: ["x"] },
      name: { kind: "condition", operator: "contains", value: "a" },
    } as unknown as Partial<Record<K, never>>
    expect(activeFilterKeys(COLUMNS, filters)).toEqual(["amount", "name"])
  })
})

describe("dataGridValueOptions", () => {
  it("cascades from OTHER columns' filters only", () => {
    const filters = {
      status: { kind: "values", values: ["Active"] },
      amount: { kind: "condition", operator: "gte", value: "10" },
    } satisfies DataGridFilterState<K>
    // amount ≥ 10 leaves Alpha (Active) + Beta (Paused); status's own filter doesn't hide Paused.
    expect(dataGridValueOptions(ROWS, COLUMNS, filters, "status").map((o) => o.value)).toEqual(["Active", "Paused"])
  })
  it("keeps included values listed even when hidden by other filters", () => {
    const filters = {
      status: { kind: "values", values: ["Paused"] },
      name: { kind: "condition", operator: "is", value: "Alpha" },
    } satisfies DataGridFilterState<K>
    expect(dataGridValueOptions(ROWS, COLUMNS, filters, "status").map((o) => o.value)).toEqual(["Active", "Paused"])
  })
  it("sorts numbers numerically with (Empty) last", () => {
    expect(dataGridValueOptions(ROWS, COLUMNS, {}, "amount")).toEqual([
      { value: "5", label: "5" },
      { value: "10", label: "10" },
      { value: "25", label: "25" },
      { value: "", label: "(Empty)" },
    ])
  })
  it("returns [] for an unknown column", () => {
    expect(dataGridValueOptions(ROWS, COLUMNS, {}, "nope" as K)).toEqual([])
  })
})
