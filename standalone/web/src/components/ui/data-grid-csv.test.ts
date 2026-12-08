import { describe, expect, it } from "vitest"
import { escapeCsvCell, toCsv } from "./data-grid-csv"

describe("escapeCsvCell", () => {
  it("renders null/undefined as an empty cell", () => {
    expect(escapeCsvCell(null)).toBe("")
    expect(escapeCsvCell(undefined)).toBe("")
  })

  it("leaves plain values untouched", () => {
    expect(escapeCsvCell("Acme")).toBe("Acme")
    expect(escapeCsvCell(42)).toBe("42")
  })

  it("quotes cells containing a comma, quote, LF or CR", () => {
    expect(escapeCsvCell("a,b")).toBe('"a,b"')
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""')
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"')
    expect(escapeCsvCell("line1\rline2")).toBe('"line1\rline2"')
  })

  it("neutralises formula-injection prefixes in strings", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)")
    expect(escapeCsvCell("+1")).toBe("'+1")
    expect(escapeCsvCell("-1")).toBe("'-1")
    expect(escapeCsvCell("@cmd")).toBe("'@cmd")
  })

  it("does not prefix negative numbers", () => {
    expect(escapeCsvCell(-5)).toBe("-5")
  })
})

describe("toCsv", () => {
  it("joins headers and rows with CRLF", () => {
    expect(toCsv(["Name", "Count"], [["A", 1], ["B, Inc.", null]])).toBe(
      'Name,Count\r\nA,1\r\n"B, Inc.",',
    )
  })
})
