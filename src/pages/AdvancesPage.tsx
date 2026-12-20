import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY, formatINR, rupeesToPaise, todayIST } from '@/lib/format';
import { Badge, Button, Card, CardContent, Input, Label, Modal, Select } from '@/components/ui';

export const AdvancesPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, addAdvance } = useAppStore();
  const activeEmployees = state.employees.filter((e) => !e.deleted_at);
  const [open, setOpen] = useState(false);

  const [empId, setEmpId] = useState(activeEmployees[0]?.id || '');
  const [date, setDate] = useState(todayIST());
  const [amount, setAmount] = useState('');
  const [instalment, setInstalment] = useState('');
  const [reason, setReason] = useState('');
  const [mode, setMode] = useState<'cash' | 'upi' | 'bank'>('cash');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = activeEmployees.find((x) => x.id === empId);
    if (!emp || !amount) return;
    const amtPaise = rupeesToPaise(amount);
    addAdvance({
      employee_id: emp.id,
      employee_name: emp.name,
      date,
      amount_paise: amtPaise,
      monthly_instalment_paise: instalment ? rupeesToPaise(instalment) : amtPaise,
      reason: reason || 'Salary advance',
      mode
    });
    setAmount(''); setInstalment(''); setReason(''); setOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('wages.advances')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Auto-deducted from monthly payslips (supports instalments)</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> {t('wages.giveAdvance')}</Button>
      </div>

      <div className="space-y-2.5">
        {state.advances.filter((a) => !a.deleted_at).map((adv) => (
          <Card key={adv.id}>
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{adv.employee_name}</span>
                  <Badge variant={adv.settled ? 'success' : 'warning'}>{adv.settled ? 'Settled' : 'Active'}</Badge>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{formatDateDDMMYYYY(adv.date)} • {adv.reason} • {adv.mode.toUpperCase()}</p>
                <p className="text-xs text-slate-500">Monthly deduction: {formatINR(adv.monthly_instalment_paise)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Total: {formatINR(adv.amount_paise)}</p>
                <p className="text-base font-extrabold text-amber-700 tabular-nums">Remaining: {formatINR(adv.remaining_paise)}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('wages.giveAdvance')}>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <Label>Employee</Label>
            <Select value={empId} onChange={(e) => setEmpId(e.target.value)}>
              {activeEmployees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t('app.date')}</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
            <div>
              <Label>Mode</Label>
              <Select value={mode} onChange={(e) => setMode(e.target.value as any)}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t('app.amount')} (₹)</Label><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
            <div><Label>{t('wages.instalment')} (₹)</Label><Input type="number" value={instalment} onChange={(e) => setInstalment(e.target.value)} placeholder="Optional" /></div>
          </div>
          <div><Label>{t('wages.reason')}</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} required /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
