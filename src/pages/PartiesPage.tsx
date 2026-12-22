import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownLeft, ArrowUpRight, FileSpreadsheet, Pencil, Phone, Plus, Search, Trash2, Users } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { Party } from '@/types';
import { formatDateDDMMYYYY, formatINR, todayIST } from '@/lib/format';
import { exportToExcel, formatMoneyCol } from '@/lib/export';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select, StatCard, Textarea } from '@/components/ui';
import { DeleteConfirmModal } from '@/components/billing/DeleteConfirmModal';

export const PartiesPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner, addParty, updateParty, softDelete } = useAppStore();

  const [tab, setTab] = useState<'all' | 'customer' | 'supplier' | 'daily'>('all');
  const [search, setSearch] = useState('');
  const [dailyDate, setDailyDate] = useState(todayIST());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Party | null>(null);
  const [delTarget, setDelTarget] = useState<Party | null>(null);

  // Party form
  const [name, setName] = useState('');
  const [partyType, setPartyType] = useState<'customer' | 'supplier' | 'both'>('customer');
  const [company, setCompany] = useState('');
  const [mobile1, setMobile1] = useState('');
  const [mobile2, setMobile2] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [address, setAddress] = useState('');
  const [witnessName, setWitnessName] = useState('');
  const [witnessMobile, setWitnessMobile] = useState('');
  const [notes, setNotes] = useState('');

  const activeParties = useMemo(() => state.parties.filter((p) => !p.deleted_at), [state.parties]);

  const partyStats = useMemo(() => {
    const map: Record<string, { come: number; gave: number; bills: number; due: number }> = {};
    activeParties.forEach((p) => {
      const salesPaid = state.sales.filter((s) => !s.deleted_at && s.party_id === p.id).reduce((sum, s) => sum + s.paid_paise, 0);
      const purchPaid = state.purchases.filter((x) => !x.deleted_at && x.party_id === p.id).reduce((sum, x) => sum + x.paid_paise, 0);
      const ledCome = state.ledgerEntries
        .filter((l) => !l.deleted_at && l.party_id === p.id && l.entry_type === 'credit')
        .reduce((sum, l) => sum + l.paid_paise, 0);
      const ledGave = state.ledgerEntries
        .filter((l) => !l.deleted_at && l.party_id === p.id && l.entry_type === 'debit')
        .reduce((sum, l) => sum + l.paid_paise, 0);
      const due = state.ledgerEntries
        .filter((l) => !l.deleted_at && l.party_id === p.id)
        .reduce((sum, l) => sum + (l.entry_type === 'credit' ? l.balance_paise : -l.balance_paise), 0);
      const bills =
        state.sales.filter((s) => !s.deleted_at && s.party_id === p.id).length +
        state.purchases.filter((x) => !x.deleted_at && x.party_id === p.id).length;
      map[p.id] = { come: salesPaid + ledCome, gave: purchPaid + ledGave, bills, due };
    });
    return map;
  }, [activeParties, state.sales, state.purchases, state.ledgerEntries]);

  const filteredParties = useMemo(() => {
    return activeParties
      .filter((p) => {
        if (tab === 'customer') return p.party_type === 'customer' || p.party_type === 'both';
        if (tab === 'supplier') return p.party_type === 'supplier' || p.party_type === 'both';
        return true;
      })
      .filter(
        (p) =>
          !search.trim() ||
          p.name.toLowerCase().includes(search.toLowerCase()) ||
          p.mobile_1.includes(search) ||
          (p.gst_number || '').toLowerCase().includes(search.toLowerCase()) ||
          (p.company_name || '').toLowerCase().includes(search.toLowerCase())
      );
  }, [activeParties, tab, search]);

  // Daily Come (Received) & Gave (Paid) list for selected date
  const dailyFlow = useMemo(() => {
    const entries: Array<{ id: string; party: string; kind: string; direction: 'come' | 'gave'; amount_paise: number; note: string }> = [];
    state.sales.filter((s) => !s.deleted_at && s.date === dailyDate && s.paid_paise > 0).forEach((s) => {
      entries.push({ id: `s-${s.id}`, party: s.party_name, kind: 'Sale Bill', direction: 'come', amount_paise: s.paid_paise, note: `${s.bill_no} (${s.payment_mode})` });
    });
    state.bookings.filter((b) => !b.deleted_at && b.booking_date === dailyDate && b.advance_paise > 0).forEach((b) => {
      entries.push({ id: `b-${b.id}`, party: b.party_name, kind: 'Booking Advance', direction: 'come', amount_paise: b.advance_paise, note: `${b.booking_no} (${b.payment_mode})` });
    });
    state.purchases.filter((p) => !p.deleted_at && p.date === dailyDate && p.paid_paise > 0).forEach((p) => {
      entries.push({ id: `p-${p.id}`, party: p.party_name, kind: 'Purchase Bill', direction: 'gave', amount_paise: p.paid_paise, note: `${p.bill_no} (${p.payment_mode})` });
    });
    state.ledgerEntries.filter((l) => !l.deleted_at).forEach((l) => {
      l.payments.filter((pm) => pm.date === dailyDate).forEach((pm) => {
        entries.push({
          id: `lp-${pm.id}`,
          party: l.party_name,
          kind: 'Ledger Payment',
          direction: l.entry_type === 'credit' ? 'come' : 'gave',
          amount_paise: pm.amount_paise,
          note: `${pm.mode.toUpperCase()} ${pm.note || ''}`
        });
      });
    });
    const totalCome = entries.filter((e) => e.direction === 'come').reduce((s, e) => s + e.amount_paise, 0);
    const totalGave = entries.filter((e) => e.direction === 'gave').reduce((s, e) => s + e.amount_paise, 0);
    return { entries, totalCome, totalGave };
  }, [state.sales, state.bookings, state.purchases, state.ledgerEntries, dailyDate]);

  const openAdd = () => {
    setEditing(null);
    setName(''); setPartyType('customer'); setCompany(''); setMobile1(''); setMobile2('');
    setGstNumber(''); setAddress(''); setWitnessName(''); setWitnessMobile(''); setNotes('');
    setModalOpen(true);
  };

  const openEdit = (p: Party) => {
    setEditing(p);
    setName(p.name); setPartyType(p.party_type); setCompany(p.company_name || '');
    setMobile1(p.mobile_1); setMobile2(p.mobile_2 || ''); setGstNumber(p.gst_number || '');
    setAddress(p.address || ''); setWitnessName(p.witness_name || ''); setWitnessMobile(p.witness_mobile || '');
    setNotes(p.notes || '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !mobile1.trim()) return;
    const payload = {
      name: name.trim(),
      party_type: partyType,
      company_name: company.trim() || undefined,
      mobile_1: mobile1.trim(),
      mobile_2: mobile2.trim() || undefined,
      gst_number: gstNumber.trim().toUpperCase() || undefined,
      address: address.trim() || undefined,
      witness_name: witnessName.trim() || undefined,
      witness_mobile: witnessMobile.trim() || undefined,
      notes: notes.trim() || undefined
    };
    if (editing) updateParty(editing.id, payload);
    else addParty(payload);
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToExcel('krishna_customers_suppliers_gst.xlsx', [
      {
        name: 'Parties & GST',
        rows: activeParties.map((p) => {
          const st = partyStats[p.id] || { come: 0, gave: 0, bills: 0, due: 0 };
          return {
            Name: p.name,
            Type: p.party_type,
            Company: p.company_name || '',
            GST_Number: p.gst_number || '',
            Mobile_1: p.mobile_1,
            Mobile_2: p.mobile_2 || '',
            Address: p.address || '',
            Total_Come_Received: formatMoneyCol(st.come),
            Total_Gave_Paid: formatMoneyCol(st.gave),
            Net_Due: formatMoneyCol(st.due)
          };
        })
      }
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Customers, Suppliers &amp; GST Details</h1>
          <p className="text-xs sm:text-sm text-slate-500">All GST numbers, contact details, and daily Come (received) / Gave (paid) list in one place</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={handleExport}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" /> Export Excel
          </Button>
          <Button size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add Customer / Supplier
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={tab === 'all' ? 'default' : 'outline'} onClick={() => setTab('all')}>All ({activeParties.length})</Button>
        <Button size="sm" variant={tab === 'customer' ? 'default' : 'outline'} onClick={() => setTab('customer')}>Customers &amp; GST</Button>
        <Button size="sm" variant={tab === 'supplier' ? 'default' : 'outline'} onClick={() => setTab('supplier')}>Suppliers &amp; GST</Button>
        <Button size="sm" variant={tab === 'daily' ? 'amber' : 'outline'} onClick={() => setTab('daily')}>Daily Come &amp; Gave</Button>
      </div>

      {tab === 'daily' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Label className="mb-0">Select Date:</Label>
            <Input type="date" className="w-44" value={dailyDate} onChange={(e) => setDailyDate(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <StatCard label={`Daily Come (Received) – ${formatDateDDMMYYYY(dailyDate)}`} value={formatINR(dailyFlow.totalCome)} icon={<ArrowDownLeft className="h-5 w-5" />} tone="emerald" />
            <StatCard label={`Daily Gave (Paid) – ${formatDateDDMMYYYY(dailyDate)}`} value={formatINR(dailyFlow.totalGave)} icon={<ArrowUpRight className="h-5 w-5" />} tone="red" />
          </div>
          <Card>
            <CardHeader><CardTitle>Transactions on {formatDateDDMMYYYY(dailyDate)} ({dailyFlow.entries.length})</CardTitle></CardHeader>
            <CardContent className="divide-y divide-slate-100">
              {dailyFlow.entries.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No money received or paid on this date.</p>
              ) : (
                dailyFlow.entries.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{item.party}</p>
                      <p className="text-xs text-slate-500">{item.kind} • {item.note}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant={item.direction === 'come' ? 'success' : 'danger'}>
                        {item.direction === 'come' ? 'COME (+)' : 'GAVE (-)'}
                      </Badge>
                      <p className={`text-sm font-extrabold tabular-nums mt-0.5 ${item.direction === 'come' ? 'text-emerald-700' : 'text-red-700'}`}>
                        {formatINR(item.amount_paise)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input className="pl-9" placeholder="Search name, company, mobile, or GST number..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredParties.map((p) => {
              const st = partyStats[p.id] || { come: 0, gave: 0, bills: 0, due: 0 };
              return (
                <Card key={p.id}>
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-slate-900 text-base">{p.name}</span>
                          <Badge variant={p.party_type === 'supplier' ? 'warning' : 'default'}>{p.party_type.toUpperCase()}</Badge>
                        </div>
                        {p.company_name && <p className="text-xs font-semibold text-slate-600">{p.company_name}</p>}
                      </div>
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" onClick={() => openEdit(p)}><Pencil className="h-3.5 w-3.5" /></Button>
                        {isOwner && (
                          <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setDelTarget(p)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 space-y-1">
                      <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {p.mobile_1}{p.mobile_2 ? ` / ${p.mobile_2}` : ''}</p>
                      <p><strong>GST:</strong> <span className={p.gst_number ? 'font-mono font-bold text-blue-900' : 'text-slate-400'}>{p.gst_number || 'Not added'}</span></p>
                      {p.address && <p><strong>Address:</strong> {p.address}</p>}
                      {p.witness_name && <p><strong>Witness:</strong> {p.witness_name} ({p.witness_mobile || '-'})</p>}
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-center text-[11px]">
                      <div>
                        <p className="text-slate-500">Come (In)</p>
                        <p className="font-extrabold text-emerald-700 tabular-nums">{formatINR(st.come)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Gave (Out)</p>
                        <p className="font-extrabold text-red-700 tabular-nums">{formatINR(st.gave)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Bills</p>
                        <p className="font-extrabold text-blue-950">{st.bills}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {filteredParties.length === 0 && (
              <Card className="md:col-span-2">
                <CardContent className="p-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
                  <Users className="h-6 w-6 text-slate-400" /> No matching customers or suppliers found.
                </CardContent>
              </Card>
            )}
          </div>
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Customer / Supplier' : 'Add Customer / Supplier'} maxWidth="max-w-xl">
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><Label>Name *</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div>
              <Label>Type</Label>
              <Select value={partyType} onChange={(e) => setPartyType(e.target.value as any)}>
                <option value="customer">Customer</option>
                <option value="supplier">Supplier</option>
                <option value="both">Both (Customer &amp; Supplier)</option>
              </Select>
            </div>
            <div><Label>Company Name</Label><Input value={company} onChange={(e) => setCompany(e.target.value)} /></div>
            <div><Label>GST Number</Label><Input value={gstNumber} onChange={(e) => setGstNumber(e.target.value.toUpperCase())} placeholder="24ABCPK1234F1Z5" /></div>
            <div><Label>Mobile 1 *</Label><Input value={mobile1} onChange={(e) => setMobile1(e.target.value)} required /></div>
            <div><Label>Mobile 2</Label><Input value={mobile2} onChange={(e) => setMobile2(e.target.value)} /></div>
            <div><Label>Witness Name</Label><Input value={witnessName} onChange={(e) => setWitnessName(e.target.value)} /></div>
            <div><Label>Witness Mobile</Label><Input value={witnessMobile} onChange={(e) => setWitnessMobile(e.target.value)} /></div>
          </div>
          <div><Label>Address</Label><Textarea value={address} onChange={(e) => setAddress(e.target.value)} /></div>
          <div><Label>Notes</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmModal
        open={Boolean(delTarget)}
        onClose={() => setDelTarget(null)}
        title={delTarget?.name || ''}
        onConfirm={() => { if (delTarget) softDelete('parties', delTarget.id, delTarget.name); }}
      />
    </div>
  );
};
