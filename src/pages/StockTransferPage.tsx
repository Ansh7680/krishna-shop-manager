import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY, todayIST } from '@/lib/format';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select } from '@/components/ui';
import { SearchableItemSelect } from '@/components/billing/SearchableItemSelect';

export const StockTransferPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, transferStock, notify } = useAppStore();
  const locs = state.locations.filter((l) => !l.deleted_at);
  const items = state.items.filter((i) => !i.deleted_at);

  const [itemId, setItemId] = useState(items[0]?.id || '');
  const [fromLoc, setFromLoc] = useState(locs[1]?.id || locs[0]?.id || '');
  const [toLoc, setToLoc] = useState(locs[0]?.id || '');
  const [qty, setQty] = useState('1');
  const [date, setDate] = useState(todayIST());
  const [note, setNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fromLoc === toLoc) {
      notify('Source and destination locations must be different', 'error');
      return;
    }
    const item = items.find((i) => i.id === itemId);
    const available = item?.stock_by_location[fromLoc] || 0;
    const q = Number(qty);
    if (q <= 0 || q > available) {
      notify(`Available stock at source is ${available}`, 'error');
      return;
    }
    transferStock({ item_id: itemId, from_location_id: fromLoc, to_location_id: toLoc, quantity: q, date, note });
    setQty('1'); setNote('');
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.stock_transfer')}</h1>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ArrowLeftRight className="h-5 w-5 text-blue-800" /> {t('inventory.transferStock')}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="sm:col-span-2 lg:col-span-1">
              <Label>{t('billing.item')}</Label>
              <div className="rounded-lg border border-slate-300 bg-white min-h-[44px] flex items-center">
                <SearchableItemSelect
                  items={items}
                  value={itemId}
                  placeholder="Search item by name, SKU or HSN..."
                  onSelect={(id) => setItemId(id)}
                  onClear={() => setItemId('')}
                />
              </div>
            </div>
            <div>
              <Label>{t('inventory.fromLocation')}</Label>
              <Select value={fromLoc} onChange={(e) => setFromLoc(e.target.value)}>
                {locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>{t('inventory.toLocation')}</Label>
              <Select value={toLoc} onChange={(e) => setToLoc(e.target.value)}>
                {locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>{t('inventory.quantity')}</Label>
              <Input type="number" min="0.01" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} required />
            </div>
            <div>
              <Label>{t('app.date')}</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <Label>{t('app.notes')}</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Shop refill, etc." />
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
              <Button type="submit">{t('inventory.transferStock')}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Transfer History</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-3">Transfer No</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3">From → To</th>
                <th className="py-2 text-right">Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.stockTransfers.map((tr) => {
                const it = state.items.find((i) => i.id === tr.item_id);
                const f = state.locations.find((l) => l.id === tr.from_location_id);
                const to = state.locations.find((l) => l.id === tr.to_location_id);
                return (
                  <tr key={tr.id}>
                    <td className="py-2.5 pr-3 font-bold text-blue-900">{tr.transfer_no}</td>
                    <td className="py-2.5 pr-3">{formatDateDDMMYYYY(tr.date)}</td>
                    <td className="py-2.5 pr-3 font-semibold">{it?.name}</td>
                    <td className="py-2.5 pr-3">{f?.name} → {to?.name}</td>
                    <td className="py-2.5 text-right font-bold tabular-nums">{tr.quantity} {it?.unit}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};
