import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { TempMoney } from '@/types';
import { formatDateDDMMYYYY, formatINR, paiseToRupees, rupeesToPaise, todayIST } from '@/lib/format';
import { Badge, Button, Card, CardContent, Input, Label, Modal } from '@/components/ui';

export const TempMoneyPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, addTempMoney, recordTempMoneyReturn } = useAppStore();
  const [addOpen, setAddOpen] = useState(false);
  const [retTarget, setRetTarget] = useState<TempMoney | null>(null);

  const [person, setPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [purpose, setPurpose] = useState('');
  const [date, setDate] = useState(todayIST());
  const [expected, setExpected] = useState('');

  const [retAmt, setRetAmt] = useState('');
  const [retNote, setRetNote] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    addTempMoney({ person_name: person, phone, amount_paise: rupeesToPaise(amount), date, expected_return_date: expected || undefined, purpose });
    setPerson(''); setPhone(''); setAmount(''); setPurpose(''); setExpected(''); setAddOpen(false);
  };

  const handleReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!retTarget) return;
    recordTempMoneyReturn(retTarget.id, rupeesToPaise(retAmt), todayIST(), retNote);
    setRetTarget(null); setRetAmt(''); setRetNote('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('finance.tempMoney')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Short-term cash given &amp; partial return tracker (synced with Cash Counter)</p>
        </div>
        <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> New Entry</Button>
      </div>

      <div className="space-y-2.5">
        {state.tempMoney.filter((m) => !m.deleted_at).map((tm) => (
          <Card key={tm.id}>
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{tm.person_name}</span>
                  <Badge variant={tm.status === 'returned' ? 'success' : 'warning'}>{tm.status.toUpperCase()}</Badge>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{tm.purpose} • Given: {formatDateDDMMYYYY(tm.date)} {tm.expected_return_date ? `• Expected: ${formatDateDDMMYYYY(tm.expected_return_date)}` : ''}</p>
                {tm.returns.length > 0 && (
                  <p className="text-[11px] text-emerald-700 mt-1">
                    Returned: {tm.returns.map((r) => `${formatINR(r.amount_paise)} (${formatDateDDMMYYYY(r.date)})`).join(', ')}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[11px] text-slate-500">Given {formatINR(tm.amount_paise)}</p>
                  <p className="text-base font-extrabold text-blue-950 tabular-nums">Bal: {formatINR(tm.balance_paise)}</p>
                </div>
                {tm.balance_paise > 0 && (
                  <Button size="sm" variant="emerald" onClick={() => { setRetTarget(tm); setRetAmt(String(paiseToRupees(tm.balance_paise))); }}>
                    {t('finance.recordReturn')}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Give Temporary Money">
        <form onSubmit={handleAdd} className="space-y-3">
          <div><Label>{t('finance.givenTo')} *</Label><Input value={person} onChange={(e) => setPerson(e.target.value)} required /></div>
          <div><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <div><Label>{t('app.amount')} (₹) *</Label><Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
          <div><Label>{t('finance.purpose')} *</Label><Input value={purpose} onChange={(e) => setPurpose(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t('app.date')}</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
            <div><Label>{t('finance.expectedReturn')}</Label><Input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(retTarget)} onClose={() => setRetTarget(null)} title={t('finance.recordReturn')}>
        <form onSubmit={handleReturn} className="space-y-3">
          <p className="text-sm">Person: <strong>{retTarget?.person_name}</strong> (Remaining: {retTarget ? formatINR(retTarget.balance_paise) : ''})</p>
          <div><Label>{t('app.amount')} (₹)</Label><Input type="number" step="0.01" value={retAmt} onChange={(e) => setRetAmt(e.target.value)} required /></div>
          <div><Label>Note</Label><Input value={retNote} onChange={(e) => setRetNote(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRetTarget(null)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
