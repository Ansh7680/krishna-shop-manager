import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const { state, isOwner, hasPermission } = useAppStore();
  if (!isOwner && !hasPermission('reminders', 'view')) return null;

  const pendingApprovals = isOwner
    ? state.profiles.filter((p) => p.pending_approval && !p.active).length
    : 0;
  const unreadReminders = hasPermission('reminders', 'view')
    ? state.reminders.filter((r) => !r.deleted_at && !r.read).length
    : 0;
  const unread = unreadReminders + pendingApprovals;

  return (
    <button
      type="button"
      onClick={() => navigate(pendingApprovals > 0 ? '/users' : '/reminders')}
      className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
      aria-label="Notifications"
      title={pendingApprovals > 0 ? `${pendingApprovals} access request(s) waiting for Owner approval` : 'Reminders'}
    >
      <Bell className={`h-5 w-5 ${pendingApprovals > 0 ? 'text-amber-600' : ''}`} />
      {unread > 0 && (
        <span
          className={`absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white ${
            pendingApprovals > 0 ? 'animate-pulse' : ''
          }`}
        >
          {unread}
        </span>
      )}
    </button>
  );
};
