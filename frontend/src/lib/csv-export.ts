// Čista logika izvoza urnika v CSV (US-13, docs/specs/001-izvoz-csv).

// Ime sestavimo na frontendu: glava Content-Disposition med domenama
// frontenda in backenda brez Access-Control-Expose-Headers ni berljiva.
export function buildExportFileName(weekStart: string): string {
  return `shiftflow-urnik-${weekStart}.csv`;
}

// Število podatkovnih vrstic (brez glave) v CSV, ki ga vrne backend.
export function countCsvDataRows(csv: string): number {
  const lines = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.length > 0);

  return Math.max(lines.length - 1, 0);
}

export function describeExport(rowCount: number): string {
  return rowCount === 0
    ? "V izbranem tednu ni objavljenih izmen; izvožena je samo glava."
    : `Izvoženih izmen: ${rowCount}.`;
}
