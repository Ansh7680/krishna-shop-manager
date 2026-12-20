import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowDownLeft, ArrowUpRight, Banknote, Lock, Plus, Receipt, ShoppingCart, Unlock, Wallet } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY, formatINR, rupeesToPaise, todayIST } from '@/lib/format';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select, StatCard } from '@/components/ui';

export const CashCounterPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isOwner, getOrCreateCashDay, addCashEntry, toggleCashDayLock, notify } = useAppStore();
  const [date, setDate] = useState(todayIST());
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<'sale' | 'purchase' | 'manual' | 'expense'>('sale');
  const [desc, setDesc] = useState('');

  const day = getOrCreateCashDay(date);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount) return;
    const res = addCashEntry(date, {
      direction,
      amount_paise: rupeesToPaise(amount),
      category,
      description: desc || (direction === 'in' ? 'Manual cash in' : 'Shop expense')
    });
    if (!res.ok) {
      notify(res.error || 'Cannot edit locked day', 'error');
      return;
    }
    setAmount(''); setDesc(''); setOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('finance.cashCounter')}</h1>
            <Badge variant={day.locked ? 'danger' : 'success'}>
              {day.locked ? t('finance.locked') : t('finance.unlocked')}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">{formatDateDDMMYYYY(date)} • Opening auto-carried from previous closing</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} />
          <Button size="sm" variant="emerald" onClick={() => navigate('/sales/new?type=sale')}>
            <Receipt className="h-4 w-4" />
            New Sale
          </Button>
          <Button size="sm" variant="amber" onClick={() => navigate('/sales/new?type=purchase')}>
            <ShoppingCart className="h-4 w-4" />
            New Purchase
          </Button>
          {!day.locked && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              {t('finance.addCashEntry')}
            </Button>
          )}
          {isOwner && (
            <Button
              variant={day.locked ? 'amber' : 'outline'}
              onClick={() => toggleCashDayLock(date, !day.locked)}
            >
              {day.locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {day.locked ? t('finance.unlockDay') : t('finance.lockDay')}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label={t('finance.openingBalance')} value={formatINR(day.opening_balance_paise)} icon={<Wallet className="h-5 w-5" />} tone="slate" />
        <StatCard label={t('finance.cashIn')} value={formatINR(day.cash_in_paise)} icon={<ArrowDownLeft className="h-5 w-5" />} tone="emerald" />
        <StatCard label={t('finance.cashOut')} value={formatINR(day.cash_out_paise)} icon={<ArrowUpRight className="h-5 w-5" />} tone="red" />
        <StatCard label={t('finance.closingBalance')} value={formatINR(day.closing_balance_paise)} icon={<Banknote className="h-5 w-5" />} tone="blue" />
      </div>

      <Card>
        <CardHeader><CardTitle>Cash Book Entries ({day.entries.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {day.entries.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">No cash entries for this date yet.</p>
          ) : (
            day.entries.map((entry) => (
              <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{entry.description}</p>
                  <p className="text-xs text-slate-500 uppercase">{entry.category} {entry.reference_no ? `• ${entry.reference_no}` : ''}</p>
                </div>
                <span className={`text-base font-extrabold tabular-nums ${entry.direction === 'in' ? 'text-emerald-700' : 'text-red-700'}`}>
                  {entry.direction === 'in' ? '+' : '-'}{formatINR(entry.amount_paise)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={t('finance.addCashEntry')}>
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant={direction === 'in' ? 'emerald' : 'outline'} onClick={() => setDirection('in')}>Cash IN (+)</Button>
            <Button type="button" variant={direction === 'out' ? 'destructive' : 'outline'} onClick={() => setDirection('out')}>Cash OUT (-)</Button>
          </div>
          <div><Label>{t('app.amount')} (₹)</Label><Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
          <div>
            <Label>Category</Label>
            <Select
              value={category}
              onChange={(e) => {
                const val = e.target.value as 'sale' | 'purchase' | 'manual' | 'expense';
                setCategory(val);
                if (val === 'sale') setDirection('in');
                if (val === 'purchase' || val === 'expense') setDirection('out');
              }}
            >
              <option value="sale">Sale (Cash In +)</option>
              <option value="purchase">Purchase (Cash Out -)</option>
              <option value="expense">Shop Expense (tea, transport, light)</option>
              <option value="manual">Manual Counter Adjustment</option>
            </Select>
          </div>
          <div><Label>Description</Label><Input value={desc} onChange={(e) => setDesc(e.target.value)} required placeholder="e.g. Tempo freight charges" /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
