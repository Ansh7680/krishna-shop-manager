import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import {
  Receipt,
  ShoppingCart,
  Banknote,
  Landmark,
  ArrowDownLeft,
  ArrowUpRight,
  Package,
  AlertTriangle,
  CalendarCheck,
  Bell,
  Truck,
  PlusCircle,
  BookOpen,
  Image as ImageIcon,
  ClipboardList
} from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { BrandHeader } from '@/components/layout/BrandHeader';
import { PwaInstallPrompt } from '@/components/layout/PwaInstallPrompt';
import { formatDateDDMMYYYY, formatINR, formatINRCompact, todayIST } from '@/lib/format';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatCard } from '@/components/ui';

export const DashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state, hasPermission, getOrCreateCashDay, canViewItem } = useAppStore();
  const today = todayIST();

  const metrics = useMemo(() => {
    const activeSales = state.sales.filter((s) => !s.deleted_at);
    const activePurchases = state.purchases.filter((p) => !p.deleted_at);
    const todaySales = activeSales.filter((s) => s.date === today).reduce((s, r) => s + r.total_paise, 0);
    const todayPurchases = activePurchases.filter((p) => p.date === today).reduce((s, r) => s + r.total_paise, 0);
    const cashClosing = getOrCreateCashDay(today).closing_balance_paise;
    const upiTotal = state.accounts
      .filter((a) => !a.deleted_at && a.account_type !== 'cash')
      .reduce((sum, a) => {
        const net = state.upiTransactions
          .filter((tx) => !tx.deleted_at && tx.account_id === a.id)
          .reduce((s, tx) => s + (tx.direction === 'in' ? tx.amount_paise : -tx.amount_paise), 0);
        return sum + a.opening_balance_paise + net;
      }, 0);
    const receivable = state.ledgerEntries
      .filter((l) => !l.deleted_at && l.entry_type === 'credit')
      .reduce((s, l) => s + l.balance_paise, 0);
    const payable = state.ledgerEntries
      .filter((l) => !l.deleted_at && l.entry_type === 'debit')
      .reduce((s, l) => s + l.balance_paise, 0);
    const visibleItems = state.items.filter((it) => !it.deleted_at && canViewItem(it));
    const stockValue = visibleItems.reduce((sum, it) => {
      const qty = Object.values(it.stock_by_location).reduce((a, b) => a + b, 0);
      return sum + qty * it.purchase_price_paise;
    }, 0);
    const lowStockItems = visibleItems.filter((it) => {
      const qty = Object.values(it.stock_by_location).reduce((a, b) => a + b, 0);
      return qty <= it.min_stock_alert;
    });
    const todayAtt = state.attendance.filter((a) => !a.deleted_at && a.date === today);
    const present = todayAtt.filter((a) => a.status === 'present').length;
    const half = todayAtt.filter((a) => a.status === 'half_day').length;
    const absent = todayAtt.filter((a) => a.status === 'absent').length;
    const unreadReminders = state.reminders.filter((r) => !r.deleted_at && !r.read);
    const upcomingDeliveries = state.bookings
      .filter((b) => !b.deleted_at && b.status === 'booked')
      .sort((a, b) => a.expected_delivery_date.localeCompare(b.expected_delivery_date));

    // 7-day trend
    const trend = Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(`${today}T12:00:00+05:30`);
      d.setDate(d.getDate() - (6 - idx));
      const iso = d.toISOString().slice(0, 10);
      const label = `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
      const sales = activeSales.filter((s) => s.date === iso).reduce((sum, s) => sum + s.total_paise, 0) / 100;
      const purchases = activePurchases.filter((p) => p.date === iso).reduce((sum, p) => sum + p.total_paise, 0) / 100;
      return { day: label, Sales: sales, Purchases: purchases };
    });

    // Stock value by location
    const locationStock = state.locations
      .filter((l) => !l.deleted_at)
      .map((l) => ({
        name: l.name,
        Value: Math.round(
          visibleItems.reduce((s, it) => s + (it.stock_by_location[l.id] || 0) * it.purchase_price_paise, 0) / 100
        )
      }));

    return {
      todaySales,
      todayPurchases,
      cashClosing,
      upiTotal,
      receivable,
      payable,
      stockValue,
      lowStockItems,
      present,
      half,
      absent,
      unreadReminders,
      upcomingDeliveries,
      trend,
      locationStock
    };
  }, [state, today, getOrCreateCashDay, canViewItem]);

  if (!hasPermission('dashboard', 'view')) {
    return (
      <div className="space-y-4">
        <BrandHeader />
        <Card>
          <CardContent className="p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-700">{t('auth.staffAccessNotice')}</p>
            {hasPermission('inventory', 'view') && (
              <Button onClick={() => navigate('/inventory')}>
                <Package className="h-4 w-4" />
                {t('nav.inventory')}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PwaInstallPrompt />
      <BrandHeader />

      {/* Big Quick Actions Bar (Mobile-friendly) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {hasPermission('sales', 'add') && (
          <Button size="lg" className="w-full" onClick={() => navigate('/sales/new')}>
            <PlusCircle className="h-5 w-5" />
            {t('nav.new_sale')}
          </Button>
        )}
        {hasPermission('inventory', 'view') && (
          <Button size="lg" variant="amber" className="w-full" onClick={() => navigate('/inventory')}>
            <Package className="h-5 w-5" />
            {t('inventory.addStock')}
          </Button>
        )}
        {hasPermission('ledger', 'view') && (
          <Button size="lg" variant="outline" className="w-full" onClick={() => navigate('/ledger')}>
            <BookOpen className="h-5 w-5" />
            {t('nav.ledger')}
          </Button>
        )}
        {hasPermission('inventory', 'view') && (
          <Button size="lg" variant="outline" className="w-full" onClick={() => navigate('/catalogue')}>
            <ImageIcon className="h-5 w-5" />
            {t('nav.catalogue')}
          </Button>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {hasPermission('sales', 'view') && (
          <StatCard label={t('dashboard.todaySales')} value={formatINR(metrics.todaySales)} icon={<Receipt className="h-5 w-5" />} tone="blue" onClick={() => navigate('/sales')} />
        )}
        {hasPermission('purchases', 'view') && (
          <StatCard label={t('dashboard.todayPurchases')} value={formatINR(metrics.todayPurchases)} icon={<ShoppingCart className="h-5 w-5" />} tone="indigo" onClick={() => navigate('/purchases')} />
        )}
        {hasPermission('cash_counter', 'view') && (
          <StatCard label={t('dashboard.cashBalance')} value={formatINR(metrics.cashClosing)} icon={<Banknote className="h-5 w-5" />} tone="emerald" onClick={() => navigate('/cash-counter')} />
        )}
        {hasPermission('upi', 'view') && (
          <StatCard label={t('dashboard.upiTotal')} value={formatINRCompact(metrics.upiTotal)} icon={<Landmark className="h-5 w-5" />} tone="blue" onClick={() => navigate('/upi')} />
        )}
        {hasPermission('ledger', 'view') && (
          <StatCard label={t('dashboard.totalReceivable')} value={formatINR(metrics.receivable)} icon={<ArrowDownLeft className="h-5 w-5" />} tone="emerald" onClick={() => navigate('/ledger')} />
        )}
        {hasPermission('ledger', 'view') && (
          <StatCard label={t('dashboard.totalPayable')} value={formatINR(metrics.payable)} icon={<ArrowUpRight className="h-5 w-5" />} tone="red" onClick={() => navigate('/ledger')} />
        )}
        <StatCard label={t('dashboard.stockValue')} value={formatINRCompact(metrics.stockValue)} icon={<Package className="h-5 w-5" />} tone="indigo" onClick={() => navigate('/inventory')} />
        <StatCard
          label={t('dashboard.lowStockAlerts')}
          value={String(metrics.lowStockItems.length)}
          subtext={metrics.lowStockItems.length > 0 ? 'Reorder needed' : 'All stocked'}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={metrics.lowStockItems.length > 0 ? 'amber' : 'emerald'}
          onClick={() => navigate('/inventory')}
        />
        {hasPermission('attendance', 'view') && (
          <StatCard
            label={t('dashboard.todayAttendance')}
            value={`${metrics.present} P / ${metrics.absent} A`}
            subtext={`${metrics.half} ${t('dashboard.halfDay')}`}
            icon={<CalendarCheck className="h-5 w-5" />}
            tone="emerald"
            onClick={() => navigate('/attendance')}
          />
        )}
        {hasPermission('reminders', 'view') && (
          <StatCard
            label={t('dashboard.todayReminders')}
            value={String(metrics.unreadReminders.length)}
            icon={<Bell className="h-5 w-5" />}
            tone="amber"
            onClick={() => navigate('/reminders')}
          />
        )}
        {hasPermission('bookings', 'view') && (
          <StatCard
            label={t('dashboard.upcomingDeliveries')}
            value={String(metrics.upcomingDeliveries.length)}
            icon={<Truck className="h-5 w-5" />}
            tone="blue"
            onClick={() => navigate('/bookings')}
          />
        )}
        {hasPermission('reports', 'view') && (
          <StatCard
            label={t('nav.daily_reports')}
            value="8:00 PM"
            subtext="IST Auto Summary"
            icon={<ClipboardList className="h-5 w-5" />}
            tone="slate"
            onClick={() => navigate('/daily-reports')}
          />
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {hasPermission('sales', 'view') && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>{t('dashboard.salesTrend')}</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" fontSize={12} />
                  <YAxis fontSize={11} />
                  <Tooltip formatter={(val: any) => `₹${Number(val).toLocaleString('en-IN')}`} />
                  <Bar dataKey="Sales" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Purchases" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.stockByLocation')}</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.locationStock} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" fontSize={11} />
                <YAxis type="category" dataKey="name" fontSize={12} width={84} />
                <Tooltip formatter={(val: any) => `₹${Number(val).toLocaleString('en-IN')}`} />
                <Bar dataKey="Value" fill="#059669" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Action Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              {t('dashboard.lowStockAlerts')}
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/inventory')}>
              {t('app.all')}
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {metrics.lowStockItems.length === 0 ? (
              <p className="text-sm text-slate-500">All items are above minimum stock alert levels.</p>
            ) : (
              metrics.lowStockItems.slice(0, 5).map((item) => {
                const total = Object.values(item.stock_by_location).reduce((a, b) => a + b, 0);
                return (
                  <div key={item.id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-600">Min Alert: {item.min_stock_alert} {item.unit}</p>
                    </div>
                    <Badge variant="danger">{total} {item.unit}</Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {hasPermission('bookings', 'view') && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-blue-800" />
                {t('dashboard.upcomingDeliveries')}
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate('/bookings')}>
                {t('app.all')}
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {metrics.upcomingDeliveries.length === 0 ? (
                <p className="text-sm text-slate-500">No pending deliveries scheduled.</p>
              ) : (
                metrics.upcomingDeliveries.slice(0, 5).map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{b.party_name}</p>
                      <p className="text-xs text-slate-600 truncate">{b.address}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <Badge variant="default">{formatDateDDMMYYYY(b.expected_delivery_date)}</Badge>
                      <p className="text-[11px] font-semibold text-slate-600 mt-0.5 tabular-nums">Bal: {formatINR(b.balance_paise)}</p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};
