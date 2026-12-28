export interface Column {
  key: string;
  label: string;
  /** Decimals shown in the table view. The CSV file keeps the full number. */
  digits?: number;
}

export type Row = Record<string, string | number | boolean | null | undefined>;

/** A chart's data as a CSV file that spreadsheet programs open directly. */
export function toCsv(columns: Column[], rows: Row[]): string {
  const cell = (value: Row[string]) => {
    const text = String(value ?? '');
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const lines = [columns.map(({ label }) => label), ...rows.map((row) => columns.map(({ key }) => row[key]))];
  return lines.map((line) => line.map(cell).join(',') + '\r\n').join('');
}
