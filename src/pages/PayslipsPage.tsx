import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Eye, FileText, Plus } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { Payslip } from '@/types';
import { currentMonthIST, formatINR } from '@/lib/format';
import { Badge, Button, Card, CardContent, Input, Label, Modal, Select } from '@/components/ui';
import { PayslipDocument } from '@/components/billing/PayslipDocument';

export const PayslipsPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, generatePayslip, markPayslipPaid } = useAppStore();
  const activeEmployees = state.employees.filter((e) => !e.deleted_at);

  const [genOpen, setGenOpen] = useState(false);
  const [empId, setEmpId] = useState(activeEmployees[0]?.id || '');
  const [month, setMonth] = useState(currentMonthIST());
  const [viewPs, setViewPs] = useState<Payslip | null>(null);
  const [payPs, setPayPs] = useState<Payslip | null>(null);
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'bank'>('cash');

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const ps = generatePayslip(empId, month);
    setGenOpen(false);
    if (ps) setViewPs(ps);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('wages.payslips')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Auto-computes working days, overtime &amp; advance instalment deductions</p>
        </div>
        <Button onClick={() => setGenOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('wages.generatePayslip')}
        </Button>
      </div>

      <div className="space-y-2.5">
        {state.payslips.filter((p) => !p.deleted_at).map((ps) => (
          <Card key={ps.id}>
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-blue-950">{ps.payslip_no}</span>
                  <Badge variant={ps.paid ? 'success' : 'warning'}>{ps.paid ? 'PAID' : 'UNPAID'}</Badge>
                </div>
                <p className="text-sm font-bold text-slate-900 mt-1">{ps.employee_name} ({ps.employee_role})</p>
                <p className="text-xs text-slate-500">
                  Month: {ps.month} • {ps.effective_days} days • OT {ps.overtime_hours}h • Adv Ded: {formatINR(ps.advance_deducted_paise)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-extrabold text-slate-900 mr-2 tabular-nums">{formatINR(ps.net_pay_paise)}</span>
                <Button size="sm" variant="outline" onClick={() => setViewPs(ps)}>
                  <Eye className="h-4 w-4" /> PDF / Share
                </Button>
                {!ps.paid && (
                  <Button size="sm" variant="emerald" onClick={() => setPayPs(ps)}>
                    <CheckCircle2 className="h-4 w-4" /> {t('wages.markPaid')}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title={t('wages.generatePayslip')}>
        <form onSubmit={handleGenerate} className="space-y-3">
          <div>
            <Label>Employee</Label>
            <Select value={empId} onChange={(e) => setEmpId(e.target.value)}>
              {activeEmployees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.pay_type})</option>)}
            </Select>
          </div>
          <div><Label>Month</Label><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setGenOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit"><FileText className="h-4 w-4" /> Generate</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(payPs)} onClose={() => setPayPs(null)} title={`Pay Salary – ${payPs?.employee_name || ''}`}>
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Net Pay: <strong className="text-lg">{payPs ? formatINR(payPs.net_pay_paise) : ''}</strong>. This will post automatically to Cash Counter or UPI transactions.
          </p>
          <div>
            <Label>Payment Mode</Label>
            <Select value={payMode} onChange={(e) => setPayMode(e.target.value as any)}>
              <option value="cash">Cash (posts to Cash Counter)</option>
              <option value="upi">UPI (posts to UPI Ledger)</option>
              <option value="bank">Bank Transfer</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPayPs(null)}>{t('app.cancel')}</Button>
            <Button variant="emerald" onClick={() => { if (payPs) markPayslipPaid(payPs.id, payMode); setPayPs(null); }}>
              Confirm Paid
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(viewPs)} onClose={() => setViewPs(null)} title={viewPs?.payslip_no || 'Payslip'} maxWidth="max-w-3xl">
        {viewPs && (
          <PayslipDocument
            payslip={viewPs}
            shop={state.shopProfile}
            employeePhone={state.employees.find((e) => e.id === viewPs.employee_id)?.phone}
          />
        )}
      </Modal>
    </div>
  );
};
