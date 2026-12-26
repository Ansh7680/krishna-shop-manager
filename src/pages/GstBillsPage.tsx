import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, FileSpreadsheet, Pencil, Search, ShieldCheck } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { exportToExcel, formatMoneyCol } from '@/lib/export';
import { exportSimpleTablePdf } from '@/lib/pdf';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, StatCard } from '@/components/ui';

interface GstBillRow {
  id: string;
  bill_no: string;
  type: 'sale' | 'purchase' | 'sale_return' | 'purchase_return' | 'booking';
  type_label: string;
  date: string;
  party_name: string;
  party_gst: string;
  shop_name_used: string;
  shop_gst?: string;
  subtotal_paise: number;
  gst_paise: number;
  weight_paise: number;
  wages_paise: number;
  total_paise: number;
}

export const GstBillsPage: React.FC = () => {
  const navigate = useNavigate();
  const { state } = useAppStore();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | GstBillRow['type']>('all');
  const [firmFilter, setFirmFilter] = useState<'all' | 'primary' | 'secondary'>('all');

  const primaryName = state.shopProfile.shop_name_primary;
  const secondaryName = state.shopProfile.shop_name_secondary;

  const rows = useMemo((): GstBillRow[] => {
    const out: GstBillRow[] = [];

    state.sales.filter((s) => !s.deleted_at && (s.party_gst || '').trim()).forEach((s) => {
      out.push({
        id: s.id, bill_no: s.bill_no, type: 'sale', type_label: 'Sale Bill',
        date: s.date, party_name: s.party_name, party_gst: s.party_gst!.trim(),
        shop_name_used: s.shop_name_used || primaryName,
        shop_gst: s.shop_gst_used || state.shopProfile.gst_number,
        subtotal_paise: s.subtotal_paise, gst_paise: s.gst_total_paise,
        weight_paise: s.weight_charge_paise || 0, wages_paise: s.wages_charge_paise || 0,
        total_paise: s.total_paise
      });
    });

    state.purchases.filter((p) => !p.deleted_at && (p.party_gst || '').trim()).forEach((p) => {
      out.push({
        id: p.id, bill_no: p.bill_no, type: 'purchase', type_label: 'Purchase Bill',
        date: p.date, party_name: p.party_name, party_gst: p.party_gst!.trim(),
        shop_name_used: p.shop_name_used || primaryName,
        shop_gst: p.shop_gst_used || state.shopProfile.gst_number,
        subtotal_paise: p.subtotal_paise, gst_paise: p.gst_total_paise,
        weight_paise: p.weight_charge_paise || 0, wages_paise: p.wages_charge_paise || 0,
        total_paise: p.total_paise
      });
    });

    state.returns.filter((r) => !r.deleted_at && (r.party_gst || '').trim()).forEach((r) => {
      out.push({
        id: r.id, bill_no: r.note_no, type: r.return_type,
        type_label: r.return_type === 'sale_return' ? 'Sale Return' : 'Purchase Return',
        date: r.date, party_name: r.party_name, party_gst: r.party_gst!.trim(),
        shop_name_used: r.shop_name_used || primaryName,
        shop_gst: r.shop_gst_used || state.shopProfile.gst_number,
        subtotal_paise: r.subtotal_paise || 0, gst_paise: r.gst_total_paise || 0,
        weight_paise: r.weight_charge_paise || 0, wages_paise: r.wages_charge_paise || 0,
        total_paise: r.total_paise
      });
    });

    state.bookings.filter((b) => !b.deleted_at && (b.party_gst || '').trim()).forEach((b) => {
      out.push({
        id: b.id, bill_no: b.booking_no, type: 'booking', type_label: 'Advance Booking',
        date: b.booking_date, party_name: b.party_name, party_gst: b.party_gst!.trim(),
        shop_name_used: b.shop_name_used || primaryName,
        shop_gst: b.shop_gst_used || state.shopProfile.gst_number,
        subtotal_paise: b.subtotal_paise || 0, gst_paise: b.gst_total_paise || 0,
        weight_paise: b.weight_charge_paise || 0, wages_paise: b.wages_charge_paise || 0,
        total_paise: b.total_paise
      });
    });

    return out
      .filter((r) => (typeFilter === 'all' ? true : r.type === typeFilter))
      .filter((r) => {
        if (firmFilter === 'primary') return r.shop_name_used === primaryName;
        if (firmFilter === 'secondary') return r.shop_name_used === secondaryName;
        return true;
      })
      .filter(
        (r) =>
          !search.trim() ||
          r.party_gst.toLowerCase().includes(search.toLowerCase()) ||
          r.bill_no.toLowerCase().includes(search.toLowerCase()) ||
          r.party_name.toLowerCase().includes(search.toLowerCase()) ||
          r.shop_name_used.toLowerCase().includes(search.toLowerCase())
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state, typeFilter, firmFilter, search, primaryName, secondaryName]);

  const totalGst = rows.reduce((s, r) => s + r.gst_paise, 0);
  const totalValue = rows.reduce((s, r) => s + r.total_paise, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">All GST Bill Data</h1>
          <p className="text-xs sm:text-sm text-slate-500">All Sale, Purchase, Return &amp; Booking bills that include a GST number</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              exportToExcel('krishna_all_gst_bills.xlsx', [
                {
                  name: 'All GST Bills',
                  rows: rows.map((r) => ({
                    BillNo: r.bill_no,
                    Firm: r.shop_name_used,
                    Type: r.type_label,
                    Date: formatDateDDMMYYYY(r.date),
                    Party: r.party_name,
                    PartyGST: r.party_gst,
                    ShopGST: r.shop_gst || '',
                    Taxable: formatMoneyCol(r.subtotal_paise),
                    GST: formatMoneyCol(r.gst_paise),
                    WeightCharge: formatMoneyCol(r.weight_paise),
                    WagesCharge: formatMoneyCol(r.wages_paise),
                    Total: formatMoneyCol(r.total_paise)
                  }))
                }
              ])
            }
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" /> Export Excel
          </Button>
          <Button
            size="sm"
            onClick={() =>
              exportSimpleTablePdf(
                `${state.shopProfile.shop_name_primary} – All GST Bill Data`,
                `GST 1: ${state.shopProfile.gst_number}${state.shopProfile.gst_number_secondary ? ` | GST 2: ${state.shopProfile.gst_number_secondary}` : ''}`,
                ['Bill No', 'Firm', 'Type', 'Date', 'Party', 'Party GST', 'GST Amt', 'Total'],
                rows.map((r) => [r.bill_no, r.shop_name_used, r.type_label, formatDateDDMMYYYY(r.date), r.party_name, r.party_gst, formatINR(r.gst_paise), formatINR(r.total_paise)]),
                'krishna_all_gst_bills.pdf'
              )
            }
          >
            <Download className="h-4 w-4" /> Export PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label="Total GST Bills" value={String(rows.length)} icon={<ShieldCheck className="h-5 w-5" />} tone="blue" />
        <StatCard label="Total GST Tax Amount" value={formatINR(totalGst)} icon={<ShieldCheck className="h-5 w-5" />} tone="amber" />
        <StatCard label="Total GST Bill Value" value={formatINR(totalValue)} icon={<ShieldCheck className="h-5 w-5" />} tone="emerald" />
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input className="pl-9" placeholder="Search GST number, bill no, firm, or party..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          <Button size="sm" variant={firmFilter === 'all' ? 'default' : 'outline'} onClick={() => setFirmFilter('all')}>All Firms</Button>
          <Button size="sm" variant={firmFilter === 'primary' ? 'default' : 'outline'} onClick={() => setFirmFilter('primary')}>{primaryName}</Button>
          <Button size="sm" variant={firmFilter === 'secondary' ? 'amber' : 'outline'} onClick={() => setFirmFilter('secondary')}>{secondaryName}</Button>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto">
        {([
          ['all', 'All'],
          ['sale', 'Sales'],
          ['purchase', 'Purchases'],
          ['sale_return', 'Sale Ret.'],
          ['purchase_return', 'Purch. Ret.'],
          ['booking', 'Bookings']
        ] as const).map(([id, label]) => (
          <Button key={id} size="sm" variant={typeFilter === id ? 'default' : 'outline'} onClick={() => setTypeFilter(id)}>
            {label}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>GST Bills ({rows.length})</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                <th className="p-3">Bill No</th>
                <th className="p-3">Firm</th>
                <th className="p-3">Type</th>
                <th className="p-3">Date</th>
                <th className="p-3">Party &amp; GST No</th>
                <th className="p-3 text-right">Taxable</th>
                <th className="p-3 text-right">GST</th>
                <th className="p-3 text-right">Wt/Wages</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr><td colSpan={10} className="p-8 text-center text-slate-500">No bills with a GST number yet. Add a GST number when creating any bill to see it here automatically.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={`${r.type}-${r.id}`} className="hover:bg-slate-50/70">
                    <td className="p-3 font-extrabold text-blue-950 whitespace-nowrap">{r.bill_no}</td>
                    <td className="p-3 whitespace-nowrap">
                      <Badge variant={r.shop_name_used === secondaryName ? 'warning' : 'default'}>{r.shop_name_used}</Badge>
                    </td>
                    <td className="p-3 whitespace-nowrap"><Badge variant="neutral">{r.type_label}</Badge></td>
                    <td className="p-3 whitespace-nowrap">{formatDateDDMMYYYY(r.date)}</td>
                    <td className="p-3">
                      <p className="font-bold text-slate-900">{r.party_name}</p>
                      <p className="text-xs font-mono font-bold text-blue-800">{r.party_gst}</p>
                    </td>
                    <td className="p-3 text-right tabular-nums whitespace-nowrap">{formatINR(r.subtotal_paise)}</td>
                    <td className="p-3 text-right font-semibold text-amber-800 tabular-nums whitespace-nowrap">{formatINR(r.gst_paise)}</td>
                    <td className="p-3 text-right text-xs tabular-nums whitespace-nowrap">{formatINR(r.weight_paise + r.wages_paise)}</td>
                    <td className="p-3 text-right font-extrabold tabular-nums whitespace-nowrap">{formatINR(r.total_paise)}</td>
                    <td className="p-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => navigate(`/sales/new?type=${r.type}&editId=${r.id}`)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};
