import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarClock, CheckCircle2, CreditCard, MapPin, Pencil, Plus, XCircle } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { Booking } from '@/types';
import { calculateBillLine, formatDateDDMMYYYY, formatINR, rupeesToPaise, todayIST } from '@/lib/format';
import { generateId } from '@/lib/utils';
import { Badge, Button, Card, CardContent, Input, Label, Modal, Select, Textarea } from '@/components/ui';
import { PaymentLinkModal } from '@/components/billing/PaymentLinkModal';
import { SearchableItemSelect } from '@/components/billing/SearchableItemSelect';
import { SearchablePartySelect } from '@/components/billing/SearchablePartySelect';

export const BookingsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state, createBooking, convertBookingToSale, cancelBooking, addParty } = useAppStore();
  const [open, setOpen] = useState(false);
  const [payBooking, setPayBooking] = useState<Booking | null>(null);

  const items = state.items.filter((i) => !i.deleted_at);
  const locs = state.locations.filter((l) => !l.deleted_at);
  const customers = state.parties.filter((p) => !p.deleted_at && p.party_type !== 'supplier');

  const [partyId, setPartyId] = useState(customers[0]?.id || '');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [mobile, setMobile] = useState(customers[0]?.mobile_1 || '');
  const [address, setAddress] = useState(customers[0]?.address || '');
  const [itemId, setItemId] = useState(items[0]?.id || '');
  const [qty, setQty] = useState('1');
  const [advance, setAdvance] = useState('5000');
  const [mode, setMode] = useState<'cash' | 'online' | 'split'>('online');
  const [bookingDate, setBookingDate] = useState(todayIST());
  const [deliveryDate, setDeliveryDate] = useState(todayIST());
  const [notes, setNotes] = useState('');
  const [firmFilter, setFirmFilter] = useState<'all' | 'primary' | 'secondary'>('all');

  const primaryName = state.shopProfile.shop_name_primary;
  const secondaryName = state.shopProfile.shop_name_secondary;
  const filteredBookings = state.bookings
    .filter((b) => !b.deleted_at)
    .filter((b) => {
      const firm = b.shop_name_used || primaryName;
      if (firmFilter === 'primary') return firm === primaryName;
      if (firmFilter === 'secondary') return firm === secondaryName;
      return true;
    });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const it = items.find((i) => i.id === itemId);
    if (!it) return;
    let party = state.parties.find((p) => p.id === partyId);
    if (!party && newCustomerName.trim()) {
      party = addParty({ name: newCustomerName.trim(), party_type: 'customer', mobile_1: mobile, address });
    }
    if (!party) return;

    const line = calculateBillLine({
      id: generateId('bl'),
      item_id: it.id,
      item_name: it.name,
      hsn_code: it.hsn_code,
      unit: it.unit,
      location_id: locs[0]?.id || '',
      quantity: Number(qty) || 1,
      rate_paise: it.selling_price_paise,
      discount_paise: 0,
      gst_percent: it.gst_percent
    });
    const advPaise = rupeesToPaise(advance);
    createBooking({
      party_id: party.id,
      party_name: party.name,
      party_mobile: mobile || party.mobile_1,
      address,
      items: [line],
      advance_paise: advPaise,
      payment_mode: mode,
      cash_advance_paise: mode === 'cash' ? advPaise : 0,
      online_advance_paise: mode === 'online' ? advPaise : 0,
      booking_date: bookingDate,
      expected_delivery_date: deliveryDate,
      notes
    });
    setOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('billing.bookingTitle')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Stores delivery address, booking &amp; delivery dates, and converts to a sale on delivery</p>
        </div>
        <Button onClick={() => navigate('/sales/new?type=booking')}>
          <Plus className="h-4 w-4" />
          {t('billing.newBooking')}
        </Button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto">
        <Button size="sm" variant={firmFilter === 'all' ? 'default' : 'outline'} onClick={() => setFirmFilter('all')}>All Firms</Button>
        <Button size="sm" variant={firmFilter === 'primary' ? 'default' : 'outline'} onClick={() => setFirmFilter('primary')}>{primaryName}</Button>
        <Button size="sm" variant={firmFilter === 'secondary' ? 'amber' : 'outline'} onClick={() => setFirmFilter('secondary')}>{secondaryName}</Button>
      </div>

      <div className="space-y-3">
        {filteredBookings.map((b) => (
          <Card key={b.id}>
            <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-blue-950">{b.booking_no}</span>
                  <Badge variant={(b.shop_name_used || primaryName) === secondaryName ? 'warning' : 'default'}>
                    {b.shop_name_used || primaryName}
                  </Badge>
                  <Badge variant={b.status === 'delivered' ? 'success' : b.status === 'cancelled' ? 'danger' : 'warning'}>
                    {t(`billing.${b.status}`)}
                  </Badge>
                </div>
                <p className="text-sm font-bold text-slate-900">{b.party_name} • {b.party_mobile}</p>
                <p className="text-xs text-slate-600 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-800" />
                  <span>{b.address}</span>
                </p>
                <p className="text-xs text-slate-500">
                  Booked: <strong>{formatDateDDMMYYYY(b.booking_date)}</strong> • Delivery: <strong>{formatDateDDMMYYYY(b.expected_delivery_date)}</strong>
                </p>
                <p className="text-xs text-slate-600">
                  {b.items.map((i) => `${i.item_name} x${i.quantity}`).join(', ')}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
                <div className="text-left sm:text-right text-xs space-y-0.5 mr-2">
                  <p>Total: <strong className="tabular-nums">{formatINR(b.total_paise)}</strong></p>
                  <p className="text-emerald-700">Advance: <strong className="tabular-nums">{formatINR(b.advance_paise)}</strong></p>
                  <p className="text-red-700">Balance: <strong className="tabular-nums">{formatINR(b.balance_paise)}</strong></p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => navigate(`/sales/new?type=booking&editId=${b.id}`)}>
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                  {b.status === 'booked' && (
                    <>
                      {b.balance_paise > 0 && (
                        <Button size="sm" variant="amber" onClick={() => setPayBooking(b)}>
                          <CreditCard className="h-4 w-4" />
                          Request Pay
                        </Button>
                      )}
                      <Button size="sm" variant="emerald" onClick={() => convertBookingToSale(b.id)}>
                        <CheckCircle2 className="h-4 w-4" />
                        {t('billing.markDelivered')}
                      </Button>
                      <Button size="sm" variant="ghost" className="text-red-600" onClick={() => cancelBooking(b.id)}>
                        <XCircle className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('billing.newBooking')} maxWidth="max-w-xl">
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <Label>{t('billing.customer')}</Label>
            <SearchablePartySelect
              parties={customers}
              value={partyId}
              placeholder="Search customer by name, mobile or GST..."
              onSelect={(id) => {
                setPartyId(id);
                const p = state.parties.find((x) => x.id === id);
                if (p) { setMobile(p.mobile_1); setAddress(p.address || ''); }
              }}
            />
            {customers.length === 0 && <Input className="mt-2" placeholder="Customer name" value={newCustomerName} onChange={(e) => setNewCustomerName(e.target.value)} />}
          </div>
          <div><Label>Mobile</Label><Input value={mobile} onChange={(e) => setMobile(e.target.value)} required /></div>
          <div><Label>{t('billing.deliveryAddress')} *</Label><Textarea value={address} onChange={(e) => setAddress(e.target.value)} required placeholder="Full site/house delivery address" /></div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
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
            <div><Label>{t('billing.qty')}</Label><Input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} required /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t('billing.bookingDate')}</Label><Input type="date" value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} required /></div>
            <div><Label>{t('billing.expectedDelivery')}</Label><Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} required /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t('billing.advanceReceived')} (₹)</Label><Input type="number" value={advance} onChange={(e) => setAdvance(e.target.value)} /></div>
            <div>
              <Label>{t('billing.paymentMode')}</Label>
              <Select value={mode} onChange={(e) => setMode(e.target.value as any)}>
                <option value="online">Online (UPI/Bank)</option>
                <option value="cash">Cash</option>
              </Select>
            </div>
          </div>
          <div><Label>{t('app.notes')}</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit"><CalendarClock className="h-4 w-4" /> Save Booking</Button>
          </div>
        </form>
      </Modal>

      <PaymentLinkModal
        open={Boolean(payBooking)}
        onClose={() => setPayBooking(null)}
        target={payBooking ? {
          target_type: 'booking',
          target_id: payBooking.id,
          target_ref: payBooking.booking_no,
          party_name: payBooking.party_name,
          party_mobile: payBooking.party_mobile,
          due_paise: payBooking.balance_paise
        } : null}
      />
    </div>
  );
};
