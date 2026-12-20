import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCheck } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { AttendanceStatus } from '@/types';
import { formatDateDDMMYYYY, todayIST } from '@/lib/format';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from '@/components/ui';

export const AttendancePage: React.FC = () => {
  const { t } = useTranslation();
  const { state, setAttendance, markAllPresent } = useAppStore();
  const [date, setDate] = useState(todayIST());
  const activeEmployees = state.employees.filter((e) => !e.deleted_at && e.active);
  const monthPrefix = date.slice(0, 7);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('wages.attendance')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Showing {formatDateDDMMYYYY(date)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} />
          <Button variant="emerald" onClick={() => markAllPresent(date)}>
            <CheckCheck className="h-4 w-4" />
            {t('wages.markAllPresent')}
          </Button>
        </div>
      </div>

      <div className="space-y-2.5">
        {activeEmployees.map((emp) => {
          const rec = state.attendance.find((a) => a.employee_id === emp.id && a.date === date);
          const status: AttendanceStatus = rec?.status || 'absent';
          const ot = rec?.overtime_hours || 0;
          const monthAtt = state.attendance.filter((a) => a.employee_id === emp.id && a.date.startsWith(monthPrefix));
          const pCount = monthAtt.filter((a) => a.status === 'present').length;
          const hCount = monthAtt.filter((a) => a.status === 'half_day').length;

          return (
            <Card key={emp.id}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900">{emp.name}</p>
                  <p className="text-xs text-slate-500">{emp.role} • This month: {pCount}P / {hCount}H</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(['present', 'half_day', 'absent'] as AttendanceStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setAttendance(emp.id, date, st, ot)}
                      className={`min-h-[42px] px-3 rounded-lg text-xs font-bold border transition-colors ${
                        rec?.status === st
                          ? st === 'present'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : st === 'half_day'
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-red-600 text-white border-red-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {st === 'present' ? 'Present' : st === 'half_day' ? 'Half Day' : 'Absent'}
                    </button>
                  ))}
                  <div className="w-24">
                    <Label className="text-[10px] mb-0">OT hrs</Label>
                    <Input
                      className="min-h-[38px]"
                      type="number"
                      min="0"
                      step="0.5"
                      value={ot}
                      onChange={(e) => setAttendance(emp.id, date, rec?.status || status, Number(e.target.value) || 0)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Monthly Summary Overview */}
      <Card>
        <CardHeader><CardTitle>Monthly Attendance Summary ({monthPrefix})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-3">Employee</th>
                <th className="py-2 pr-3 text-center">Present</th>
                <th className="py-2 pr-3 text-center">Half Day</th>
                <th className="py-2 pr-3 text-center">Absent</th>
                <th className="py-2 text-right">Overtime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeEmployees.map((emp) => {
                const list = state.attendance.filter((a) => a.employee_id === emp.id && a.date.startsWith(monthPrefix));
                return (
                  <tr key={emp.id}>
                    <td className="py-2 pr-3 font-bold">{emp.name}</td>
                    <td className="py-2 pr-3 text-center text-emerald-700 font-bold">{list.filter((a) => a.status === 'present').length}</td>
                    <td className="py-2 pr-3 text-center text-amber-700 font-bold">{list.filter((a) => a.status === 'half_day').length}</td>
                    <td className="py-2 pr-3 text-center text-red-700 font-bold">{list.filter((a) => a.status === 'absent').length}</td>
                    <td className="py-2 text-right font-semibold">{list.reduce((s, a) => s + a.overtime_hours, 0)} hrs</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};
