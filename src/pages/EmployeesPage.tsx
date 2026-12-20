import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Phone, Plus, Trash2, Users } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY, formatINR, rupeesToPaise, todayIST } from '@/lib/format';
import { Badge, Button, Card, CardContent, Input, Label, Modal, Select } from '@/components/ui';
import { DeleteConfirmModal } from '@/components/billing/DeleteConfirmModal';

export const EmployeesPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner, addEmployee, updateEmployee, softDelete } = useAppStore();
  const [open, setOpen] = useState(false);
  const [delTarget, setDelTarget] = useState<{ id: string; label: string } | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('Helper');
  const [payType, setPayType] = useState<'daily' | 'monthly'>('daily');
  const [wage, setWage] = useState('650');
  const [joiningDate, setJoiningDate] = useState(todayIST());

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addEmployee({
      name: name.trim(),
      phone: phone.trim(),
      role: role.trim(),
      pay_type: payType,
      wage_paise: rupeesToPaise(wage),
      joining_date: joiningDate,
      active: true
    });
    setName(''); setPhone(''); setOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('wages.employees')}</h1>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> {t('wages.addEmployee')}</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {state.employees.filter((e) => !e.deleted_at).map((emp) => (
          <Card key={emp.id}>
            <CardContent className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-full bg-blue-100 text-blue-900 flex items-center justify-center font-extrabold">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">{emp.name}</p>
                    <p className="text-xs text-slate-500">{emp.role}</p>
                  </div>
                </div>
                <Badge variant={emp.active ? 'success' : 'neutral'}>{emp.active ? 'Active' : 'Inactive'}</Badge>
              </div>
              <div className="text-xs text-slate-600 space-y-1 border-t border-slate-100 pt-2">
                <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {emp.phone}</p>
                <p>Wage: <strong className="text-slate-900">{formatINR(emp.wage_paise)}</strong> / {emp.pay_type === 'daily' ? 'day' : 'month'}</p>
                <p>Joined: {formatDateDDMMYYYY(emp.joining_date)}</p>
              </div>
              <div className="flex items-center justify-between pt-1">
                <Button size="sm" variant="outline" onClick={() => updateEmployee(emp.id, { active: !emp.active })}>
                  {emp.active ? 'Mark Inactive' : 'Mark Active'}
                </Button>
                {isOwner && (
                  <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setDelTarget({ id: emp.id, label: emp.name })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('wages.addEmployee')}>
        <form onSubmit={handleSave} className="space-y-3">
          <div><Label>Name *</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div><Label>Phone *</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} required /></div>
          <div><Label>Role</Label><Input value={role} onChange={(e) => setRole(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Pay Type</Label>
              <Select value={payType} onChange={(e) => setPayType(e.target.value as any)}>
                <option value="daily">{t('wages.dailyWage')}</option>
                <option value="monthly">{t('wages.monthlySalary')}</option>
              </Select>
            </div>
            <div><Label>Wage (₹)</Label><Input type="number" value={wage} onChange={(e) => setWage(e.target.value)} required /></div>
          </div>
          <div><Label>{t('wages.joiningDate')}</Label><Input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmModal
        open={Boolean(delTarget)}
        onClose={() => setDelTarget(null)}
        title={delTarget?.label || ''}
        onConfirm={() => { if (delTarget) softDelete('employees', delTarget.id, delTarget.label); }}
      />
    </div>
  );
};
