import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  FileText,
  History,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2
} from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { LedgerEntry, LedgerType } from '@/types';
import { formatDateDDMMYYYY, formatINR, paiseToRupees, rupeesToPaise, todayIST } from '@/lib/format';
import { openWhatsApp, renderTemplate } from '@/lib/whatsapp';
import { Badge, Button, Card, CardContent, Input, Label, Modal, Select, StatCard, Textarea } from '@/components/ui';
import { PaymentLinkModal } from '@/components/billing/PaymentLinkModal';
import { StatementDocument } from '@/components/billing/StatementDocument';
import { DeleteConfirmModal } from '@/components/billing/DeleteConfirmModal';

export const LedgerPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { state, isOwner, addLedgerEntry, recordLedgerPayment, softDelete, addParty } = useAppStore();
  const today = todayIST();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'credit' | 'debit' | 'overdue'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [payEntry, setPayEntry] = useState<LedgerEntry | null>(null);
  const [historyEntry, setHistoryEntry] = useState<LedgerEntry | null>(null);
  const [statementParty, setStatementParty] = useState<string | null>(null);
  const [linkEntry, setLinkEntry] = useState<LedgerEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LedgerEntry | null>(null);

  // Add Entry form (with all required fields)
  const [partyName, setPartyName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [mobile1, setMobile1] = useState('');
  const [mobile2, setMobile2] = useState('');
  const [mobile3, setMobile3] = useState('');
  const [witnessName, setWitnessName] = useState('');
  const [witnessMobile, setWitnessMobile] = useState('');
  const [entryType, setEntryType] = useState<LedgerType>('credit');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  // Record Payment form
  const [rpAmount, setRpAmount] = useState('');
  const [rpDate, setRpDate] = useState(today);
  const [rpMode, setRpMode] = useState<'cash' | 'upi' | 'bank'>('cash');
  const [rpNote, setRpNote] = useState('');

  const activeEntries = useMemo(() => state.ledgerEntries.filter((e) => !e.deleted_at), [state.ledgerEntries]);

  const totals = useMemo(() => {
    const receivable = activeEntries.filter((e) => e.entry_type === 'credit').reduce((s, e) => s + e.balance_paise, 0);
    const payable = activeEntries.filter((e) => e.entry_type === 'debit').reduce((s, e) => s + e.balance_paise, 0);
    return { receivable, payable };
  }, [activeEntries]);

  const filtered = useMemo(() => {
    return activeEntries
      .filter((e) => {
        if (typeFilter === 'credit') return e.entry_type === 'credit';
        if (typeFilter === 'debit') return e.entry_type === 'debit';
        if (typeFilter === 'overdue') return e.balance_paise > 0 && Boolean(e.due_date && e.due_date < today);
        return true;
      })
      .filter((e) =>
        !search.trim()
          ? true
          : e.party_name.toLowerCase().includes(search.toLowerCase()) ||
            e.mobile_1.includes(search) ||
            (e.company_name || '').toLowerCase().includes(search.toLowerCase())
      );
  }, [activeEntries, typeFilter, search, today]);

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyName.trim() || !mobile1.trim() || !amount) return;
    let party = state.parties.find((p) => p.name.toLowerCase() === partyName.trim().toLowerCase());
    if (!party) {
      party = addParty({
        name: partyName.trim(),
        company_name: companyName.trim(),
        party_type: entryType === 'credit' ? 'customer' : 'supplier',
        mobile_1: mobile1.trim(),
        mobile_2: mobile2.trim(),
        mobile_3: mobile3.trim(),
        witness_name: witnessName.trim(),
        witness_mobile: witnessMobile.trim()
      });
    }
    addLedgerEntry({
      party_id: party.id,
      party_name: partyName.trim(),
      company_name: companyName.trim(),
      mobile_1: mobile1.trim(),
      mobile_2: mobile2.trim(),
      mobile_3: mobile3.trim(),
      witness_name: witnessName.trim(),
      witness_mobile: witnessMobile.trim(),
      date,
      due_date: dueDate || undefined,
      entry_type: entryType,
      amount_paise: rupeesToPaise(amount),
      notes: notes.trim()
    });
    setPartyName(''); setCompanyName(''); setMobile1(''); setMobile2(''); setMobile3('');
    setWitnessName(''); setWitnessMobile(''); setAmount(''); setDueDate(''); setNotes('');
    setAddOpen(false);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payEntry) return;
    recordLedgerPayment({
      ledger_entry_id: payEntry.id,
      amount_paise: rupeesToPaise(rpAmount),
      date: rpDate,
      mode: rpMode,
      note: rpNote
    });
    setPayEntry(null); setRpAmount(''); setRpNote('');
  };

  const sendReminder = (e: LedgerEntry) => {
    const lang = (i18n.language || 'en').slice(0, 2) as 'en' | 'hi' | 'gu';
    const tpl =
      state.reminderTemplates.find((r) => r.type === 'ledger_due')?.templates[lang] ||
      'Namaste {party}, reminder from {shop}: {amount} is due on {due_date}.';
    const msg = renderTemplate(tpl, {
      party: e.party_name,
      shop: state.shopProfile.shop_name_primary,
      amount: formatINR(e.balance_paise),
      due_date: e.due_date ? formatDateDDMMYYYY(e.due_date) : 'soon'
    });
    openWhatsApp(e.mobile_1, msg);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('ledger.title')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Complete udhaar tracking with 3 mobiles, witness info, payment timeline &amp; reminders</p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('ledger.addEntry')}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <StatCard label={t('dashboard.totalReceivable')} value={formatINR(totals.receivable)} icon={<ArrowDownLeft className="h-5 w-5" />} tone="emerald" />
        <StatCard label={t('dashboard.totalPayable')} value={formatINR(totals.payable)} icon={<ArrowUpRight className="h-5 w-5" />} tone="red" />
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input className="pl-9" placeholder="Search party, company, or mobile..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {(['all', 'credit', 'debit', 'overdue'] as const).map((f) => (
            <Button key={f} size="sm" variant={typeFilter === f ? 'default' : 'outline'} onClick={() => setTypeFilter(f)}>
              {f === 'all' ? t('app.all') : f === 'credit' ? t('ledger.credit') : f === 'debit' ? t('ledger.debit') : t('ledger.overdue')}
            </Button>
          ))}
        </div>
      </div>

      {/* Ledger Entries */}
      <div className="space-y-3">
        {filtered.map((entry) => {
          const isOverdue = entry.balance_paise > 0 && Boolean(entry.due_date && entry.due_date < today);
          return (
            <Card key={entry.id} className={isOverdue ? 'border-red-300' : ''}>
              <CardContent className="p-4 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-slate-900">{entry.party_name}</span>
                      {entry.company_name && <span className="text-xs font-semibold text-slate-500">({entry.company_name})</span>}
                      <Badge variant={entry.entry_type === 'credit' ? 'success' : 'danger'}>
                        {entry.entry_type === 'credit' ? 'TO RECEIVE' : 'TO PAY'}
                      </Badge>
                      <Badge variant={entry.status === 'paid' ? 'success' : isOverdue ? 'danger' : 'warning'}>
                        {isOverdue ? 'OVERDUE' : t(`ledger.${entry.status}`)}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-600">
                      Date: <strong>{formatDateDDMMYYYY(entry.date)}</strong>
                      {entry.due_date && <> • Due: <strong>{formatDateDDMMYYYY(entry.due_date)}</strong></>}
                      {entry.reference_no && <> • Ref: <strong>{entry.reference_no}</strong></>}
                    </p>
                    <p className="text-xs text-slate-600">
                      Mobiles: {entry.mobile_1}{entry.mobile_2 ? `, ${entry.mobile_2}` : ''}{entry.mobile_3 ? `, ${entry.mobile_3}` : ''}
                      {entry.witness_name && <> • Witness: <strong>{entry.witness_name}</strong> ({entry.witness_mobile || '-'})</>}
                    </p>
                    {entry.notes && <p className="text-xs text-slate-500 italic">{entry.notes}</p>}
                  </div>

                  <div className="flex items-center gap-4 shrink-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2">
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500 uppercase">Amount</p>
                      <p className="text-xs font-bold tabular-nums">{formatINR(entry.amount_paise)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500 uppercase">Paid</p>
                      <p className="text-xs font-bold text-emerald-700 tabular-nums">{formatINR(entry.paid_paise)}</p>
                    </div>
                    <div className="text-right border-l border-slate-300 pl-3">
                      <p className="text-[10px] text-slate-500 uppercase">Balance</p>
                      <p className="text-base font-extrabold text-blue-950 tabular-nums">{formatINR(entry.balance_paise)}</p>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                  {entry.balance_paise > 0 && (
                    <Button size="sm" onClick={() => { setPayEntry(entry); setRpAmount(String(paiseToRupees(entry.balance_paise))); }}>
                      {t('ledger.recordPayment')}
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setHistoryEntry(entry)}>
                    <History className="h-3.5 w-3.5" />
                    {t('ledger.paymentHistory')} ({entry.payments.length})
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setStatementParty(entry.party_name)}>
                    <FileText className="h-3.5 w-3.5" />
                    PDF
                  </Button>
                  <a href={`tel:${entry.mobile_1}`}>
                    <Button size="sm" variant="outline"><Phone className="h-3.5 w-3.5" /> Call</Button>
                  </a>
                  {entry.balance_paise > 0 && (
                    <>
                      <Button size="sm" variant="emerald" onClick={() => sendReminder(entry)}>
                        <MessageCircle className="h-3.5 w-3.5" />
                        {t('ledger.sendReminder')}
                      </Button>
                      {entry.entry_type === 'credit' && (
                        <Button size="sm" variant="amber" onClick={() => setLinkEntry(entry)}>
                          <CreditCard className="h-3.5 w-3.5" />
                          Request Pay
                        </Button>
                      )}
                    </>
                  )}
                  {isOwner && (
                    <Button size="sm" variant="ghost" className="text-red-600 ml-auto" onClick={() => setDeleteTarget(entry)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Add Ledger Entry Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={t('ledger.addEntry')} maxWidth="max-w-2xl">
        <form onSubmit={handleAddEntry} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><Label>{t('ledger.partyName')} *</Label><Input value={partyName} onChange={(e) => setPartyName(e.target.value)} required /></div>
            <div><Label>{t('ledger.companyName')}</Label><Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} /></div>
            <div><Label>{t('ledger.mobile1')} *</Label><Input value={mobile1} onChange={(e) => setMobile1(e.target.value)} required /></div>
            <div><Label>{t('ledger.mobile2')}</Label><Input value={mobile2} onChange={(e) => setMobile2(e.target.value)} /></div>
            <div><Label>{t('ledger.mobile3')}</Label><Input value={mobile3} onChange={(e) => setMobile3(e.target.value)} /></div>
            <div>
              <Label>{t('ledger.type')}</Label>
              <Select value={entryType} onChange={(e) => setEntryType(e.target.value as LedgerType)}>
                <option value="credit">{t('ledger.credit')}</option>
                <option value="debit">{t('ledger.debit')}</option>
              </Select>
            </div>
            <div><Label>{t('ledger.witnessName')}</Label><Input value={witnessName} onChange={(e) => setWitnessName(e.target.value)} /></div>
            <div><Label>{t('ledger.witnessMobile')}</Label><Input value={witnessMobile} onChange={(e) => setWitnessMobile(e.target.value)} /></div>
            <div><Label>{t('app.amount')} (₹) *</Label><Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
            <div><Label>{t('app.date')}</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
            <div><Label>{t('ledger.dueDate')}</Label><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
          </div>
          <div><Label>{t('app.notes')}</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal open={Boolean(payEntry)} onClose={() => setPayEntry(null)} title={t('ledger.recordPayment')}>
        <form onSubmit={handleRecordPayment} className="space-y-3">
          <p className="text-sm text-slate-600">
            Party: <strong>{payEntry?.party_name}</strong> • Pending: <strong>{payEntry ? formatINR(payEntry.balance_paise) : ''}</strong>
          </p>
          <div><Label>{t('app.amount')} (₹)</Label><Input type="number" step="0.01" max={payEntry ? paiseToRupees(payEntry.balance_paise) : undefined} value={rpAmount} onChange={(e) => setRpAmount(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t('app.date')}</Label><Input type="date" value={rpDate} onChange={(e) => setRpDate(e.target.value)} required /></div>
            <div>
              <Label>Mode</Label>
              <Select value={rpMode} onChange={(e) => setRpMode(e.target.value as any)}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank Transfer</option>
              </Select>
            </div>
          </div>
          <div><Label>{t('app.notes')}</Label><Input value={rpNote} onChange={(e) => setRpNote(e.target.value)} placeholder="Received by GPay / cash" /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPayEntry(null)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Payment History Timeline */}
      <Modal open={Boolean(historyEntry)} onClose={() => setHistoryEntry(null)} title={`${t('ledger.paymentHistory')} – ${historyEntry?.party_name || ''}`}>
        {historyEntry && historyEntry.payments.length === 0 ? (
          <p className="text-sm text-slate-500">No payments recorded yet for this entry.</p>
        ) : (
          <div className="space-y-2.5 border-l-2 border-blue-200 pl-4 ml-2">
            {historyEntry?.payments.map((p) => (
              <div key={p.id} className="relative rounded-lg border border-slate-200 bg-slate-50 p-3">
                <span className="absolute -left-[22px] top-4 h-3 w-3 rounded-full bg-emerald-600 ring-4 ring-white" />
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-emerald-700 tabular-nums">{formatINR(p.amount_paise)}</span>
                  <Badge variant="neutral">{p.mode.toUpperCase()}</Badge>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{formatDateDDMMYYYY(p.date)} {p.note ? `• ${p.note}` : ''}</p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Party Statement PDF */}
      <Modal open={Boolean(statementParty)} onClose={() => setStatementParty(null)} title={`Statement – ${statementParty || ''}`} maxWidth="max-w-3xl">
        {statementParty && (
          <StatementDocument
            partyName={statementParty}
            entries={activeEntries.filter((e) => e.party_name === statementParty)}
            shop={state.shopProfile}
          />
        )}
      </Modal>

      <PaymentLinkModal
        open={Boolean(linkEntry)}
        onClose={() => setLinkEntry(null)}
        target={linkEntry ? {
          target_type: 'ledger',
          target_id: linkEntry.id,
          target_ref: linkEntry.reference_no || 'Udhaar',
          party_name: linkEntry.party_name,
          party_mobile: linkEntry.mobile_1,
          due_paise: linkEntry.balance_paise
        } : null}
      />

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget?.party_name || ''}
        onConfirm={() => { if (deleteTarget) softDelete('ledgerEntries', deleteTarget.id, `${deleteTarget.party_name} (${formatINR(deleteTarget.amount_paise)})`); }}
      />
    </div>
  );
};
