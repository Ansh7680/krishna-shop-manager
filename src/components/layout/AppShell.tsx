import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Package,
  Image as ImageIcon,
  ArrowLeftRight,
  Receipt,
  ShoppingCart,
  RotateCcw,
  CalendarClock,
  BookOpen,
  Users,
  CalendarCheck,
  Wallet,
  FileText,
  Banknote,
  HandCoins,
  Landmark,
  Bell,
  ClipboardList,
  BarChart3,
  Mail,
  Trash2,
  Store,
  Shield,
  Database,
  History,
  Settings,
  LogOut,
  Menu,
  X,
  PlusCircle,
  MoreHorizontal,
  Phone,
  Truck,
  FolderKanban,
  ShieldCheck,
  UserSquare2
} from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { ModuleKey } from '@/types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { OfflineIndicator } from './OfflineIndicator';
import { NotificationBell } from './NotificationBell';
import { ToastBanner, Button } from '@/components/ui';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  module: ModuleKey;
  ownerOnly?: boolean;
  group: 'main' | 'inventory' | 'billing' | 'wages' | 'finance' | 'admin';
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, module: 'dashboard', group: 'main' },
  { to: '/sales/new', labelKey: 'nav.new_sale', icon: PlusCircle, module: 'sales', group: 'billing' },
  { to: '/sales', labelKey: 'nav.sales', icon: Receipt, module: 'sales', group: 'billing' },
  { to: '/gst-bills', labelKey: 'nav.gst_bills', icon: ShieldCheck, module: 'sales', group: 'billing' },
  { to: '/purchases', labelKey: 'nav.purchases', icon: ShoppingCart, module: 'purchases', group: 'billing' },
  { to: '/returns', labelKey: 'nav.returns', icon: RotateCcw, module: 'returns', group: 'billing' },
  { to: '/bookings', labelKey: 'nav.bookings', icon: CalendarClock, module: 'bookings', group: 'billing' },
  { to: '/parties', labelKey: 'nav.parties', icon: UserSquare2, module: 'ledger', group: 'finance' },
  { to: '/inventory', labelKey: 'nav.inventory', icon: Package, module: 'inventory', group: 'inventory' },
  { to: '/categories', labelKey: 'nav.categories', icon: FolderKanban, module: 'inventory', group: 'inventory' },
  { to: '/catalogue', labelKey: 'nav.catalogue', icon: ImageIcon, module: 'inventory', group: 'inventory' },
  { to: '/stock-transfer', labelKey: 'nav.stock_transfer', icon: ArrowLeftRight, module: 'stock_transfer', group: 'inventory' },
  { to: '/transport', labelKey: 'nav.transport', icon: Truck, module: 'inventory', group: 'inventory' },
  { to: '/ledger', labelKey: 'nav.ledger', icon: BookOpen, module: 'ledger', group: 'finance' },
  { to: '/cash-counter', labelKey: 'nav.cash_counter', icon: Banknote, module: 'cash_counter', group: 'finance' },
  { to: '/temp-money', labelKey: 'nav.temp_money', icon: HandCoins, module: 'temp_money', group: 'finance' },
  { to: '/upi', labelKey: 'nav.upi', icon: Landmark, module: 'upi', group: 'finance' },
  { to: '/employees', labelKey: 'nav.employees', icon: Users, module: 'employees', group: 'wages' },
  { to: '/attendance', labelKey: 'nav.attendance', icon: CalendarCheck, module: 'attendance', group: 'wages' },
  { to: '/advances', labelKey: 'nav.advances', icon: Wallet, module: 'advances', group: 'wages' },
  { to: '/payslips', labelKey: 'nav.payslips', icon: FileText, module: 'payslips', group: 'wages' },
  { to: '/reminders', labelKey: 'nav.reminders', icon: Bell, module: 'reminders', group: 'admin' },
  { to: '/daily-reports', labelKey: 'nav.daily_reports', icon: ClipboardList, module: 'reports', group: 'admin' },
  { to: '/reports', labelKey: 'nav.reports', icon: BarChart3, module: 'reports', group: 'admin' },
  { to: '/gmail', labelKey: 'nav.gmail', icon: Mail, module: 'gmail', ownerOnly: true, group: 'admin' },
  { to: '/recycle-bin', labelKey: 'nav.recycle_bin', icon: Trash2, module: 'database_backup', ownerOnly: true, group: 'admin' },
  { to: '/shop-profile', labelKey: 'nav.shop_profile', icon: Store, module: 'shop_profile', ownerOnly: true, group: 'admin' },
  { to: '/users', labelKey: 'nav.users', icon: Shield, module: 'users', ownerOnly: true, group: 'admin' },
  { to: '/database-backup', labelKey: 'nav.database_backup', icon: Database, module: 'database_backup', ownerOnly: true, group: 'admin' },
  { to: '/audit-log', labelKey: 'nav.audit_log', icon: History, module: 'users', ownerOnly: true, group: 'admin' },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings, module: 'inventory', group: 'admin' }
];

export const AppShell: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state, currentUser, isOwner, hasPermission, canViewOwnerContact, logout, toast, clearToast, updateProfile, removeUser, markReminderRead } = useAppStore();
  const [moreOpen, setMoreOpen] = useState(false);

  const pendingAccessRequests = isOwner
    ? state.profiles.filter((p) => p.pending_approval && !p.active)
    : [];

  const handleQuickApprove = (userId: string) => {
    updateProfile(userId, { active: true, pending_approval: false });
    state.reminders
      .filter((r) => r.reference_id === userId && !r.read)
      .forEach((r) => markReminderRead(r.id));
  };

  const handleQuickReject = (userId: string) => {
    removeUser(userId);
    state.reminders
      .filter((r) => r.reference_id === userId && !r.read)
      .forEach((r) => markReminderRead(r.id));
  };

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.to === '/settings') return true;
    if (item.ownerOnly && !isOwner) return false;
    return hasPermission(item.module, 'view');
  });

  // 5 main bottom-nav items for mobile + "More" sheet
  const bottomCandidates = [
    { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, show: hasPermission('dashboard', 'view') },
    { to: '/inventory', labelKey: 'nav.inventory', icon: Package, show: hasPermission('inventory', 'view') },
    { to: '/sales/new', labelKey: 'nav.new_sale', icon: PlusCircle, show: hasPermission('sales', 'add') },
    { to: '/ledger', labelKey: 'nav.ledger', icon: BookOpen, show: hasPermission('ledger', 'view') },
    { to: '/cash-counter', labelKey: 'nav.cash_counter', icon: Banknote, show: hasPermission('cash_counter', 'view') }
  ].filter((x) => x.show);

  return (
    <div className="min-h-dvh flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white no-print">
        <div
          onClick={() => navigate('/')}
          className="cursor-pointer border-b border-slate-200 bg-blue-950 px-4 py-4 text-white"
        >
          <p className="text-sm font-extrabold tracking-wide leading-tight truncate">
            {state.shopProfile.shop_name_primary}
          </p>
          <p className="text-xs font-bold text-amber-300 truncate">
            {state.shopProfile.shop_name_secondary}
          </p>
          <p className="mt-1 text-[10px] font-medium text-blue-200">{t('app.subtitle')}</p>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors min-h-[40px]',
                    isActive
                      ? 'bg-blue-900 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t(item.labelKey)}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 bg-slate-50">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">{currentUser?.full_name}</p>
              <p className="text-[11px] font-semibold text-blue-800 uppercase">{currentUser?.role}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-700"
              title={t('app.logout')}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 backdrop-blur px-3 sm:px-6 h-14 sm:h-16 pt-safe no-print">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden min-w-0">
              <p className="text-xs font-extrabold text-blue-950 truncate leading-tight">
                {state.shopProfile.shop_name_primary}
              </p>
              <p className="text-[10px] font-bold text-amber-600 truncate leading-tight">
                {state.shopProfile.shop_name_secondary}
              </p>
            </div>
            <OfflineIndicator />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageSwitcher compact />
            <NotificationBell />
            <button
              type="button"
              onClick={logout}
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-red-50 hover:text-red-700"
              title={t('app.logout')}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-3 py-4 sm:px-6 sm:py-5 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {/* Owner-Only Live Approval Notification Banner */}
          {isOwner && pendingAccessRequests.length > 0 && (
            <div className="mb-4 rounded-xl border-2 border-amber-400 bg-amber-50 p-3.5 shadow-sm no-print space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-950 font-extrabold text-sm">
                  <Bell className="h-5 w-5 text-amber-600 animate-bounce" />
                  <span>
                    {pendingAccessRequests.length} New One-Time Access Request{pendingAccessRequests.length > 1 ? 's' : ''} Waiting for Owner Approval
                  </span>
                </div>
                <Button size="sm" variant="outline" className="bg-white" onClick={() => navigate('/users')}>
                  Review in Users &amp; Access
                </Button>
              </div>
              <div className="space-y-1.5">
                {pendingAccessRequests.map((req) => (
                  <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs">
                    <div>
                      <span className="font-bold text-slate-900">{req.full_name}</span>
                      <span className="mx-1.5 text-slate-400">•</span>
                      <span className="text-slate-600">{req.email}</span>
                      {req.phone && <span className="ml-1.5 text-slate-500">({req.phone})</span>}
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="emerald" className="min-h-[34px]" onClick={() => handleQuickApprove(req.id)}>
                        Approve Once
                      </Button>
                      <Button size="sm" variant="destructive" className="min-h-[34px]" onClick={() => handleQuickReject(req.id)}>
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <Outlet />
        </main>

        {/* Main Footer with Shop Email & Owner Contact (restricted to Owner or permitted users) */}
        <footer className="border-t border-slate-200 bg-white px-4 py-4 pb-24 lg:pb-5 text-xs text-slate-600 no-print">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <span className="font-bold text-slate-900">
                {state.shopProfile.shop_name_primary} &amp; {state.shopProfile.shop_name_secondary}
              </span>
              <span className="mx-2 text-slate-300">|</span>
              <span>
                {t('app.email')}: <a className="font-semibold text-blue-800 hover:underline" href={`mailto:${state.shopProfile.email}`}>{state.shopProfile.email}</a>
              </span>
            </div>
            {canViewOwnerContact && (
              <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <Phone className="h-3.5 w-3.5 text-blue-800" />
                <span>
                  {t('app.ownerContact')}: {state.shopProfile.owner_name} ({state.shopProfile.owner_mobile})
                </span>
              </div>
            )}
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur pb-safe no-print">
        <div className="flex items-stretch justify-around px-1">
          {bottomCandidates.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[58px] text-[10px] font-bold transition-colors',
                    isActive ? 'text-blue-900' : 'text-slate-500'
                  )
                }
              >
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-[68px]">{t(item.labelKey)}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[58px] text-[10px] font-bold text-slate-500"
          >
            <MoreHorizontal className="h-5 w-5" />
            <span>{t('app.more')}</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] no-print" onClick={() => setMoreOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-3">
              <div>
                <p className="text-sm font-extrabold text-slate-900">{currentUser?.full_name}</p>
                <p className="text-xs font-semibold text-blue-800 uppercase">{currentUser?.role} • {currentUser?.email}</p>
              </div>
              <button type="button" onClick={() => setMoreOpen(false)} className="h-10 w-10 flex items-center justify-center rounded-lg hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-center text-[11px] font-bold min-h-[76px]',
                        isActive ? 'border-blue-900 bg-blue-50 text-blue-900' : 'border-slate-200 bg-slate-50/70 text-slate-700'
                      )
                    }
                  >
                    <Icon className="h-5 w-5" />
                    <span className="leading-tight line-clamp-2">{t(item.labelKey)}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {toast && <ToastBanner message={toast.message} tone={toast.tone} onClose={clearToast} />}
    </div>
  );
};
