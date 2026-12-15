/** One CSV field, quoted when it holds a comma, quote, or line break (RFC 4180). */
function field(value: string | number | null): string {
  if (value === null) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Rows to CSV text with CRLF line endings, which spreadsheets expect. */
export function toCsv(rows: readonly (readonly (string | number | null)[])[]): string {
  return rows.map((row) => row.map(field).join(',')).join('\r\n') + '\r\n';
}

/** A date as YYYY-MM-DD, or blank. */
export function csvDate(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}
