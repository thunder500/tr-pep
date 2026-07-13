/**
 * Escapes a single CSV cell value by quoting it and doubling any internal quotes.
 * Newlines and commas inside values are safely wrapped in quotes.
 */
function escapeCell(value: string | number): string {
  let str = String(value ?? "");
  // Neutralize spreadsheet formula injection: a leading = + - @ tab or CR can be
  // interpreted as a formula by Excel/Sheets, so prefix it with an apostrophe.
  if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
  // Always quote and double internal quotes: simplest safe strategy.
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Builds a CSV string from an array of flat row objects and triggers a browser
 * download. The column order follows the key insertion order of the first row.
 *
 * @param filename - Desired filename for the downloaded file (e.g. "orders.csv").
 * @param rows     - Array of plain objects whose values are strings or numbers.
 */
export function exportCsv(filename: string, rows: Record<string, string | number>[]): void {
  if (rows.length === 0) {
    // No rows means no keys to derive headers from, so download an empty file.
    const blob = new Blob([""], { type: "text/csv;charset=utf-8;" });
    triggerDownload(blob, filename);
    return;
  }

  const headers = Object.keys(rows[0]);
  const headerLine = headers.map(escapeCell).join(",");

  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCell(row[h] ?? "")).join(",")
  );

  const csv = [headerLine, ...dataLines].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, filename);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Release the object URL shortly after to avoid memory leaks.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
