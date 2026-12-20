import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Receipt, Trash2, UserPlus } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { PaymentMode, Sale } from '@/types';
import { calculateBillLine, calculateBillTotals, formatINR, rupeesToPaise, todayIST } from '@/lib/format';
import { generateId } from '@/lib/utils';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select, Textarea } from '@/components/ui';
import { InvoiceDocument } from '@/components/billing/InvoiceDocument';

interface DraftLine {
  id: string;
  item_id: string;
  location_id: string;
  quantity: string;
  rate: string;
  discount: string;
  gst_percent: string;
}

export const NewSalePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state, createSale, addParty, notify } = useAppStore();

  const items = state.items.filter((i) => !i.deleted_at);
  const locs = state.locations.filter((l) => !l.deleted_at);
  const customers = state.parties.filter((p) => !p.deleted_at && (p.party_type === 'customer' || p.party_type === 'both'));
  const upiAccounts = state.accounts.filter((a) => !a.deleted_at && a.account_type !== 'cash');

  const [date, setDate] = useState(todayIST());
  const [partyId, setPartyId] = useState(customers[0]?.id || '');
  const [extraDiscount, setExtraDiscount] = useState('0');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('split');
  const [cashAmount, setCashAmount] = useState('');
  const [onlineAmount, setOnlineAmount] = useState('');
  const [accountId, setAccountId] = useState(upiAccounts.find((a) => a.is_default)?.id || upiAccounts[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [createdSale, setCreatedSale] = useState<Sale | null>(null);

  const [quickPartyOpen, setQuickPartyOpen] = useState(false);
  const [qpName, setQpName] = useState('');
  const [qpMobile, setQpMobile] = useState('');
  const [qpAddress, setQpAddress] = useState('');

  const defaultItem = items[0];
  const [lines, setLines] = useState<DraftLine[]>([
    {
      id: generateId('line'),
      item_id: defaultItem?.id || '',
      location_id: locs[0]?.id || '',
      quantity: '1',
      rate: defaultItem ? String(defaultItem.selling_price_paise / 100) : '0',
      discount: '0',
      gst_percent: String(defaultItem?.gst_percent ?? 18)
    }
  ]);

  const computedLines = useMemo(() => {
    return lines
      .map((l) => {
        const item = items.find((i) => i.id === l.item_id);
        if (!item) return null;
        return calculateBillLine({
          id: l.id,
          item_id: item.id,
          item_name: item.name,
          hsn_code: item.hsn_code,
          unit: item.unit,
          location_id: l.location_id || locs[0]?.id || '',
          quantity: Math.max(0, Number(l.quantity) || 0),
          rate_paise: rupeesToPaise(l.rate),
          discount_paise: rupeesToPaise(l.discount),
          gst_percent: Number(l.gst_percent) || 0
        });
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [lines, items, locs]);

  const totals = useMemo(() => calculateBillTotals(computedLines, rupeesToPaise(extraDiscount)), [computedLines, extraDiscount]);

  const cashPaise =
    paymentMode === 'cash' ? totals.total_paise : paymentMode === 'split' ? rupeesToPaise(cashAmount) : 0;
  const onlinePaise =
    paymentMode === 'online' ? totals.total_paise : paymentMode === 'split' ? rupeesToPaise(onlineAmount) : 0;
  const paidPaise = Math.min(totals.total_paise, cashPaise + onlinePaise);
  const balancePaise = Math.max(0, totals.total_paise - paidPaise);

  const updateLine = (id: string, patch: Partial<DraftLine>) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        if (patch.item_id) {
          const it = items.find((i) => i.id === patch.item_id);
          return {
            ...l,
            ...patch,
            rate: it ? String(it.selling_price_paise / 100) : l.rate,
            gst_percent: it ? String(it.gst_percent) : l.gst_percent
          };
        }
        return { ...l, ...patch };
      })
    );
  };

  const addLine = () => {
    const it = items[0];
    setLines((prev) => [
      ...prev,
      {
        id: generateId('line'),
        item_id: it?.id || '',
        location_id: locs[0]?.id || '',
        quantity: '1',
        rate: it ? String(it.selling_price_paise / 100) : '0',
        discount: '0',
        gst_percent: String(it?.gst_percent ?? 18)
      }
    ]);
  };

  const handleQuickAddParty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qpName.trim() || !qpMobile.trim()) return;
    const p = addParty({
      name: qpName.trim(),
      party_type: 'customer',
      mobile_1: qpMobile.trim(),
      address: qpAddress.trim()
    });
    setPartyId(p.id);
    setQpName(''); setQpMobile(''); setQpAddress('');
    setQuickPartyOpen(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (computedLines.length === 0 || totals.total_paise <= 0) {
      notify('Add at least one valid item line.', 'error');
      return;
    }
    const party = state.parties.find((p) => p.id === partyId);
    if (!party) {
      notify('Select or add a customer.', 'error');
      return;
    }
    if (paymentMode === 'split' && cashPaise + onlinePaise > totals.total_paise) {
      notify('Cash + Online cannot exceed the bill total.', 'error');
      return;
    }
    const sale = createSale({
      date,
      party_id: party.id,
      party_name: party.name,
      party_mobile: party.mobile_1,
      party_address: party.address,
      items: computedLines,
      extra_discount_paise: rupeesToPaise(extraDiscount),
      payment_mode: paymentMode,
      cash_amount_paise: cashPaise,
      online_amount_paise: onlinePaise,
      account_id: accountId,
      notes
    });
    setCreatedSale(sale);
  };

  if (createdSale) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 no-print">
          <h1 className="text-xl font-extrabold text-emerald-700">Bill {createdSale.bill_no} Saved!</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setCreatedSale(null)}>Create Another Bill</Button>
            <Button onClick={() => navigate('/sales')}>All Sales</Button>
          </div>
        </div>
        <InvoiceDocument sale={createdSale} shop={state.shopProfile} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.new_sale')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Multi-item GST bill with split payment (Cash + UPI + Udhaar)</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <Card>
          <CardHeader><CardTitle>{t('billing.customer')} &amp; Date</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Label>{t('billing.customer')} *</Label>
              <div className="flex gap-2">
                <Select value={partyId} onChange={(e) => setPartyId(e.target.value)} className="flex-1">
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.mobile_1})</option>)}
                </Select>
                <Button type="button" variant="outline" onClick={() => setQuickPartyOpen(true)}>
                  <UserPlus className="h-4 w-4" />
                  <span className="hidden sm:inline">{t('billing.quickAddParty')}</span>
                </Button>
              </div>
            </div>
            <div>
              <Label>{t('app.date')}</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
          </CardContent>
        </Card>

        {/* Line Items */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Bill Items</CardTitle>
            <Button type="button" size="sm" variant="amber" onClick={addLine}>
              <Plus className="h-4 w-4" />
              {t('billing.addLine')}
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {lines.map((line, idx) => {
              const calc = computedLines[idx];
              return (
                <div key={line.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-5">
                      <Label>{t('billing.item')}</Label>
                      <Select value={line.item_id} onChange={(e) => updateLine(line.id, { item_id: e.target.value })}>
                        {items.map((it) => {
                          const stk = Object.values(it.stock_by_location).reduce((a, b) => a + b, 0);
                          return <option key={it.id} value={it.id}>{it.name} (Stock: {stk})</option>;
                        })}
                      </Select>
                    </div>
                    <div className="sm:col-span-3">
                      <Label>Location</Label>
                      <Select value={line.location_id} onChange={(e) => updateLine(line.id, { location_id: e.target.value })}>
                        {locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </Select>
                    </div>
                    <div className="sm:col-span-2">
                      <Label>{t('billing.qty')}</Label>
                      <Input type="number" min="0.01" step="0.01" value={line.quantity} onChange={(e) => updateLine(line.id, { quantity: e.target.value })} />
                    </div>
                    <div className="sm:col-span-2">
                      <Label>{t('billing.rate')} (₹)</Label>
                      <Input type="number" step="0.01" value={line.rate} onChange={(e) => updateLine(line.id, { rate: e.target.value })} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <div className="w-28">
                        <Label className="text-[11px]">{t('billing.discount')} (₹)</Label>
                        <Input className="min-h-[38px]" type="number" step="0.01" value={line.discount} onChange={(e) => updateLine(line.id, { discount: e.target.value })} />
                      </div>
                      <div className="w-20">
                        <Label className="text-[11px]">GST %</Label>
                        <Input className="min-h-[38px]" type="number" value={line.gst_percent} onChange={(e) => updateLine(line.id, { gst_percent: e.target.value })} />
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-[10px] text-slate-500">Line Total</p>
                        <p className="text-sm font-extrabold text-blue-950 tabular-nums">{formatINR(calc?.line_total_paise || 0)}</p>
                      </div>
                      {lines.length > 1 && (
                        <Button type="button" variant="ghost" size="icon" className="text-red-600" onClick={() => setLines((prev) => prev.filter((x) => x.id !== line.id))}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Payment & Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-7">
            <CardHeader><CardTitle>{t('billing.paymentMode')}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['cash', 'online', 'split', 'credit'] as PaymentMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMode(m)}
                    className={`min-h-[48px] rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                      paymentMode === m
                        ? 'border-blue-900 bg-blue-900 text-white shadow'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t(`billing.${m}`)}
                  </button>
                ))}
              </div>

              {paymentMode === 'split' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <div>
                    <Label>{t('billing.cashAmount')} (₹)</Label>
                    <Input type="number" step="0.01" value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} placeholder="e.g. 2000" />
                  </div>
                  <div>
                    <Label>{t('billing.onlineAmount')} (₹)</Label>
                    <Input type="number" step="0.01" value={onlineAmount} onChange={(e) => setOnlineAmount(e.target.value)} placeholder="e.g. 3000" />
                  </div>
                  <p className="sm:col-span-2 text-xs text-slate-700">
                    Remaining <strong className="text-red-700">{formatINR(balancePaise)}</strong> will automatically post to the customer&apos;s Udhaar ledger.
                  </p>
                </div>
              )}

              {(paymentMode === 'online' || paymentMode === 'split') && (
                <div>
                  <Label>Deposit UPI / Bank Account</Label>
                  <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    {upiAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} {a.upi_id ? `(${a.upi_id})` : ''}</option>)}
                  </Select>
                </div>
              )}

              <div>
                <Label>{t('app.notes')}</Label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery note, vehicle number, etc." />
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader><CardTitle>Bill Summary</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">{t('billing.subtotal')}</span>
                <span className="font-semibold tabular-nums">{formatINR(totals.subtotal_paise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t('billing.gst')}</span>
                <span className="font-semibold tabular-nums">{formatINR(totals.gst_total_paise)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">{t('billing.extraDiscount')} (₹)</span>
                <Input className="w-28 min-h-[38px] text-right" type="number" step="0.01" value={extraDiscount} onChange={(e) => setExtraDiscount(e.target.value)} />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t('billing.roundOff')}</span>
                <span className="tabular-nums">{formatINR(totals.round_off_paise, true)}</span>
              </div>
              <div className="flex justify-between border-t-2 border-blue-900 pt-2 text-lg font-extrabold text-blue-950">
                <span>{t('billing.grandTotal')}</span>
                <span className="tabular-nums">{formatINR(totals.total_paise)}</span>
              </div>
              <div className="rounded-lg bg-slate-100 p-2.5 text-xs space-y-1">
                <div className="flex justify-between"><span>Paid Now:</span><strong className="text-emerald-700 tabular-nums">{formatINR(paidPaise)}</strong></div>
                <div className="flex justify-between"><span>Balance (Udhaar):</span><strong className="text-red-700 tabular-nums">{formatINR(balancePaise)}</strong></div>
              </div>
              <Button type="submit" size="lg" className="w-full mt-2">
                <Receipt className="h-5 w-5" />
                {t('billing.saveBill')}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>

      {/* Quick Add Customer */}
      <Modal open={quickPartyOpen} onClose={() => setQuickPartyOpen(false)} title={t('billing.quickAddParty')}>
        <form onSubmit={handleQuickAddParty} className="space-y-3">
          <div><Label>Name *</Label><Input value={qpName} onChange={(e) => setQpName(e.target.value)} required /></div>
          <div><Label>Mobile *</Label><Input value={qpMobile} onChange={(e) => setQpMobile(e.target.value)} required /></div>
          <div><Label>Address</Label><Input value={qpAddress} onChange={(e) => setQpAddress(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setQuickPartyOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
