import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, FileSpreadsheet, Pencil } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY, formatINR, paiseToRupees, rupeesToPaise } from '@/lib/format';
import { exportToExcel, formatMoneyCol } from '@/lib/export';
import { exportSimpleTablePdf } from '@/lib/pdf';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal } from '@/components/ui';

type ReportTab =
  | 'sales'
  | 'purchases'
  | 'sale_returns'
  | 'purchase_returns'
  | 'stock'
  | 'ledger'
  | 'attendance'
  | 'salary'
  | 'cash_book'
  | 'upi'
  | 'gst_summary';

const TABS: Array<{ id: ReportTab; label: string }> = [
  { id: 'sales', label: 'Sales' },
  { id: 'purchases', label: 'Purchases' },
  { id: 'sale_returns', label: 'Sale Returns' },
  { id: 'purchase_returns', label: 'Purchase Returns' },
  { id: 'stock', label: 'Stock (Per Location)' },
  { id: 'ledger', label: 'Udhaar Ledger' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'salary', label: 'Salary' },
  { id: 'cash_book', label: 'Cash Book' },
  { id: 'upi', label: 'UPI / Bank' },
  { id: 'gst_summary', label: 'GST Summary' }
];

interface EditTarget {
  tab: ReportTab;
  id: string;
  label: string;
  amount: string;
  paid?: string;
  note?: string;
}

export const ReportsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    state,
    isOwner,
    updateLedgerEntry,
    updateUpiTransaction,
    updatePayslip,
    updateCashDay,
    updateItem
  } = useAppStore();
  const [tab, setTab] = useState<ReportTab>('sales');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [firmFilter, setFirmFilter] = useState<'all' | 'primary' | 'secondary'>('all');
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);

  const primaryName = state.shopProfile.shop_name_primary;
  const secondaryName = state.shopProfile.shop_name_secondary;

  const reportData = useMemo((): {
    headers: string[];
    rows: string[][];
    rowMeta: Array<{ id: string; label: string; editAction?: () => void }>;
    excelRows: Record<string, any>[];
  } => {
    const inRange = (d: string) => {
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };
    const matchesFirm = (shopName?: string) => {
      const firm = shopName || primaryName;
      if (firmFilter === 'primary') return firm === primaryName;
      if (firmFilter === 'secondary') return firm === secondaryName;
      return true;
    };

    switch (tab) {
      case 'sales': {
        const list = state.sales.filter((s) => !s.deleted_at && inRange(s.date) && matchesFirm(s.shop_name_used));
        return {
          headers: ['Bill No', 'Firm', 'Date', 'Customer', 'Mode', 'Cash', 'Online', 'Balance', 'Total'],
          rows: list.map((s) => [s.bill_no, s.shop_name_used || primaryName, formatDateDDMMYYYY(s.date), s.party_name, s.payment_mode, formatINR(s.cash_amount_paise), formatINR(s.online_amount_paise), formatINR(s.balance_paise), formatINR(s.total_paise)]),
          rowMeta: list.map((s) => ({
            id: s.id,
            label: s.bill_no,
            editAction: () => navigate(`/sales/new?type=sale&editId=${s.id}`)
          })),
          excelRows: list.map((s) => ({ BillNo: s.bill_no, Firm: s.shop_name_used || primaryName, Date: formatDateDDMMYYYY(s.date), Customer: s.party_name, Mode: s.payment_mode, Cash: formatMoneyCol(s.cash_amount_paise), Online: formatMoneyCol(s.online_amount_paise), Balance: formatMoneyCol(s.balance_paise), Total: formatMoneyCol(s.total_paise) }))
        };
      }
      case 'purchases': {
        const list = state.purchases.filter((p) => !p.deleted_at && inRange(p.date) && matchesFirm(p.shop_name_used));
        return {
          headers: ['Bill No', 'Firm', 'Date', 'Supplier', 'Paid', 'Balance', 'Total'],
          rows: list.map((p) => [p.bill_no, p.shop_name_used || primaryName, formatDateDDMMYYYY(p.date), p.party_name, formatINR(p.paid_paise), formatINR(p.balance_paise), formatINR(p.total_paise)]),
          rowMeta: list.map((p) => ({
            id: p.id,
            label: p.bill_no,
            editAction: () => navigate(`/sales/new?type=purchase&editId=${p.id}`)
          })),
          excelRows: list.map((p) => ({ BillNo: p.bill_no, Firm: p.shop_name_used || primaryName, Date: formatDateDDMMYYYY(p.date), Supplier: p.party_name, Paid: formatMoneyCol(p.paid_paise), Balance: formatMoneyCol(p.balance_paise), Total: formatMoneyCol(p.total_paise) }))
        };
      }
      case 'sale_returns':
      case 'purchase_returns': {
        const list = state.returns.filter((r) => !r.deleted_at && r.return_type === (tab === 'sale_returns' ? 'sale_return' : 'purchase_return') && inRange(r.date) && matchesFirm(r.shop_name_used));
        return {
          headers: ['Note No', 'Firm', 'Date', 'Original Bill', 'Party', 'Reason', 'Total'],
          rows: list.map((r) => [r.note_no, r.shop_name_used || primaryName, formatDateDDMMYYYY(r.date), r.original_bill_no, r.party_name, r.reason, formatINR(r.total_paise)]),
          rowMeta: list.map((r) => ({
            id: r.id,
            label: r.note_no,
            editAction: () => navigate(`/sales/new?type=${r.return_type}&editId=${r.id}`)
          })),
          excelRows: list.map((r) => ({ NoteNo: r.note_no, Firm: r.shop_name_used || primaryName, Date: formatDateDDMMYYYY(r.date), OriginalBill: r.original_bill_no, Party: r.party_name, Reason: r.reason, Total: formatMoneyCol(r.total_paise) }))
        };
      }
      case 'stock': {
        const locs = state.locations.filter((l) => !l.deleted_at);
        const list = state.items.filter((i) => !i.deleted_at);
        return {
          headers: ['Item', 'Unit', ...locs.map((l) => l.name), 'Total Qty', 'Value'],
          rows: list.map((it) => {
            const tot = Object.values(it.stock_by_location).reduce((a, b) => a + b, 0);
            return [it.name, it.unit, ...locs.map((l) => String(it.stock_by_location[l.id] || 0)), String(tot), formatINR(tot * it.purchase_price_paise)];
          }),
          rowMeta: list.map((it) => ({
            id: it.id,
            label: it.name,
            editAction: () => setEditTarget({ tab: 'stock', id: it.id, label: it.name, amount: String(paiseToRupees(it.purchase_price_paise)), paid: String(paiseToRupees(it.selling_price_paise)), note: it.name })
          })),
          excelRows: list.map((it) => {
            const tot = Object.values(it.stock_by_location).reduce((a, b) => a + b, 0);
            const obj: Record<string, any> = { Item: it.name, Unit: it.unit };
            locs.forEach((l) => { obj[l.name] = it.stock_by_location[l.id] || 0; });
            obj.TotalQty = tot;
            obj.Value = formatMoneyCol(tot * it.purchase_price_paise);
            return obj;
          })
        };
      }
      case 'ledger': {
        const list = state.ledgerEntries.filter((l) => !l.deleted_at && inRange(l.date));
        return {
          headers: ['Date', 'Party', 'Type', 'Amount', 'Paid', 'Balance', 'Status'],
          rows: list.map((l) => [formatDateDDMMYYYY(l.date), l.party_name, l.entry_type, formatINR(l.amount_paise), formatINR(l.paid_paise), formatINR(l.balance_paise), l.status]),
          rowMeta: list.map((l) => ({
            id: l.id,
            label: l.party_name,
            editAction: () => setEditTarget({ tab: 'ledger', id: l.id, label: l.party_name, amount: String(paiseToRupees(l.amount_paise)), paid: String(paiseToRupees(l.paid_paise)), note: l.notes || '' })
          })),
          excelRows: list.map((l) => ({ Date: formatDateDDMMYYYY(l.date), Party: l.party_name, Type: l.entry_type, Amount: formatMoneyCol(l.amount_paise), Paid: formatMoneyCol(l.paid_paise), Balance: formatMoneyCol(l.balance_paise), Status: l.status }))
        };
      }
      case 'attendance': {
        const list = state.attendance.filter((a) => !a.deleted_at && inRange(a.date));
        return {
          headers: ['Date', 'Employee', 'Status', 'Overtime (hrs)'],
          rows: list.map((a) => [formatDateDDMMYYYY(a.date), state.employees.find((e) => e.id === a.employee_id)?.name || '-', a.status, String(a.overtime_hours)]),
          rowMeta: list.map((a) => ({ id: a.id, label: a.date, editAction: () => navigate('/attendance') })),
          excelRows: list.map((a) => ({ Date: formatDateDDMMYYYY(a.date), Employee: state.employees.find((e) => e.id === a.employee_id)?.name || '-', Status: a.status, OvertimeHrs: a.overtime_hours }))
        };
      }
      case 'salary': {
        const list = state.payslips.filter((p) => !p.deleted_at);
        return {
          headers: ['Payslip No', 'Month', 'Employee', 'Days', 'Gross', 'Advance Ded', 'Net Pay', 'Paid'],
          rows: list.map((p) => [p.payslip_no, p.month, p.employee_name, String(p.effective_days), formatINR(p.gross_paise), formatINR(p.advance_deducted_paise), formatINR(p.net_pay_paise), p.paid ? 'YES' : 'NO']),
          rowMeta: list.map((p) => ({
            id: p.id,
            label: `${p.employee_name} (${p.month})`,
            editAction: () => setEditTarget({ tab: 'salary', id: p.id, label: p.payslip_no, amount: String(paiseToRupees(p.gross_paise)), paid: String(paiseToRupees(p.advance_deducted_paise)), note: p.notes || '' })
          })),
          excelRows: list.map((p) => ({ PayslipNo: p.payslip_no, Month: p.month, Employee: p.employee_name, Days: p.effective_days, Gross: formatMoneyCol(p.gross_paise), AdvDed: formatMoneyCol(p.advance_deducted_paise), NetPay: formatMoneyCol(p.net_pay_paise), Paid: p.paid ? 'YES' : 'NO' }))
        };
      }
      case 'cash_book': {
        const list = state.cashCounterDays.filter((d) => inRange(d.date));
        return {
          headers: ['Date', 'Opening', 'Cash In', 'Cash Out', 'Closing', 'Locked'],
          rows: list.map((d) => [formatDateDDMMYYYY(d.date), formatINR(d.opening_balance_paise), formatINR(d.cash_in_paise), formatINR(d.cash_out_paise), formatINR(d.closing_balance_paise), d.locked ? 'LOCKED' : 'OPEN']),
          rowMeta: list.map((d) => ({
            id: d.date,
            label: formatDateDDMMYYYY(d.date),
            editAction: () => setEditTarget({ tab: 'cash_book', id: d.date, label: formatDateDDMMYYYY(d.date), amount: String(paiseToRupees(d.cash_in_paise)), paid: String(paiseToRupees(d.cash_out_paise)), note: d.notes || '' })
          })),
          excelRows: list.map((d) => ({ Date: formatDateDDMMYYYY(d.date), Opening: formatMoneyCol(d.opening_balance_paise), CashIn: formatMoneyCol(d.cash_in_paise), CashOut: formatMoneyCol(d.cash_out_paise), Closing: formatMoneyCol(d.closing_balance_paise), Locked: d.locked ? 'LOCKED' : 'OPEN' }))
        };
      }
      case 'upi': {
        const list = state.upiTransactions.filter((t) => !t.deleted_at && inRange(t.date));
        return {
          headers: ['Date', 'Person', 'Direction', 'Amount', 'UTR/Ref', 'Source'],
          rows: list.map((t) => [formatDateDDMMYYYY(t.date), t.person_name, t.direction.toUpperCase(), formatINR(t.amount_paise), t.utr_ref || '-', t.source]),
          rowMeta: list.map((t) => ({
            id: t.id,
            label: t.person_name,
            editAction: () => setEditTarget({ tab: 'upi', id: t.id, label: t.person_name, amount: String(paiseToRupees(t.amount_paise)), note: t.description })
          })),
          excelRows: list.map((t) => ({ Date: formatDateDDMMYYYY(t.date), Person: t.person_name, Direction: t.direction, Amount: formatMoneyCol(t.amount_paise), UTR: t.utr_ref || '', Source: t.source }))
        };
      }
      case 'gst_summary': {
        const outGst = state.sales.filter((s) => !s.deleted_at && inRange(s.date)).reduce((s, x) => s + x.gst_total_paise, 0);
        const outTaxable = state.sales.filter((s) => !s.deleted_at && inRange(s.date)).reduce((s, x) => s + x.subtotal_paise, 0);
        const inGst = state.purchases.filter((p) => !p.deleted_at && inRange(p.date)).reduce((s, x) => s + x.gst_total_paise, 0);
        const inTaxable = state.purchases.filter((p) => !p.deleted_at && inRange(p.date)).reduce((s, x) => s + x.subtotal_paise, 0);
        return {
          headers: ['Category', 'Taxable Value', 'GST Amount', 'Total'],
          rows: [
            ['Output GST (Sales)', formatINR(outTaxable), formatINR(outGst), formatINR(outTaxable + outGst)],
            ['Input GST Credit (Purchases)', formatINR(inTaxable), formatINR(inGst), formatINR(inTaxable + inGst)],
            ['Net GST Payable', '-', formatINR(outGst - inGst), '-']
          ],
          rowMeta: [
            { id: 'out', label: 'Output GST', editAction: () => setTab('sales') },
            { id: 'in', label: 'Input GST', editAction: () => setTab('purchases') },
            { id: 'net', label: 'Net GST' }
          ],
          excelRows: [
            { Category: 'Output GST (Sales)', Taxable: formatMoneyCol(outTaxable), GST: formatMoneyCol(outGst) },
            { Category: 'Input GST Credit (Purchases)', Taxable: formatMoneyCol(inTaxable), GST: formatMoneyCol(inGst) },
            { Category: 'Net GST Payable', Taxable: 0, GST: formatMoneyCol(outGst - inGst) }
          ]
        };
      }
    }
  }, [tab, state, fromDate, toDate, firmFilter, primaryName, secondaryName, navigate]);

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !isOwner) return;
    if (editTarget.tab === 'ledger') {
      updateLedgerEntry(editTarget.id, {
        amount_paise: rupeesToPaise(editTarget.amount),
        paid_paise: rupeesToPaise(editTarget.paid || '0'),
        notes: editTarget.note
      });
    } else if (editTarget.tab === 'upi') {
      updateUpiTransaction(editTarget.id, {
        amount_paise: rupeesToPaise(editTarget.amount),
        description: editTarget.note || ''
      });
    } else if (editTarget.tab === 'salary') {
      updatePayslip(editTarget.id, {
        gross_paise: rupeesToPaise(editTarget.amount),
        advance_deducted_paise: rupeesToPaise(editTarget.paid || '0'),
        notes: editTarget.note
      });
    } else if (editTarget.tab === 'cash_book') {
      updateCashDay(editTarget.id, {
        cash_in_paise: rupeesToPaise(editTarget.amount),
        cash_out_paise: rupeesToPaise(editTarget.paid || '0'),
        notes: editTarget.note
      });
    } else if (editTarget.tab === 'stock') {
      updateItem(editTarget.id, {
        purchase_price_paise: rupeesToPaise(editTarget.amount),
        selling_price_paise: rupeesToPaise(editTarget.paid || '0'),
        name: editTarget.note || editTarget.label
      });
    }
    setEditTarget(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.reports')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Analyze reports, filter by date, export PDF/Excel {isOwner ? '• Owner can edit any row directly' : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => exportToExcel(`krishna_${tab}_report.xlsx`, [{ name: tab, rows: reportData.excelRows }])}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            {t('app.exportExcel')}
          </Button>
          <Button
            size="sm"
            onClick={() =>
              exportSimpleTablePdf(
                `${state.shopProfile.shop_name_primary} – ${TABS.find((x) => x.id === tab)?.label} Report`,
                `${state.shopProfile.shop_name_secondary} • GST: ${state.shopProfile.gst_number}`,
                reportData.headers,
                reportData.rows,
                `krishna_${tab}_report.pdf`
              )
            }
          >
            <Download className="h-4 w-4" />
            {t('app.downloadPdf')}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((tb) => (
          <Button key={tb.id} size="sm" variant={tab === tb.id ? 'default' : 'outline'} onClick={() => setTab(tb.id)}>
            {tb.label}
          </Button>
        ))}
      </div>

      {/* Date Range Filter */}
      <Card>
        <CardContent className="p-3 flex flex-wrap items-end gap-3">
          <div><Label className="text-xs">From Date</Label><Input type="date" className="w-44" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></div>
          <div><Label className="text-xs">To Date</Label><Input type="date" className="w-44" value={toDate} onChange={(e) => setToDate(e.target.value)} /></div>
          <Button size="sm" variant="ghost" onClick={() => { setFromDate(''); setToDate(''); setFirmFilter('all'); }}>Clear</Button>
          {(tab === 'sales' || tab === 'purchases' || tab === 'sale_returns' || tab === 'purchase_returns') && (
            <div className="flex gap-1.5 overflow-x-auto sm:ml-auto">
              <Button size="sm" variant={firmFilter === 'all' ? 'default' : 'outline'} onClick={() => setFirmFilter('all')}>All Firms</Button>
              <Button size="sm" variant={firmFilter === 'primary' ? 'default' : 'outline'} onClick={() => setFirmFilter('primary')}>{primaryName}</Button>
              <Button size="sm" variant={firmFilter === 'secondary' ? 'amber' : 'outline'} onClick={() => setFirmFilter('secondary')}>{secondaryName}</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{TABS.find((x) => x.id === tab)?.label} ({reportData.rows.length} rows)</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                {reportData.headers.map((h) => <th key={h} className="p-3 whitespace-nowrap">{h}</th>)}
                {isOwner && <th className="p-3 text-right whitespace-nowrap">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportData.rows.length === 0 ? (
                <tr><td colSpan={reportData.headers.length + (isOwner ? 1 : 0)} className="p-6 text-center text-slate-500">No records in selected date range.</td></tr>
              ) : (
                reportData.rows.map((r, i) => {
                  const meta = reportData.rowMeta[i];
                  return (
                    <tr key={meta?.id || i} className="hover:bg-slate-50/70">
                      {r.map((cell, ci) => <td key={ci} className="p-3 whitespace-nowrap">{cell}</td>)}
                      {isOwner && (
                        <td className="p-3 text-right whitespace-nowrap">
                          {meta?.editAction && (
                            <Button size="sm" variant="outline" onClick={meta.editAction}>
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Owner Inline Report Record Editor */}
      <Modal open={Boolean(editTarget)} onClose={() => setEditTarget(null)} title={`Edit Report Record – ${editTarget?.label || ''}`}>
        {editTarget && (
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div>
              <Label>
                {editTarget.tab === 'cash_book'
                  ? 'Cash In (₹)'
                  : editTarget.tab === 'stock'
                  ? 'Purchase Price (₹)'
                  : editTarget.tab === 'salary'
                  ? 'Gross Pay (₹)'
                  : 'Amount (₹)'}
              </Label>
              <Input
                type="number"
                step="0.01"
                value={editTarget.amount}
                onChange={(e) => setEditTarget({ ...editTarget, amount: e.target.value })}
                required
              />
            </div>

            {editTarget.paid !== undefined && (
              <div>
                <Label>
                  {editTarget.tab === 'cash_book'
                    ? 'Cash Out (₹)'
                    : editTarget.tab === 'stock'
                    ? 'Selling Price (₹)'
                    : editTarget.tab === 'salary'
                    ? 'Advance Deducted (₹)'
                    : 'Paid Amount (₹)'}
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={editTarget.paid}
                  onChange={(e) => setEditTarget({ ...editTarget, paid: e.target.value })}
                />
              </div>
            )}

            <div>
              <Label>{editTarget.tab === 'stock' ? 'Item Name' : 'Note / Description'}</Label>
              <Input
                value={editTarget.note || ''}
                onChange={(e) => setEditTarget({ ...editTarget, note: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditTarget(null)}>{t('app.cancel')}</Button>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
