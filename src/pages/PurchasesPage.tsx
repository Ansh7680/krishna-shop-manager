import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { PaymentMode } from '@/types';
import { calculateBillLine, calculateBillTotals, formatDateDDMMYYYY, formatINR, rupeesToPaise, todayIST } from '@/lib/format';
import { generateId } from '@/lib/utils';
import { Badge, Button, Card, CardContent, Input, Label, Modal, Select } from '@/components/ui';
import { DeleteConfirmModal } from '@/components/billing/DeleteConfirmModal';
import { SearchableItemSelect } from '@/components/billing/SearchableItemSelect';
import { SearchablePartySelect } from '@/components/billing/SearchablePartySelect';

export const PurchasesPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state, isOwner, createPurchase, addParty, softDelete, notify } = useAppStore();
  const [open, setOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);

  const items = state.items.filter((i) => !i.deleted_at);
  const locs = state.locations.filter((l) => !l.deleted_at);
  const suppliers = state.parties.filter((p) => !p.deleted_at && (p.party_type === 'supplier' || p.party_type === 'both'));

  const [date, setDate] = useState(todayIST());
  const [supplierBillNo, setSupplierBillNo] = useState('');
  const [partyId, setPartyId] = useState(suppliers[0]?.id || state.parties[0]?.id || '');
  const [itemId, setItemId] = useState(items[0]?.id || '');
  const [locId, setLocId] = useState(locs[1]?.id || locs[0]?.id || '');
  const [qty, setQty] = useState('1');
  const [rate, setRate] = useState(items[0] ? String(items[0].purchase_price_paise / 100) : '0');
  const [mode, setMode] = useState<PaymentMode>('credit');
  const [cashAmt, setCashAmt] = useState('');
  const [onlineAmt, setOnlineAmt] = useState('');
  const [notes, setNotes] = useState('');
  const [newSupplierName, setNewSupplierName] = useState('');
  const [firmFilter, setFirmFilter] = useState<'all' | 'primary' | 'secondary'>('all');

  const primaryName = state.shopProfile.shop_name_primary;
  const secondaryName = state.shopProfile.shop_name_secondary;
  const purchases = state.purchases
    .filter((p) => !p.deleted_at)
    .filter((p) => {
      const firm = p.shop_name_used || primaryName;
      if (firmFilter === 'primary') return firm === primaryName;
      if (firmFilter === 'secondary') return firm === secondaryName;
      return true;
    });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const item = items.find((i) => i.id === itemId);
    if (!item) return;
    let party = state.parties.find((p) => p.id === partyId);
    if (!party && newSupplierName.trim()) {
      party = addParty({ name: newSupplierName.trim(), party_type: 'supplier', mobile_1: '9999999999' });
    }
    if (!party) { notify('Select a supplier', 'error'); return; }

    const line = calculateBillLine({
      id: generateId('pl'),
      item_id: item.id,
      item_name: item.name,
      hsn_code: item.hsn_code,
      unit: item.unit,
      location_id: locId,
      quantity: Number(qty) || 1,
      rate_paise: rupeesToPaise(rate),
      discount_paise: 0,
      gst_percent: item.gst_percent
    });
    const tot = calculateBillTotals([line], 0).total_paise;
    createPurchase({
      date,
      supplier_bill_no: supplierBillNo,
      party_id: party.id,
      party_name: party.name,
      items: [line],
      extra_discount_paise: 0,
      payment_mode: mode,
      cash_amount_paise: mode === 'cash' ? tot : mode === 'split' ? rupeesToPaise(cashAmt) : 0,
      online_amount_paise: mode === 'online' ? tot : mode === 'split' ? rupeesToPaise(onlineAmt) : 0,
      notes
    });
    setOpen(false);
    setQty('1'); setSupplierBillNo(''); setNotes('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.purchases')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Supplier bills automatically add stock &amp; update payable ledger</p>
        </div>
        <Button onClick={() => navigate('/sales/new?type=purchase')}>
          <Plus className="h-4 w-4" />
          Add Purchase
        </Button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto">
        <Button size="sm" variant={firmFilter === 'all' ? 'default' : 'outline'} onClick={() => setFirmFilter('all')}>All Firms</Button>
        <Button size="sm" variant={firmFilter === 'primary' ? 'default' : 'outline'} onClick={() => setFirmFilter('primary')}>{primaryName}</Button>
        <Button size="sm" variant={firmFilter === 'secondary' ? 'amber' : 'outline'} onClick={() => setFirmFilter('secondary')}>{secondaryName}</Button>
      </div>

      <div className="space-y-2.5">
        {purchases.map((p) => (
          <Card key={p.id}>
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-blue-950">{p.bill_no}</span>
                  <Badge variant={(p.shop_name_used || primaryName) === secondaryName ? 'warning' : 'default'}>
                    {p.shop_name_used || primaryName}
                  </Badge>
                  {p.supplier_bill_no && <Badge variant="neutral">Sup #{p.supplier_bill_no}</Badge>}
                  <Badge variant={p.balance_paise === 0 ? 'success' : 'warning'}>
                    {p.balance_paise === 0 ? 'PAID' : `PAYABLE ${formatINR(p.balance_paise)}`}
                  </Badge>
                </div>
                <p className="text-sm font-bold text-slate-900 mt-1">{p.party_name}</p>
                <p className="text-xs text-slate-500">{formatDateDDMMYYYY(p.date)} • {p.items.map((i) => `${i.item_name} x${i.quantity}`).join(', ')}</p>
              </div>
              <div className="flex items-center gap-2">
                <p className="text-base font-extrabold tabular-nums mr-1">{formatINR(p.total_paise)}</p>
                <Button size="sm" variant="outline" onClick={() => navigate(`/sales/new?type=purchase&editId=${p.id}`)}>
                  <Pencil className="h-4 w-4" />
                  Edit
                </Button>
                {isOwner && (
                  <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setDeleteTarget({ id: p.id, label: p.bill_no })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Record Purchase Bill">
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><Label>{t('app.date')}</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
            <div><Label>Supplier Bill No</Label><Input value={supplierBillNo} onChange={(e) => setSupplierBillNo(e.target.value)} placeholder="GP/901" /></div>
          </div>
          <div>
            <Label>{t('billing.supplier')}</Label>
            <SearchablePartySelect
              parties={suppliers}
              value={partyId}
              placeholder="Search supplier by name, mobile or GST..."
              onSelect={(id) => setPartyId(id)}
            />
            {suppliers.length === 0 && <Input className="mt-2" placeholder="Or enter supplier name" value={newSupplierName} onChange={(e) => setNewSupplierName(e.target.value)} />}
          </div>
          <div>
            <Label>{t('billing.item')}</Label>
            <div className="rounded-lg border border-slate-300 bg-white min-h-[44px] flex items-center">
              <SearchableItemSelect
                items={items}
                value={itemId}
                useBuyRate
                placeholder="Search item by name, SKU or HSN..."
                onSelect={(id) => {
                  setItemId(id);
                  const it = items.find((i) => i.id === id);
                  if (it) setRate(String(it.purchase_price_paise / 100));
                }}
                onClear={() => setItemId('')}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><Label>Location</Label><Select value={locId} onChange={(e) => setLocId(e.target.value)}>{locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></div>
            <div><Label>Qty</Label><Input type="number" min="0.01" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} required /></div>
            <div><Label>Rate (₹)</Label><Input type="number" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} required /></div>
          </div>
          <div>
            <Label>{t('billing.paymentMode')}</Label>
            <Select value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
              <option value="credit">Credit (Payable)</option>
              <option value="cash">Cash</option>
              <option value="online">Online / Bank</option>
              <option value="split">Split (Cash + Online)</option>
            </Select>
          </div>
          {mode === 'split' && (
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Cash (₹)</Label><Input type="number" value={cashAmt} onChange={(e) => setCashAmt(e.target.value)} /></div>
              <div><Label>Online (₹)</Label><Input type="number" value={onlineAmt} onChange={(e) => setOnlineAmt(e.target.value)} /></div>
            </div>
          )}
          <div><Label>{t('app.notes')}</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit"><ShoppingCart className="h-4 w-4" /> Save Purchase</Button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget?.label || ''}
        onConfirm={() => { if (deleteTarget) softDelete('purchases', deleteTarget.id, deleteTarget.label); }}
      />
    </div>
  );
};
