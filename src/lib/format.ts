import { BillLineItem } from '@/types';

/**
 * Money math uses integer paise everywhere (₹1.00 = 100 paise)
 * to avoid floating-point rounding bugs.
 */
export function rupeesToPaise(rupees: number | string): number {
  const num = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

/**
 * Indian digit grouping formatter: e.g. 12500000 paise -> ₹1,25,000 or ₹1,25,000.50
 */
export function formatINR(paise: number, showDecimals = false): string {
  const negative = paise < 0;
  const absRupees = Math.abs(Math.round(paise)) / 100;
  const hasFraction = Math.abs(Math.round(paise)) % 100 !== 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: showDecimals || hasFraction ? 2 : 0,
    maximumFractionDigits: 2
  }).format(absRupees);
  return `${negative ? '-' : ''}₹${formatted}`;
}

export function formatINRCompact(paise: number): string {
  const abs = Math.abs(paise) / 100;
  if (abs >= 10000000) return `${paise < 0 ? '-' : ''}₹${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${paise < 0 ? '-' : ''}₹${(abs / 100000).toFixed(2)} L`;
  return formatINR(paise, false);
}

/**
 * Returns current date in Asia/Kolkata as YYYY-MM-DD
 */
export function todayIST(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function currentMonthIST(): string {
  return todayIST().slice(0, 7);
}

export function currentTimeIST(): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(new Date());
}

/**
 * Format YYYY-MM-DD or ISO timestamp to DD/MM/YYYY in Asia/Kolkata
 */
export function formatDateDDMMYYYY(dateInput?: string | null): string {
  if (!dateInput) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const [y, m, d] = dateInput.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return dateInput;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).formatToParts(dt);
  const d = parts.find((p) => p.type === 'day')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const y = parts.find((p) => p.type === 'year')?.value;
  return `${d}/${m}/${y}`;
}

export function formatDateTimeIST(iso?: string | null): string {
  if (!iso) return '-';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${formatDateDDMMYYYY(iso)} ${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(dt)}`;
}

/**
 * Indian Financial Year label (e.g. 2026-27 for dates from Apr 2026 to Mar 2027)
 */
export function getFinancialYear(dateStr: string = todayIST()): string {
  const [yStr, mStr] = dateStr.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  const startYear = m >= 4 ? y : y - 1;
  const endShort = String(startYear + 1).slice(-2);
  return `${startYear}-${endShort}`;
}

export function formatBillNumber(prefix: string, dateStr: string, seq: number): string {
  return `${prefix}/${getFinancialYear(dateStr)}/${String(seq).padStart(4, '0')}`;
}

export function buildUpiUrl(params: {
  upiId: string;
  shopName: string;
  amountPaise: number;
  billNo: string;
}): string {
  const amount = (Math.max(0, params.amountPaise) / 100).toFixed(2);
  const q = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.shopName.trim(),
    am: amount,
    cu: 'INR',
    tn: params.billNo.trim()
  });
  return `upi://pay?${q.toString()}`;
}

export function calculateBillLine(line: {
  id: string;
  item_id: string;
  item_name: string;
  hsn_code: string;
  unit: string;
  location_id: string;
  quantity: number;
  rate_paise: number;
  discount_paise: number;
  gst_percent: number;
}): BillLineItem {
  const gross = Math.round(line.quantity * line.rate_paise);
  const discount = Math.min(gross, Math.max(0, Math.round(line.discount_paise)));
  const taxable = Math.max(0, gross - discount);
  const gst = Math.round((taxable * line.gst_percent) / 100);
  return {
    ...line,
    discount_paise: discount,
    taxable_paise: taxable,
    gst_paise: gst,
    line_total_paise: taxable + gst
  };
}

export function calculateBillTotals(
  items: BillLineItem[],
  extraDiscountPaise = 0,
  weightChargePaise = 0,
  wagesChargePaise = 0
) {
  const subtotal_paise = items.reduce((sum, i) => sum + i.taxable_paise, 0);
  const gst_total_paise = items.reduce((sum, i) => sum + i.gst_paise, 0);
  const weight_charge_paise = Math.max(0, Math.round(weightChargePaise));
  const wages_charge_paise = Math.max(0, Math.round(wagesChargePaise));
  const raw_total = Math.max(
    0,
    subtotal_paise + gst_total_paise + weight_charge_paise + wages_charge_paise - Math.max(0, extraDiscountPaise)
  );
  // Round to nearest whole rupee
  const rounded_total = Math.round(raw_total / 100) * 100;
  const round_off_paise = rounded_total - raw_total;
  return {
    subtotal_paise,
    discount_paise: Math.max(0, extraDiscountPaise),
    gst_total_paise,
    weight_charge_paise,
    wages_charge_paise,
    round_off_paise,
    total_paise: rounded_total
  };
}
