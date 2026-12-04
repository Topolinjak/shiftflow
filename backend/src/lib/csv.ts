// Pomožne funkcije za izvoz CSV, prilagojene Excelu s slovenskimi
// nastavitvami: ločilo `;`, konec vrstice CRLF in UTF-8 z oznako BOM.

export const CSV_SEPARATOR = ";";
const LINE_BREAK = "\r\n";
const BYTE_ORDER_MARK = "\uFEFF";

// Vrednosti, ki se začnejo s temi znaki, bi Excel lahko izvedel kot formulo.
const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[;"\r\n]/;

export function escapeCsvValue(value: string): string {
  const safeValue = FORMULA_PREFIX.test(value) ? `'${value}` : value;

  if (!NEEDS_QUOTES.test(safeValue)) {
    return safeValue;
  }

  return `"${safeValue.replace(/"/g, '""')}"`;
}

export function toCsv(header: string[], rows: string[][]): string {
  const lines = [header, ...rows].map((cells) =>
    cells.map(escapeCsvValue).join(CSV_SEPARATOR)
  );

  return `${BYTE_ORDER_MARK}${lines.join(LINE_BREAK)}${LINE_BREAK}`;
}
