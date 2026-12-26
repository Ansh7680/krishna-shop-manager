import React from 'react';
import { useTranslation } from 'react-i18next';
import { Database, Download, ExternalLink, FileSpreadsheet, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { SUPABASE_DASHBOARD_URL } from '@/lib/supabase';
import { exportJsonBackup, exportToExcel, formatDateCol, formatMoneyCol } from '@/lib/export';
import { formatDateTimeIST, todayIST } from '@/lib/format';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui';

export const DatabaseBackupPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner, isSupabaseLive, cloudSyncStatus, lastCloudSyncedAt, syncPendingQueue, logBackup } = useAppStore();

  if (!isOwner) {
    return <Card><CardContent className="p-8 text-center text-sm font-semibold text-red-700">Owner access only.</CardContent></Card>;
  }

  const lastBackup = state.backups[0];

  const handleBackupNow = () => {
    const { sizeBytes } = exportJsonBackup(`krishna_backup_${todayIST()}.json`, state);
    logBackup(sizeBytes, 'manual');
  };

  const handleExportAllExcel = () => {
    exportToExcel(`krishna_full_export_${todayIST()}.xlsx`, [
      {
        name: 'Inventory',
        rows: state.items.map((i) => ({ Name: i.name, SKU: i.sku, HSN: i.hsn_code, GST: i.gst_percent, SellPrice: formatMoneyCol(i.selling_price_paise), BuyPrice: formatMoneyCol(i.purchase_price_paise) }))
      },
      {
        name: 'Sales',
        rows: state.sales.map((s) => ({ BillNo: s.bill_no, Date: formatDateCol(s.date), Party: s.party_name, Mode: s.payment_mode, Total: formatMoneyCol(s.total_paise), Paid: formatMoneyCol(s.paid_paise), Balance: formatMoneyCol(s.balance_paise) }))
      },
      {
        name: 'Purchases',
        rows: state.purchases.map((p) => ({ BillNo: p.bill_no, Date: formatDateCol(p.date), Supplier: p.party_name, Total: formatMoneyCol(p.total_paise), Balance: formatMoneyCol(p.balance_paise) }))
      },
      {
        name: 'Udhaar Ledger',
        rows: state.ledgerEntries.map((l) => ({ Date: formatDateCol(l.date), Party: l.party_name, Mobile1: l.mobile_1, Type: l.entry_type, Amount: formatMoneyCol(l.amount_paise), Balance: formatMoneyCol(l.balance_paise), Status: l.status }))
      },
      {
        name: 'UPI Transactions',
        rows: state.upiTransactions.map((u) => ({ Date: formatDateCol(u.date), Person: u.person_name, Direction: u.direction, Amount: formatMoneyCol(u.amount_paise), UTR: u.utr_ref || '' }))
      },
      {
        name: 'Employees',
        rows: state.employees.map((e) => ({ Name: e.name, Phone: e.phone, Role: e.role, PayType: e.pay_type, Wage: formatMoneyCol(e.wage_paise) }))
      }
    ]);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.database_backup')}</h1>
        <p className="text-xs sm:text-sm text-slate-500">Lifetime data safety • Daily automated Supabase backups + one-click local export</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Database className="h-5 w-5 text-blue-800" /> {t('safety.dbStatus')}</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Mode:</span>
              <Badge variant={isSupabaseLive ? 'success' : 'warning'}>
                {isSupabaseLive ? 'Connected to Supabase Cloud' : 'Local Demo Storage'}
              </Badge>
            </div>
            {isSupabaseLive && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Cloud Sync:</span>
                  <Badge variant={cloudSyncStatus === 'synced' ? 'success' : cloudSyncStatus === 'error' ? 'danger' : 'warning'}>
                    {cloudSyncStatus.toUpperCase()}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Last Synced:</span>
                  <span className="font-semibold">{lastCloudSyncedAt ? formatDateTimeIST(lastCloudSyncedAt) : 'Syncing...'}</span>
                </div>
                <Button variant="amber" className="w-full" onClick={syncPendingQueue}>
                  <RefreshCw className="h-4 w-4" />
                  Sync Now with Supabase Cloud
                </Button>
              </>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-600">{t('safety.lastBackup')}:</span>
              <span className="font-semibold">{lastBackup ? formatDateTimeIST(lastBackup.created_at) : 'Never'}</span>
            </div>
            <a href={SUPABASE_DASHBOARD_URL} target="_blank" rel="noreferrer">
              <Button variant="outline" className="w-full mt-2">
                <ExternalLink className="h-4 w-4" />
                {t('safety.openSupabase')}
              </Button>
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-emerald-700" /> Backup &amp; Export</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            <Button className="w-full" onClick={handleBackupNow}>
              <Download className="h-4 w-4" />
              {t('safety.backupNow')} (JSON)
            </Button>
            <Button variant="emerald" className="w-full" onClick={handleExportAllExcel}>
              <FileSpreadsheet className="h-4 w-4" />
              {t('safety.exportAll')}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Backup History ({state.backups.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-3">File</th>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Trigger</th>
                <th className="py-2 pr-3 text-right">Size</th>
                <th className="py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.backups.map((b) => (
                <tr key={b.id}>
                  <td className="py-2 pr-3 font-mono text-xs">{b.filename}</td>
                  <td className="py-2 pr-3">{formatDateTimeIST(b.created_at)}</td>
                  <td className="py-2 pr-3 uppercase">{b.trigger}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{(b.size_bytes / 1024).toFixed(1)} KB</td>
                  <td className="py-2 text-right"><Badge variant="success">{b.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};
