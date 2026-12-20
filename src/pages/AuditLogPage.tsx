import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateTimeIST } from '@/lib/format';
import { Badge, Button, Card, CardContent } from '@/components/ui';

export const AuditLogPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner } = useAppStore();
  const [tab, setTab] = useState<'audit' | 'logins'>('audit');

  if (!isOwner) {
    return <Card><CardContent className="p-8 text-center text-sm font-semibold text-red-700">Owner access only.</CardContent></Card>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('safety.auditLog')}</h1>
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'audit' ? 'default' : 'outline'} onClick={() => setTab('audit')}>Audit Log ({state.auditLog.length})</Button>
          <Button size="sm" variant={tab === 'logins' ? 'default' : 'outline'} onClick={() => setTab('logins')}>Login History ({state.loginHistory.length})</Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {tab === 'audit' ? (
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                  <th className="p-3">When</th>
                  <th className="p-3">User</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Module</th>
                  <th className="p-3">Record</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.auditLog.map((a) => (
                  <tr key={a.id}>
                    <td className="p-3 whitespace-nowrap text-slate-500">{formatDateTimeIST(a.timestamp)}</td>
                    <td className="p-3">{a.user_email}</td>
                    <td className="p-3"><Badge variant={a.action.includes('delete') ? 'danger' : 'default'}>{a.action}</Badge></td>
                    <td className="p-3 capitalize">{a.module}</td>
                    <td className="p-3 font-semibold">{a.record_label || a.record_id || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                  <th className="p-3">When</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Device</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.loginHistory.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3 whitespace-nowrap text-slate-500">{formatDateTimeIST(l.timestamp)}</td>
                    <td className="p-3 font-semibold">{l.email}</td>
                    <td className="p-3 uppercase">{l.role}</td>
                    <td className="p-3 max-w-xs truncate text-xs text-slate-500">{l.device}</td>
                    <td className="p-3"><Badge variant={l.status === 'success' ? 'success' : 'danger'}>{l.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
