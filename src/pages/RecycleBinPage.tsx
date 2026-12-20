import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw, Trash2 } from 'lucide-react';
import { SoftDeleteTable, useAppStore } from '@/store/AppStoreContext';
import { formatDateTimeIST } from '@/lib/format';
import { Badge, Button, Card, CardContent, EmptyState } from '@/components/ui';
import { DeleteConfirmModal } from '@/components/billing/DeleteConfirmModal';

const TABLES: SoftDeleteTable[] = [
  'items', 'parties', 'sales', 'purchases', 'returns', 'bookings',
  'ledgerEntries', 'employees', 'advances', 'payslips', 'tempMoney', 'upiTransactions', 'locations', 'accounts'
];

export const RecycleBinPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner, restoreRecord, permanentDelete } = useAppStore();
  const [permTarget, setPermTarget] = useState<{ table: SoftDeleteTable; id: string; label: string } | null>(null);

  if (!isOwner) {
    return <Card><CardContent className="p-8 text-center text-sm font-semibold text-red-700">Owner access only.</CardContent></Card>;
  }

  const deletedItems: Array<{ table: SoftDeleteTable; id: string; label: string; deleted_at: string }> = [];
  TABLES.forEach((tbl) => {
    (state[tbl] as any[]).forEach((rec) => {
      if (rec.deleted_at) {
        deletedItems.push({
          table: tbl,
          id: rec.id,
          label: rec.deleted_label || rec.bill_no || rec.name || rec.party_name || rec.id,
          deleted_at: rec.deleted_at
        });
      }
    });
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('safety.recycleBin')}</h1>
        <p className="text-xs sm:text-sm text-slate-500">{t('safety.recycleBinDesc')}</p>
      </div>

      {deletedItems.length === 0 ? (
        <EmptyState icon={<Trash2 className="h-6 w-6" />} title="Recycle Bin is empty" description="Soft-deleted records will appear here safely for restoration." />
      ) : (
        <div className="space-y-2.5">
          {deletedItems.map((item) => (
            <Card key={`${item.table}-${item.id}`}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{item.label}</span>
                    <Badge variant="neutral">{item.table}</Badge>
                  </div>
                  <p className="text-xs text-slate-500">Deleted: {formatDateTimeIST(item.deleted_at)}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="emerald" onClick={() => restoreRecord(item.table, item.id)}>
                    <RotateCcw className="h-4 w-4" />
                    {t('app.restore')}
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => setPermTarget(item)}>
                    <Trash2 className="h-4 w-4" />
                    {t('app.permanentDelete')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <DeleteConfirmModal
        open={Boolean(permTarget)}
        onClose={() => setPermTarget(null)}
        title={permTarget?.label || ''}
        requirePassword
        onConfirm={(password) => {
          if (!permTarget) return;
          return permanentDelete(permTarget.table, permTarget.id, password);
        }}
      />
    </div>
  );
};
