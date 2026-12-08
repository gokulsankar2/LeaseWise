// CSV export helper for DataGridToolbar's download action. Kept in its own
// module (not data-grid.tsx) so the component file only exports components —
// see the react-refresh/only-export-components rule.

/**
 * Escape one CSV cell (RFC 4180) and neutralise spreadsheet formula injection:
 * a string starting with `=`, `+`, `-`, `@`, tab or CR is prefixed with `'` so
 * Excel / Sheets treat it as text instead of evaluating it. Numbers are left
 * alone (a negative number is data, not a formula).
 */
function escapeCsvCell(v: string | number | null | undefined): string {
  if (v == null) return ""
  let s = String(v)
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Serialise headers + rows to a CSV string (CRLF line endings, per RFC 4180). */
function toCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): string {
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(",")).join("\r\n")
}

/**
 * Build + trigger a CSV download of the FULL dataset — pass every column's
 * header + every row's cells, including columns currently hidden in the UI.
 */
function downloadDataGridCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
) {
  const csv = toCsv(headers, rows)
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export { downloadDataGridCsv, escapeCsvCell, toCsv }
