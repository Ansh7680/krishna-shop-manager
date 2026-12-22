import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAppStore } from '@/store/AppStoreContext';
import { ModuleKey } from '@/types';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { InventoryPage } from '@/pages/InventoryPage';
import { CataloguePage } from '@/pages/CataloguePage';
import { PublicCataloguePage } from '@/pages/PublicCataloguePage';
import { StockTransferPage } from '@/pages/StockTransferPage';
import { SalesPage } from '@/pages/SalesPage';
import { NewSalePage } from '@/pages/NewSalePage';
import { PurchasesPage } from '@/pages/PurchasesPage';
import { ReturnsPage } from '@/pages/ReturnsPage';
import { BookingsPage } from '@/pages/BookingsPage';
import { LedgerPage } from '@/pages/LedgerPage';
import { EmployeesPage } from '@/pages/EmployeesPage';
import { AttendancePage } from '@/pages/AttendancePage';
import { AdvancesPage } from '@/pages/AdvancesPage';
import { PayslipsPage } from '@/pages/PayslipsPage';
import { CashCounterPage } from '@/pages/CashCounterPage';
import { TempMoneyPage } from '@/pages/TempMoneyPage';
import { AccountsUpiPage } from '@/pages/AccountsUpiPage';
import { RemindersPage } from '@/pages/RemindersPage';
import { DailyReportsPage } from '@/pages/DailyReportsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { GmailInboxPage } from '@/pages/GmailInboxPage';
import { RecycleBinPage } from '@/pages/RecycleBinPage';
import { ShopProfilePage } from '@/pages/ShopProfilePage';
import { UsersPermissionsPage } from '@/pages/UsersPermissionsPage';
import { DatabaseBackupPage } from '@/pages/DatabaseBackupPage';
import { AuditLogPage } from '@/pages/AuditLogPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { PartiesPage } from '@/pages/PartiesPage';
import { GstBillsPage } from '@/pages/GstBillsPage';
import { TransportPage } from '@/pages/TransportPage';
import { CategoriesPage } from '@/pages/CategoriesPage';
import { Card, CardContent } from '@/components/ui';

const Guard: React.FC<{ module?: ModuleKey; ownerOnly?: boolean; children: React.ReactNode }> = ({
  module,
  ownerOnly,
  children
}) => {
  const { isOwner, hasPermission } = useAppStore();
  if (ownerOnly && !isOwner) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm font-semibold text-red-700">
          Access restricted to Shop Owner only.
        </CardContent>
      </Card>
    );
  }
  if (module && !hasPermission(module, 'view')) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm font-semibold text-amber-800">
          You do not have permission to view this module. Ask the Owner to enable access in Users &amp; Access.
        </CardContent>
      </Card>
    );
  }
  return <>{children}</>;
};

const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAppStore();
  if (!currentUser) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/catalogue/:token" element={<PublicCataloguePage />} />

        {/* Protected app shell */}
        <Route
          path="/"
          element={
            <AuthGate>
              <AppShell />
            </AuthGate>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="inventory" element={<Guard module="inventory"><InventoryPage /></Guard>} />
          <Route path="categories" element={<Guard module="inventory"><CategoriesPage /></Guard>} />
          <Route path="catalogue" element={<Guard module="inventory"><CataloguePage /></Guard>} />
          <Route path="stock-transfer" element={<Guard module="stock_transfer"><StockTransferPage /></Guard>} />
          <Route path="transport" element={<Guard module="inventory"><TransportPage /></Guard>} />
          <Route path="parties" element={<Guard module="ledger"><PartiesPage /></Guard>} />
          <Route path="gst-bills" element={<Guard module="sales"><GstBillsPage /></Guard>} />
          <Route path="sales" element={<Guard module="sales"><SalesPage /></Guard>} />
          <Route path="sales/new" element={<Guard module="sales"><NewSalePage /></Guard>} />
          <Route path="purchases" element={<Guard module="purchases"><PurchasesPage /></Guard>} />
          <Route path="returns" element={<Guard module="returns"><ReturnsPage /></Guard>} />
          <Route path="bookings" element={<Guard module="bookings"><BookingsPage /></Guard>} />
          <Route path="ledger" element={<Guard module="ledger"><LedgerPage /></Guard>} />
          <Route path="employees" element={<Guard module="employees"><EmployeesPage /></Guard>} />
          <Route path="attendance" element={<Guard module="attendance"><AttendancePage /></Guard>} />
          <Route path="advances" element={<Guard module="advances"><AdvancesPage /></Guard>} />
          <Route path="payslips" element={<Guard module="payslips"><PayslipsPage /></Guard>} />
          <Route path="cash-counter" element={<Guard module="cash_counter"><CashCounterPage /></Guard>} />
          <Route path="temp-money" element={<Guard module="temp_money"><TempMoneyPage /></Guard>} />
          <Route path="upi" element={<Guard module="upi"><AccountsUpiPage /></Guard>} />
          <Route path="reminders" element={<Guard module="reminders"><RemindersPage /></Guard>} />
          <Route path="daily-reports" element={<Guard module="reports"><DailyReportsPage /></Guard>} />
          <Route path="reports" element={<Guard module="reports"><ReportsPage /></Guard>} />
          <Route path="gmail" element={<Guard ownerOnly><GmailInboxPage /></Guard>} />
          <Route path="recycle-bin" element={<Guard ownerOnly><RecycleBinPage /></Guard>} />
          <Route path="shop-profile" element={<Guard ownerOnly><ShopProfilePage /></Guard>} />
          <Route path="users" element={<Guard ownerOnly><UsersPermissionsPage /></Guard>} />
          <Route path="database-backup" element={<Guard ownerOnly><DatabaseBackupPage /></Guard>} />
          <Route path="audit-log" element={<Guard ownerOnly><AuditLogPage /></Guard>} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
