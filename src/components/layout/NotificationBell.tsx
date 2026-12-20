import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const { state, hasPermission } = useAppStore();
  if (!hasPermission('reminders', 'view')) return null;

  const unread = state.reminders.filter((r) => !r.deleted_at && !r.read).length;

  return (
    <button
      type="button"
      onClick={() => navigate('/reminders')}
      className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
      aria-label="Reminders"
    >
      <Bell className="h-5 w-5" />
      {unread > 0 && (
        <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white">
          {unread}
        </span>
      )}
    </button>
  );
};
