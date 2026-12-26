import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, RotateCcw } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY, formatINR, todayIST } from '@/lib/format';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, Label, Modal, Select } from '@/components/ui';

export const ReturnsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state, createReturn, notify } = useAppStore();
  const [open, setOpen] = useState(false);
  const [retType, setRetType] = useState<'sale_return' | 'purchase_return'>('sale_return');
  const [billId, setBillId] = useState('');
  const [qtyMap, setQtyMap] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('Damaged / excess material');
  const [date, setDate] = useState(todayIST());
  const [firmFilter, setFirmFilter] = useState<'all' | 'primary' | 'secondary'>('all');

  const primaryName = state.shopProfile.shop_name_primary;
  const secondaryName = state.shopProfile.shop_name_secondary;
  const filteredReturns = state.returns
    .filter((r) => !r.deleted_at)
    .filter((r) => {
      const firm = r.shop_name_used || primaryName;
      if (firmFilter === 'primary') return firm === primaryName;
      if (firmFilter === 'secondary') return firm === secondaryName;
      return true;
    });

  const bills = retType === 'sale_return' ? state.sales.filter((s) => !s.deleted_at) : state.purchases.filter((p) => !p.deleted_at);
  const selectedBill = bills.find((b) => b.id === billId) || bills[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBill) return;
    const chosen = selectedBill.items
      .map((line) => {
        const q = Number(qtyMap[line.id] || 0);
        if (q <= 0) return null;
        if (q > line.quantity) {
          notify(`Return qty for ${line.item_name} cannot exceed billed qty (${line.quantity})`, 'error');
          return 'ERROR' as const;
        }
        const ratio = q / line.quantity;
        return {
          ...line,
          quantity: q,
          discount_paise: Math.round(line.discount_paise * ratio),
          taxable_paise: Math.round(line.taxable_paise * ratio),
          gst_paise: Math.round(line.gst_paise * ratio),
          line_total_paise: Math.round(line.line_total_paise * ratio)
        };
      });
    if (chosen.some((x) => x === 'ERROR')) return;
    const valid = chosen.filter((x): x is NonNullable<typeof x> & object => Boolean(x));
    if (valid.length === 0) {
      notify('Enter at least one quantity to return', 'error');
      return;
    }
    createReturn({
      return_type: retType,
      original_bill_id: selectedBill.id,
      date,
      items: valid,
      reason
    });
    setOpen(false); setQtyMap({});
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('billing.returnTitle')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Generates Credit Notes (CN) / Debit Notes (DN) and reverses stock &amp; ledger</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/sales/new?type=sale_return')}>
            <Plus className="h-4 w-4" />
            Sale Return
          </Button>
          <Button size="sm" onClick={() => navigate('/sales/new?type=purchase_return')}>
            <Plus className="h-4 w-4" />
            Purchase Return
          </Button>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto">
        <Button size="sm" variant={firmFilter === 'all' ? 'default' : 'outline'} onClick={() => setFirmFilter('all')}>All Firms</Button>
        <Button size="sm" variant={firmFilter === 'primary' ? 'default' : 'outline'} onClick={() => setFirmFilter('primary')}>{primaryName}</Button>
        <Button size="sm" variant={firmFilter === 'secondary' ? 'amber' : 'outline'} onClick={() => setFirmFilter('secondary')}>{secondaryName}</Button>
      </div>

      {filteredReturns.length === 0 ? (
        <EmptyState icon={<RotateCcw className="h-6 w-6" />} title={t('app.noRecords')} description="No credit notes or debit notes recorded yet." />
      ) : (
        <div className="space-y-2.5">
          {filteredReturns.map((r) => (
            <Card key={r.id}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-blue-950">{r.note_no}</span>
                    <Badge variant={(r.shop_name_used || primaryName) === secondaryName ? 'warning' : 'default'}>
                      {r.shop_name_used || primaryName}
                    </Badge>
                    <Badge variant={r.return_type === 'sale_return' ? 'warning' : 'default'}>
                      {r.return_type === 'sale_return' ? t('billing.creditNote') : t('billing.debitNote')}
                    </Badge>
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-1">{r.party_name} (Against {r.original_bill_no})</p>
                  <p className="text-xs text-slate-500">{formatDateDDMMYYYY(r.date)} • {r.reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  <p className="text-base font-extrabold tabular-nums mr-1">{formatINR(r.total_paise)}</p>
                  <Button size="sm" variant="outline" onClick={() => navigate(`/sales/new?type=${r.return_type}&editId=${r.id}`)}>
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t('billing.createReturn')} maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Return Type</Label>
              <Select value={retType} onChange={(e) => { setRetType(e.target.value as any); setBillId(''); setQtyMap({}); }}>
                <option value="sale_return">Sale Return (Credit Note)</option>
                <option value="purchase_return">Purchase Return (Debit Note)</option>
              </Select>
            </div>
            <div>
              <Label>{t('app.date')}</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
          </div>

          <div>
            <Label>{t('billing.originalBill')}</Label>
            <Select value={selectedBill?.id || ''} onChange={(e) => { setBillId(e.target.value); setQtyMap({}); }}>
              {bills.map((b) => <option key={b.id} value={b.id}>{b.bill_no} – {b.party_name} ({formatINR(b.total_paise)})</option>)}
            </Select>
          </div>

          {selectedBill && (
            <Card className="bg-slate-50">
              <CardHeader className="py-2.5 px-3"><CardTitle className="text-xs uppercase text-slate-600">Select Return Quantities</CardTitle></CardHeader>
              <CardContent className="p-3 pt-0 space-y-2">
                {selectedBill.items.map((line) => (
                  <div key={line.id} className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg p-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{line.item_name}</p>
                      <p className="text-[11px] text-slate-500">Billed: {line.quantity} {line.unit} @ {formatINR(line.rate_paise)}</p>
                    </div>
                    <Input
                      className="w-24 min-h-[38px]"
                      type="number"
                      min="0"
                      max={line.quantity}
                      step="0.01"
                      placeholder="0"
                      value={qtyMap[line.id] || ''}
                      onChange={(e) => setQtyMap((prev) => ({ ...prev, [line.id]: e.target.value }))}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <div><Label>{t('billing.reason')}</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} required /></div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('billing.createReturn')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
