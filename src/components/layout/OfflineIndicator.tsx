import React from 'react';
import { useTranslation } from 'react-i18next';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';

export const OfflineIndicator: React.FC = () => {
  const { t } = useTranslation();
  const { isOnline, pendingSyncQueue, syncPendingQueue } = useAppStore();

  if (isOnline && pendingSyncQueue.length === 0) {
    return (
      <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
        <Wifi className="h-3 w-3" />
        {t('app.online')}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={syncPendingQueue}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        !isOnline ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-300 text-amber-900'
      }`}
    >
      {!isOnline ? <WifiOff className="h-3 w-3" /> : <RefreshCw className="h-3 w-3" />}
      <span>
        {!isOnline ? t('app.offline') : t('app.pendingSync')}
        {pendingSyncQueue.length > 0 ? ` (${pendingSyncQueue.length})` : ''}
      </span>
    </button>
  );
};
