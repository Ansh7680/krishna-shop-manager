import * as XLSX from 'xlsx';
import { formatDateDDMMYYYY, paiseToRupees } from './format';

export function exportToExcel(filename: string, sheets: Array<{ name: string; rows: Record<string, any>[] }>): void {
  const wb = XLSX.utils.book_new();
  sheets.forEach(({ name, rows }) => {
    const safeName = name.replace(/[\\/?*[\]]/g, '').slice(0, 31) || 'Sheet';
    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Info: 'No records' }]);
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  });
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportToCSV(filename: string, rows: Record<string, any>[]): void {
  const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Info: 'No records' }]);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportJsonBackup(filename: string, data: unknown): { sizeBytes: number } {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { sizeBytes: blob.size };
}

export async function parseSpreadsheetFile(file: File): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheet = wb.Sheets[wb.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet, { defval: '' });
  const rows = json.map((row) => {
    const out: Record<string, string> = {};
    Object.keys(row).forEach((k) => {
      out[k] = String(row[k] ?? '').trim();
    });
    return out;
  });
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  return { headers, rows };
}

export function formatMoneyCol(paise: number): number {
  return Number(paiseToRupees(paise).toFixed(2));
}

export function formatDateCol(dateStr?: string | null): string {
  return formatDateDDMMYYYY(dateStr);
}
