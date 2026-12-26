import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Account,
  AdvanceRecord,
  AttendanceStatus,
  AuditLogRecord,
  BackupRecord,
  BillLineItem,
  BillReturn,
  Booking,
  CashCounterDay,
  CashCounterEntry,
  CatalogueLink,
  DailyReport,
  Employee,
  Item,
  ItemCategory,
  LanguageCode,
  LedgerEntry,
  Location,
  ModuleKey,
  OfflineQueueItem,
  PERMISSION_RANK,
  Party,
  PaymentLinkRecord,
  PaymentMode,
  Payslip,
  PermissionAction,
  Profile,
  Purchase,
  ReminderTemplate,
  Sale,
  ShopProfile,
  ShopQrCode,
  StockMovement,
  StockMovementType,
  StockTransfer,
  TempMoney,
  TransportEntry,
  UpiTransaction
} from '@/types';
import { AppState, buildPermissions, createSeedState } from './seedData';
import {
  clearPersistedState,
  loadOfflineQueue,
  loadPersistedState,
  loadSavedUserId,
  saveLanguage,
  saveOfflineQueue,
  savePersistedState,
  saveUserId
} from '@/lib/storage';
import { calculateBillTotals, formatBillNumber, formatINR, todayIST } from '@/lib/format';
import { generateId, simpleHash } from '@/lib/utils';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  CloudSyncStatus,
  pullCloudState,
  pushCloudState,
  subscribeToCloudState
} from '@/lib/cloudSync';

export type SoftDeleteTable =
  | 'items'
  | 'parties'
  | 'sales'
  | 'purchases'
  | 'returns'
  | 'bookings'
  | 'ledgerEntries'
  | 'employees'
  | 'advances'
  | 'payslips'
  | 'tempMoney'
  | 'upiTransactions'
  | 'locations'
  | 'accounts'
  | 'transports';

interface ToastState {
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  state: AppState;
  currentUser: Profile | null;
  isOnline: boolean;
  isSupabaseLive: boolean;
  cloudSyncStatus: CloudSyncStatus;
  lastCloudSyncedAt: string | null;
  pendingSyncQueue: OfflineQueueItem[];
  toast: ToastState | null;
  clearToast: () => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;

  // Auth & RBAC
  loginAsUser: (userId: string) => void;
  loginWithCredentials: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerUserRequest: (data: { full_name: string; email: string; phone: string; password: string }) => { ok: boolean; error?: string };
  bootstrapOwnerPassword: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: () => Promise<void>;
  logout: () => void;
  isOwner: boolean;
  hasPermission: (module: ModuleKey, minAction?: PermissionAction) => boolean;
  canViewItem: (item: Item) => boolean;
  canViewOwnerContact: boolean;
  setLanguage: (lang: LanguageCode) => void;

  // Shop Profile & Settings
  updateShopProfile: (patch: Partial<ShopProfile>) => void;
  updateProfile: (userId: string, patch: Partial<Profile>) => void;
  createUser: (data: Omit<Profile, 'id' | 'created_at'>) => void;
  removeUser: (userId: string) => void;

  // Inventory
  addLocation: (data: { name: string; code: string; address: string }) => void;
  addCategory: (name: string, description?: string) => ItemCategory;
  updateCategory: (id: string, patch: Partial<ItemCategory>) => void;
  deleteCategory: (id: string) => void;
  addItem: (data: Omit<Item, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at' | 'stock_by_location'> & { initial_location_id?: string; stock_by_location?: Record<string, number> }) => Item;
  updateItem: (id: string, patch: Partial<Item>) => void;
  addStockMovement: (params: {
    item_id: string;
    location_id: string;
    movement_type: StockMovementType;
    quantity: number;
    reference_type?: string;
    reference_id?: string;
    reference_no?: string;
    note?: string;
  }) => void;
  transferStock: (params: {
    item_id: string;
    from_location_id: string;
    to_location_id: string;
    quantity: number;
    date: string;
    note?: string;
  }) => void;
  generateCatalogueLink: (title: string, showPrices: boolean) => CatalogueLink;
  toggleCatalogueLink: (id: string, patch: Partial<CatalogueLink>) => void;

  // Parties
  addParty: (data: Omit<Party, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>) => Party;
  updateParty: (id: string, patch: Partial<Party>) => void;

  // Shop Profile & QR Codes
  addQrCode: (qr: Omit<ShopQrCode, 'id'>) => ShopQrCode;
  deleteQrCode: (id: string) => void;

  // Transport
  addTransport: (data: Omit<TransportEntry, 'id' | 'transport_no' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>) => TransportEntry;
  updateTransport: (id: string, patch: Partial<TransportEntry>) => void;

  // Sales / Purchases / Returns / Bookings
  createSale: (params: {
    date: string;
    party_id: string;
    party_name: string;
    party_mobile?: string;
    party_address?: string;
    party_gst?: string;
    shop_name_used?: string;
    shop_gst_used?: string;
    qr_code_id?: string;
    qr_label?: string;
    qr_upi_id?: string;
    qr_image_url?: string;
    items: BillLineItem[];
    extra_discount_paise: number;
    weight_charge_paise?: number;
    wages_charge_paise?: number;
    payment_mode: PaymentMode;
    cash_amount_paise: number;
    online_amount_paise: number;
    account_id?: string;
    booking_id?: string;
    notes?: string;
    prior_advance_paise?: number;
  }) => Sale;
  updateSale: (id: string, patch: Partial<Sale>) => void;
  createPurchase: (params: {
    date: string;
    supplier_bill_no?: string;
    party_id: string;
    party_name: string;
    party_mobile?: string;
    party_address?: string;
    party_gst?: string;
    shop_name_used?: string;
    shop_gst_used?: string;
    qr_code_id?: string;
    qr_label?: string;
    qr_upi_id?: string;
    qr_image_url?: string;
    items: BillLineItem[];
    extra_discount_paise: number;
    weight_charge_paise?: number;
    wages_charge_paise?: number;
    payment_mode: PaymentMode;
    cash_amount_paise: number;
    online_amount_paise: number;
    account_id?: string;
    notes?: string;
  }) => Purchase;
  updatePurchase: (id: string, patch: Partial<Purchase>) => void;
  createReturn: (params: {
    return_type: 'sale_return' | 'purchase_return';
    original_bill_id?: string;
    original_bill_no?: string;
    party_id?: string;
    party_name?: string;
    party_mobile?: string;
    party_gst?: string;
    shop_name_used?: string;
    shop_gst_used?: string;
    date: string;
    items: BillLineItem[];
    extra_discount_paise?: number;
    weight_charge_paise?: number;
    wages_charge_paise?: number;
    reason: string;
  }) => BillReturn | null;
  updateReturn: (id: string, patch: Partial<BillReturn>) => void;
  createBooking: (params: {
    party_id: string;
    party_name: string;
    party_mobile: string;
    party_gst?: string;
    shop_name_used?: string;
    shop_gst_used?: string;
    qr_code_id?: string;
    qr_label?: string;
    qr_upi_id?: string;
    qr_image_url?: string;
    address: string;
    items: BillLineItem[];
    extra_discount_paise?: number;
    weight_charge_paise?: number;
    wages_charge_paise?: number;
    advance_paise: number;
    payment_mode: 'cash' | 'online' | 'split';
    cash_advance_paise: number;
    online_advance_paise: number;
    booking_date: string;
    expected_delivery_date: string;
    account_id?: string;
    notes?: string;
  }) => Booking;
  updateBooking: (id: string, patch: Partial<Booking>) => void;
  convertBookingToSale: (bookingId: string) => Sale | null;
  cancelBooking: (bookingId: string) => void;

  // Ledger & Report Editing
  updateLedgerEntry: (id: string, patch: Partial<LedgerEntry>) => void;
  updateUpiTransaction: (id: string, patch: Partial<UpiTransaction>) => void;
  updatePayslip: (id: string, patch: Partial<Payslip>) => void;
  updateCashDay: (date: string, patch: Partial<CashCounterDay>) => void;

  // Ledger
  addLedgerEntry: (data: Omit<LedgerEntry, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at' | 'paid_paise' | 'balance_paise' | 'status' | 'payments'>) => LedgerEntry;
  recordLedgerPayment: (params: {
    ledger_entry_id: string;
    amount_paise: number;
    date: string;
    mode: 'cash' | 'upi' | 'bank';
    account_id?: string;
    note?: string;
  }) => void;

  // Wages
  addEmployee: (data: Omit<Employee, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>) => void;
  updateEmployee: (id: string, patch: Partial<Employee>) => void;
  setAttendance: (employee_id: string, date: string, status: AttendanceStatus, overtime_hours?: number) => void;
  markAllPresent: (date: string) => void;
  addAdvance: (data: Omit<AdvanceRecord, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at' | 'remaining_paise' | 'settled'>) => void;
  generatePayslip: (employeeId: string, month: string) => Payslip | null;
  markPayslipPaid: (payslipId: string, mode: 'cash' | 'upi' | 'bank', accountId?: string) => void;

  // Cash Counter & Temp Money & UPI
  getOrCreateCashDay: (date: string) => CashCounterDay;
  addCashEntry: (date: string, entry: Omit<CashCounterEntry, 'id' | 'created_at' | 'created_by'>) => { ok: boolean; error?: string };
  toggleCashDayLock: (date: string, locked: boolean) => void;
  addTempMoney: (data: Omit<TempMoney, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at' | 'returned_paise' | 'balance_paise' | 'status' | 'returns'>) => void;
  recordTempMoneyReturn: (id: string, amount_paise: number, date: string, note?: string) => void;
  addAccount: (data: Omit<Account, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>) => void;
  addUpiTransaction: (data: Omit<UpiTransaction, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>) => boolean;
  importUpiTransactions: (rows: Array<Omit<UpiTransaction, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>>) => { imported: number; skipped: number };

  // Payment Links
  createPaymentLink: (params: {
    target_type: 'sale' | 'ledger' | 'booking';
    target_id: string;
    target_ref: string;
    party_name: string;
    party_mobile?: string;
    amount_paise: number;
  }) => PaymentLinkRecord;
  simulatePaymentWebhookPaid: (paymentLinkId: string) => void;

  // Reminders & Daily Reports & Gmail
  updateReminderTemplate: (id: string, patch: Partial<ReminderTemplate>) => void;
  markReminderRead: (id: string) => void;
  markAllRemindersRead: () => void;
  generateDailyReport: (date?: string) => DailyReport;
  setGmailConnected: (connected: boolean) => void;

  // Safety, Recycle Bin, Backup
  softDelete: (table: SoftDeleteTable, id: string, label: string) => void;
  restoreRecord: (table: SoftDeleteTable, id: string) => void;
  permanentDelete: (table: SoftDeleteTable, id: string, password: string) => { ok: boolean; error?: string };
  logBackup: (sizeBytes: number, trigger: 'manual' | 'scheduled') => BackupRecord;
  syncPendingQueue: () => void;
  resetDemoData: () => void;
}

const AppStoreContext = createContext<AppContextValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { i18n } = useTranslation();
  const [state, setState] = useState<AppState>(() => {
    const seed = createSeedState();
    const loaded = loadPersistedState<Partial<AppState>>(seed);
    return {
      ...seed,
      ...loaded,
      transports: Array.isArray(loaded.transports) ? loaded.transports : seed.transports,
      shopProfile: {
        ...seed.shopProfile,
        ...(loaded.shopProfile || {}),
        qr_codes: Array.isArray(loaded.shopProfile?.qr_codes) && loaded.shopProfile.qr_codes.length > 0
          ? loaded.shopProfile.qr_codes
          : seed.shopProfile.qr_codes
      }
    };
  });
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => loadSavedUserId() || 'user-owner-1');
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [pendingSyncQueue, setPendingSyncQueue] = useState<OfflineQueueItem[]>(() => loadOfflineQueue());
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>(
    isSupabaseConfigured ? 'connecting' : 'local'
  );
  const [lastCloudSyncedAt, setLastCloudSyncedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const cloudVersionRef = useRef<number>(1);
  const cloudReadyRef = useRef<boolean>(false);
  const skipNextPushRef = useRef<boolean>(false);
  const pushTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef<AppState>(state);
  latestStateRef.current = state;

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist state on change (local immediately + Supabase Cloud debounced)
  useEffect(() => {
    savePersistedState(state);
    if (!isSupabaseConfigured || !supabase || !cloudReadyRef.current) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    if (!isOnline) {
      setCloudSyncStatus('offline');
      return;
    }
    if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    setCloudSyncStatus('syncing');
    pushTimerRef.current = window.setTimeout(() => {
      const nextVersion = cloudVersionRef.current + 1;
      pushCloudState(state, currentUserId || 'shop', nextVersion)
        .then((res) => {
          if (res) {
            cloudVersionRef.current = res.version;
            setLastCloudSyncedAt(res.updated_at);
          }
          setCloudSyncStatus('synced');
        })
        .catch(() => {
          setCloudSyncStatus('error');
        });
    }, 800);
    return () => {
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    };
  }, [state, isOnline, currentUserId]);

  // Initial pull from Supabase Cloud + Realtime live sync across devices
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let active = true;
    const seed = createSeedState();

    const mergeLoadedState = (remote: Partial<AppState>): AppState => ({
      ...seed,
      ...remote,
      transports: Array.isArray(remote.transports) ? remote.transports : seed.transports,
      shopProfile: {
        ...seed.shopProfile,
        ...(remote.shopProfile || {}),
        qr_codes: Array.isArray(remote.shopProfile?.qr_codes) && remote.shopProfile.qr_codes.length > 0
          ? remote.shopProfile.qr_codes
          : seed.shopProfile.qr_codes
      }
    });

    (async () => {
      try {
        setCloudSyncStatus('connecting');
        const snap = await pullCloudState<Partial<AppState>>();
        if (!active) return;
        if (snap && snap.state_data && Object.keys(snap.state_data).length > 0) {
          cloudVersionRef.current = snap.version || 1;
          setLastCloudSyncedAt(snap.updated_at);
          skipNextPushRef.current = true;
          setState(mergeLoadedState(snap.state_data));
          setCloudSyncStatus('synced');
        } else {
          // First time: seed Supabase Cloud with current local/default shop state
          const pushed = await pushCloudState(latestStateRef.current, 'initial-seed', 1);
          if (!active) return;
          if (pushed) {
            cloudVersionRef.current = pushed.version;
            setLastCloudSyncedAt(pushed.updated_at);
          }
          setCloudSyncStatus('synced');
        }
        cloudReadyRef.current = true;
      } catch {
        if (!active) return;
        cloudReadyRef.current = true;
        setCloudSyncStatus(isOnline ? 'error' : 'offline');
      }
    })();

    const unsubscribe = subscribeToCloudState<Partial<AppState>>((snap) => {
      if (!active) return;
      if ((snap.version || 0) <= cloudVersionRef.current) return;
      cloudVersionRef.current = snap.version;
      setLastCloudSyncedAt(snap.updated_at);
      skipNextPushRef.current = true;
      setState(mergeLoadedState(snap.state_data));
      setCloudSyncStatus('synced');
    });

    return () => {
      active = false;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    saveOfflineQueue(pendingSyncQueue);
  }, [pendingSyncQueue]);

  // Track online/offline status
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      notify('Back online', 'info');
    };
    const onOffline = () => {
      setIsOnline(false);
      notify('Offline mode — changes will be queued safely', 'info');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [notify]);

  const currentUser = useMemo(
    () => state.profiles.find((p) => p.id === currentUserId && p.active) || null,
    [state.profiles, currentUserId]
  );

  // Sync user's saved language preference
  useEffect(() => {
    if (currentUser?.language && i18n.language !== currentUser.language) {
      i18n.changeLanguage(currentUser.language);
      saveLanguage(currentUser.language);
    }
  }, [currentUser?.language, i18n]);

  const enqueueIfOffline = useCallback(
    (action: string, payload: any) => {
      if (!isOnline) {
        setPendingSyncQueue((prev) => [
          ...prev,
          { id: generateId('sync'), action, payload, created_at: new Date().toISOString(), retries: 0 }
        ]);
      }
    },
    [isOnline]
  );

  const appendAudit = useCallback(
    (prev: AppState, action: AuditLogRecord['action'], module: string, record_id?: string, record_label?: string, old_value?: any, new_value?: any): AuditLogRecord[] => {
      const entry: AuditLogRecord = {
        id: generateId('al'),
        user_id: currentUser?.id || 'system',
        user_email: currentUser?.email || 'system',
        action,
        module,
        record_id,
        record_label,
        old_value,
        new_value,
        timestamp: new Date().toISOString()
      };
      return [entry, ...prev.auditLog].slice(0, 500);
    },
    [currentUser]
  );

  const isOwner = currentUser?.role === 'owner';

  const hasPermission = useCallback(
    (module: ModuleKey, minAction: PermissionAction = 'view'): boolean => {
      if (!currentUser) return false;
      if (currentUser.role === 'owner') return true;
      const userLevel = PERMISSION_RANK[currentUser.permissions[module] || 'none'];
      return userLevel >= PERMISSION_RANK[minAction];
    },
    [currentUser]
  );

  const canViewItem = useCallback(
    (item: Item): boolean => {
      if (!currentUser) return false;
      if (currentUser.role === 'owner') return true;
      if (currentUser.allowed_item_ids && currentUser.allowed_item_ids.length > 0) {
        if (!currentUser.allowed_item_ids.includes(item.id)) return false;
      }
      if (currentUser.allowed_category_ids && currentUser.allowed_category_ids.length > 0) {
        if (!currentUser.allowed_category_ids.includes(item.category_id)) return false;
      }
      return true;
    },
    [currentUser]
  );

  const canViewOwnerContact = Boolean(currentUser && (currentUser.role === 'owner' || currentUser.can_view_owner_contact));

  const logout = useCallback(() => {
    setCurrentUserId(null);
    saveUserId(null);
    if (supabase) supabase.auth.signOut().catch(() => {});
  }, []);

  // Idle session timeout (default 30 mins)
  useEffect(() => {
    if (!currentUser) return;
    const timeoutMs = Math.max(5, state.shopProfile.session_timeout_minutes || 30) * 60 * 1000;
    const reset = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        notify('Session timed out due to inactivity.', 'info');
        logout();
      }, timeoutMs);
    };
    const events = ['mousemove', 'keydown', 'click', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [currentUser, state.shopProfile.session_timeout_minutes, logout, notify]);

  const loginAsUser = useCallback(
    (userId: string) => {
      const profile = state.profiles.find((p) => p.id === userId && p.active);
      if (!profile) return;
      setCurrentUserId(profile.id);
      saveUserId(profile.id);
      i18n.changeLanguage(profile.language);
      saveLanguage(profile.language);
      setState((prev) => ({
        ...prev,
        loginHistory: [
          {
            id: generateId('lh'),
            user_id: profile.id,
            email: profile.email,
            role: profile.role,
            timestamp: new Date().toISOString(),
            device: navigator.userAgent.slice(0, 64),
            status: 'success' as const
          },
          ...prev.loginHistory
        ].slice(0, 200)
      }));
    },
    [state.profiles, i18n]
  );

  const loginWithCredentials = useCallback(
    async (email: string, password: string) => {
      if (isSupabaseConfigured && supabase) {
        try {
          const { data, error } = await supabase.auth.signInWithPassword({ email, password });
          if (!error && data.user) {
            const matched = state.profiles.find((p) => p.email.toLowerCase() === email.toLowerCase());
            if (matched) loginAsUser(matched.id);
            else loginAsUser(state.profiles[0].id);
            return { ok: true };
          }
        } catch {
          // fall through to approved shop profile password check
        }
      }
      const user = state.profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
      if (!user) return { ok: false, error: 'Account not found. Please Sign Up / Request Access first.' };
      if (!user.active || user.pending_approval) {
        return { ok: false, error: 'Your account is waiting for Owner approval in Users & Access.' };
      }
      if (user.password) {
        if (password !== user.password) {
          return { ok: false, error: 'Incorrect password. Contact the Owner if you forgot it.' };
        }
      } else if (password.length < 4) {
        return { ok: false, error: 'Password must be at least 4 characters.' };
      }
      loginAsUser(user.id);
      return { ok: true };
    },
    [state.profiles, loginAsUser]
  );

  const registerUserRequest = useCallback(
    (data: { full_name: string; email: string; phone: string; password: string }) => {
      const email = data.email.trim().toLowerCase();
      if (!email || !data.full_name.trim()) return { ok: false, error: 'Name and email are required.' };
      if (data.password.length < 4) return { ok: false, error: 'Password must be at least 4 characters.' };
      const existing = state.profiles.find((p) => p.email.toLowerCase() === email);
      if (existing) {
        if (existing.pending_approval && !existing.active) {
          return {
            ok: false,
            error: 'Access request already sent once! The Owner has been notified and will approve your account.'
          };
        }
        return { ok: false, error: 'Your account is already approved! Please use the Login tab.' };
      }
      const now = new Date().toISOString();
      const userId = generateId('user');
      const newProfile: Profile = {
        id: userId,
        email,
        full_name: data.full_name.trim(),
        phone: data.phone.trim(),
        role: 'staff',
        password: data.password,
        pending_approval: true,
        language: 'en',
        active: false, // Owner approves ONCE in Users & Access
        can_view_owner_contact: false,
        permissions: buildPermissions('staff'),
        allowed_item_ids: [],
        allowed_category_ids: null,
        session_timeout_minutes: 30,
        created_at: now
      };
      const approvalReminder = {
        id: generateId('rem'),
        type: 'pending_payment' as const,
        title: `Approval Required: ${newProfile.full_name} requested access`,
        message: `${newProfile.full_name} (${newProfile.email}${newProfile.phone ? `, ${newProfile.phone}` : ''}) requested one-time access approval.`,
        due_date: todayIST(),
        party_name: newProfile.full_name,
        party_mobile: newProfile.phone || undefined,
        reference_id: userId,
        read: false,
        created_at: now,
        created_by: userId,
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => ({
        ...prev,
        profiles: [...prev.profiles, newProfile],
        reminders: [approvalReminder, ...prev.reminders],
        auditLog: appendAudit(prev, 'create', 'users', newProfile.id, `One-time access requested: ${newProfile.email}`)
      }));
      notify('One-time request sent! Owner has been notified for approval.', 'info');
      return { ok: true };
    },
    [appendAudit, notify, state.profiles]
  );

  const bootstrapOwnerPassword = useCallback(
    async (email: string, password: string) => {
      if (email.trim().toLowerCase() !== 'anshmistry10608@gmail.com') {
        return { ok: false, error: 'Initial owner setup is restricted to anshmistry10608@gmail.com' };
      }
      if (password.length < 6) return { ok: false, error: 'Choose a password with at least 6 characters.' };
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) return { ok: false, error: error.message };
      }
      setState((prev) => ({
        ...prev,
        ownerPasswordHash: password,
        auditLog: appendAudit(prev, 'update', 'users', 'user-owner-1', 'Owner password configured')
      }));
      loginAsUser('user-owner-1');
      return { ok: true };
    },
    [appendAudit, loginAsUser]
  );

  const loginWithGoogle = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    } else {
      notify('Google OAuth requires Supabase credentials. Signing in as Owner in Demo Mode.', 'info');
      loginAsUser('user-owner-1');
    }
  }, [loginAsUser, notify]);

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      i18n.changeLanguage(lang);
      saveLanguage(lang);
      if (currentUser) {
        setState((prev) => ({
          ...prev,
          profiles: prev.profiles.map((p) => (p.id === currentUser.id ? { ...p, language: lang } : p))
        }));
      }
    },
    [currentUser, i18n]
  );

  const updateShopProfile = useCallback(
    (patch: Partial<ShopProfile>) => {
      setState((prev) => ({
        ...prev,
        shopProfile: { ...prev.shopProfile, ...patch, updated_at: new Date().toISOString() },
        auditLog: appendAudit(prev, 'update', 'shop_profile', prev.shopProfile.id, 'Shop Profile', undefined, patch)
      }));
      notify('Shop profile updated');
    },
    [appendAudit, notify]
  );

  const updateProfile = useCallback(
    (userId: string, patch: Partial<Profile>) => {
      setState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === userId ? { ...p, ...patch } : p)),
        auditLog: appendAudit(prev, 'permission_change', 'users', userId, 'Updated user permissions')
      }));
      notify('User access updated');
    },
    [appendAudit, notify]
  );

  const createUser = useCallback(
    (data: Omit<Profile, 'id' | 'created_at'>) => {
      const profile: Profile = { ...data, id: generateId('user'), created_at: new Date().toISOString() };
      setState((prev) => ({
        ...prev,
        profiles: [...prev.profiles, profile],
        auditLog: appendAudit(prev, 'create', 'users', profile.id, profile.email)
      }));
      notify(`User ${profile.full_name} added`);
    },
    [appendAudit, notify]
  );

  const removeUser = useCallback(
    (userId: string) => {
      setState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === userId && p.role !== 'owner' ? { ...p, active: false } : p)),
        auditLog: appendAudit(prev, 'soft_delete', 'users', userId, 'Deactivated user')
      }));
      notify('User deactivated');
    },
    [appendAudit, notify]
  );

  // Inventory helpers
  const applyMovementToState = (
    prev: AppState,
    params: {
      item_id: string;
      location_id: string;
      movement_type: StockMovementType;
      quantity: number;
      reference_type?: string;
      reference_id?: string;
      reference_no?: string;
      note?: string;
    },
    actorId: string
  ): { items: Item[]; stockMovements: StockMovement[] } => {
    const now = new Date().toISOString();
    const mv: StockMovement = {
      id: generateId('sm'),
      item_id: params.item_id,
      location_id: params.location_id,
      movement_type: params.movement_type,
      quantity: params.quantity,
      reference_type: params.reference_type,
      reference_id: params.reference_id,
      reference_no: params.reference_no,
      note: params.note,
      created_at: now,
      created_by: actorId,
      updated_at: now,
      deleted_at: null
    };
    const items = prev.items.map((item) => {
      if (item.id !== params.item_id) return item;
      const cur = item.stock_by_location[params.location_id] || 0;
      return {
        ...item,
        stock_by_location: {
          ...item.stock_by_location,
          [params.location_id]: Math.max(0, Number((cur + params.quantity).toFixed(3)))
        },
        updated_at: now
      };
    });
    return { items, stockMovements: [mv, ...prev.stockMovements] };
  };

  const addLocation = useCallback(
    (data: { name: string; code: string; address: string }) => {
      const now = new Date().toISOString();
      const loc: Location = {
        id: generateId('loc'),
        name: data.name,
        code: data.code.toUpperCase(),
        address: data.address,
        is_default: false,
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => ({ ...prev, locations: [...prev.locations, loc] }));
      notify(`Warehouse "${loc.name}" added`);
    },
    [currentUser, notify]
  );

  const addCategory = useCallback(
    (name: string, description = ''): ItemCategory => {
      const now = new Date().toISOString();
      const cat: ItemCategory = {
        id: generateId('cat'),
        name: name.trim(),
        description: description.trim() || undefined,
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => ({ ...prev, categories: [...prev.categories, cat] }));
      notify(`Category "${cat.name}" added`);
      return cat;
    },
    [currentUser, notify]
  );

  const updateCategory = useCallback(
    (id: string, patch: Partial<ItemCategory>) => {
      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === id ? { ...c, ...patch, updated_at: new Date().toISOString() } : c))
      }));
      notify('Category updated');
    },
    [notify]
  );

  const deleteCategory = useCallback(
    (id: string) => {
      const inUse = state.items.some((i) => !i.deleted_at && i.category_id === id);
      if (inUse) {
        notify('Move or delete items in this category first before deleting it.', 'error');
        return;
      }
      setState((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id)
      }));
      notify('Category deleted');
    },
    [notify, state.items]
  );

  const addItem = useCallback(
    (data: Omit<Item, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at' | 'stock_by_location'> & { initial_location_id?: string; stock_by_location?: Record<string, number> }): Item => {
      const now = new Date().toISOString();
      const { initial_location_id, stock_by_location: suppliedMap, ...rest } = data;
      const locMap: Record<string, number> =
        suppliedMap && Object.keys(suppliedMap).length > 0
          ? { ...suppliedMap }
          : initial_location_id
          ? { [initial_location_id]: data.opening_stock }
          : {};
      const totalOpening = Object.values(locMap).reduce((s, v) => s + (Number(v) || 0), 0);
      const item: Item = {
        ...rest,
        opening_stock: totalOpening || data.opening_stock,
        id: generateId('item'),
        stock_by_location: locMap,
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
      const openingMvs: StockMovement[] = Object.entries(locMap)
        .filter(([, q]) => Number(q) > 0)
        .map(([locId, q]) => ({
          id: generateId('sm'),
          item_id: item.id,
          location_id: locId,
          movement_type: 'opening',
          quantity: Number(q),
          reference_no: 'OPEN',
          note: 'Opening stock',
          created_at: now,
          created_by: currentUser?.id || 'system',
          updated_at: now,
          deleted_at: null
        }));
      setState((prev) => ({
        ...prev,
        items: [item, ...prev.items],
        stockMovements: [...openingMvs, ...prev.stockMovements],
        auditLog: appendAudit(prev, 'create', 'inventory', item.id, item.name)
      }));
      notify(`Item "${item.name}" added`);
      return item;
    },
    [appendAudit, currentUser, notify]
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<Item>) => {
      setState((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === id ? { ...it, ...patch, updated_at: new Date().toISOString() } : it)),
        auditLog: appendAudit(prev, 'update', 'inventory', id, patch.name || id)
      }));
      notify('Item updated');
    },
    [appendAudit, notify]
  );

  const addStockMovement = useCallback(
    (params: {
      item_id: string;
      location_id: string;
      movement_type: StockMovementType;
      quantity: number;
      reference_type?: string;
      reference_id?: string;
      reference_no?: string;
      note?: string;
    }) => {
      setState((prev) => {
        const res = applyMovementToState(prev, params, currentUser?.id || 'system');
        return {
          ...prev,
          items: res.items,
          stockMovements: res.stockMovements,
          auditLog: appendAudit(prev, 'update', 'inventory', params.item_id, `Stock ${params.movement_type} (${params.quantity})`)
        };
      });
      enqueueIfOffline('stock_movement', params);
      notify('Stock movement recorded');
    },
    [appendAudit, currentUser, enqueueIfOffline, notify]
  );

  const transferStock = useCallback(
    (params: { item_id: string; from_location_id: string; to_location_id: string; quantity: number; date: string; note?: string }) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const seq = prev.stockTransfers.length + 1;
        const transfer_no = formatBillNumber('TR', params.date, seq);
        const tr: StockTransfer = {
          id: generateId('tr'),
          transfer_no,
          ...params,
          created_at: now,
          created_by: currentUser?.id || 'system',
          updated_at: now,
          deleted_at: null
        };
        const outRes = applyMovementToState(
          prev,
          {
            item_id: params.item_id,
            location_id: params.from_location_id,
            movement_type: 'transfer_out',
            quantity: -Math.abs(params.quantity),
            reference_type: 'transfer',
            reference_id: tr.id,
            reference_no: transfer_no,
            note: params.note
          },
          currentUser?.id || 'system'
        );
        const inRes = applyMovementToState(
          { ...prev, items: outRes.items, stockMovements: outRes.stockMovements },
          {
            item_id: params.item_id,
            location_id: params.to_location_id,
            movement_type: 'transfer_in',
            quantity: Math.abs(params.quantity),
            reference_type: 'transfer',
            reference_id: tr.id,
            reference_no: transfer_no,
            note: params.note
          },
          currentUser?.id || 'system'
        );
        return {
          ...prev,
          items: inRes.items,
          stockMovements: inRes.stockMovements,
          stockTransfers: [tr, ...prev.stockTransfers],
          auditLog: appendAudit(prev, 'create', 'stock_transfer', tr.id, transfer_no)
        };
      });
      notify('Stock transferred successfully');
    },
    [appendAudit, currentUser, notify]
  );

  const generateCatalogueLink = useCallback(
    (title: string, showPrices: boolean): CatalogueLink => {
      const now = new Date().toISOString();
      const token = `kt-${Math.random().toString(36).slice(2, 10)}`;
      const link: CatalogueLink = {
        id: generateId('catl'),
        token,
        title: title || 'Krishna Traders Catalogue',
        show_prices: showPrices,
        active: true,
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => ({ ...prev, catalogueLinks: [link, ...prev.catalogueLinks] }));
      notify('Public catalogue link generated');
      return link;
    },
    [currentUser, notify]
  );

  const toggleCatalogueLink = useCallback((id: string, patch: Partial<CatalogueLink>) => {
    setState((prev) => ({
      ...prev,
      catalogueLinks: prev.catalogueLinks.map((l) => (l.id === id ? { ...l, ...patch, updated_at: new Date().toISOString() } : l))
    }));
  }, []);

  const addParty = useCallback(
    (data: Omit<Party, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>): Party => {
      const now = new Date().toISOString();
      const party: Party = { ...data, id: generateId('party'), created_at: now, created_by: currentUser?.id || 'system', updated_at: now, deleted_at: null };
      setState((prev) => ({ ...prev, parties: [party, ...prev.parties] }));
      notify(`Party "${party.name}" saved`);
      return party;
    },
    [currentUser, notify]
  );

  const updateParty = useCallback(
    (id: string, patch: Partial<Party>) => {
      setState((prev) => ({
        ...prev,
        parties: prev.parties.map((p) => (p.id === id ? { ...p, ...patch, updated_at: new Date().toISOString() } : p)),
        auditLog: appendAudit(prev, 'update', 'parties', id, patch.name || id)
      }));
      notify('Party updated');
    },
    [appendAudit, notify]
  );

  // Cash Counter helper (mutates copy)
  const postCashEntryToState = (prev: AppState, date: string, entry: Omit<CashCounterEntry, 'id' | 'created_at' | 'created_by'>, actorId: string): CashCounterDay[] => {
    const now = new Date().toISOString();
    const existing = prev.cashCounterDays.find((d) => d.date === date);
    const fullEntry: CashCounterEntry = { ...entry, id: generateId('ce'), created_at: now, created_by: actorId };
    if (existing) {
      if (existing.locked) return prev.cashCounterDays;
      const entries = [...existing.entries, fullEntry];
      const cash_in_paise = entries.filter((e) => e.direction === 'in').reduce((s, e) => s + e.amount_paise, 0);
      const cash_out_paise = entries.filter((e) => e.direction === 'out').reduce((s, e) => s + e.amount_paise, 0);
      const updated: CashCounterDay = {
        ...existing,
        entries,
        cash_in_paise,
        cash_out_paise,
        closing_balance_paise: existing.opening_balance_paise + cash_in_paise - cash_out_paise,
        updated_at: now
      };
      return prev.cashCounterDays.map((d) => (d.date === date ? updated : d));
    }
    const prevDays = [...prev.cashCounterDays].filter((d) => d.date < date).sort((a, b) => b.date.localeCompare(a.date));
    const opening = prevDays[0]?.closing_balance_paise || 0;
    const cash_in_paise = fullEntry.direction === 'in' ? fullEntry.amount_paise : 0;
    const cash_out_paise = fullEntry.direction === 'out' ? fullEntry.amount_paise : 0;
    const day: CashCounterDay = {
      id: generateId('cash'),
      date,
      opening_balance_paise: opening,
      cash_in_paise,
      cash_out_paise,
      closing_balance_paise: opening + cash_in_paise - cash_out_paise,
      locked: false,
      entries: [fullEntry],
      created_at: now,
      created_by: actorId,
      updated_at: now,
      deleted_at: null
    };
    return [...prev.cashCounterDays, day].sort((a, b) => b.date.localeCompare(a.date));
  };

  const addQrCode = useCallback(
    (qr: Omit<ShopQrCode, 'id'>): ShopQrCode => {
      const created: ShopQrCode = { ...qr, id: generateId('qr') };
      setState((prev) => {
        const list = prev.shopProfile.qr_codes || [];
        return {
          ...prev,
          shopProfile: {
            ...prev.shopProfile,
            qr_codes: created.is_default
              ? [...list.map((q) => ({ ...q, is_default: false })), created]
              : [...list, created],
            updated_at: new Date().toISOString()
          }
        };
      });
      notify(`QR Code "${created.label}" saved`);
      return created;
    },
    [notify]
  );

  const deleteQrCode = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        shopProfile: {
          ...prev.shopProfile,
          qr_codes: (prev.shopProfile.qr_codes || []).filter((q) => q.id !== id),
          updated_at: new Date().toISOString()
        }
      }));
      notify('QR Code removed');
    },
    [notify]
  );

  const addTransport = useCallback(
    (data: Omit<TransportEntry, 'id' | 'transport_no' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>): TransportEntry => {
      const now = new Date().toISOString();
      const entry: TransportEntry = {
        ...data,
        id: generateId('trp'),
        transport_no: formatBillNumber('TRP', data.date, state.transports.length + 1),
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => ({
        ...prev,
        transports: [entry, ...prev.transports],
        auditLog: appendAudit(prev, 'create', 'transport', entry.id, `${entry.vehicle_number} (${entry.transport_no})`)
      }));
      notify(`Transport ${entry.transport_no} saved (${entry.vehicle_number})`);
      return entry;
    },
    [appendAudit, currentUser, notify, state.transports.length]
  );

  const updateTransport = useCallback(
    (id: string, patch: Partial<TransportEntry>) => {
      setState((prev) => ({
        ...prev,
        transports: prev.transports.map((tr) =>
          tr.id === id ? { ...tr, ...patch, updated_at: new Date().toISOString() } : tr
        ),
        auditLog: appendAudit(prev, 'update', 'transport', id, patch.vehicle_number || id)
      }));
      notify('Transport record updated');
    },
    [appendAudit, notify]
  );

  const createSale = useCallback(
    (params: {
      date: string;
      party_id: string;
      party_name: string;
      party_mobile?: string;
      party_address?: string;
      party_gst?: string;
      shop_name_used?: string;
      shop_gst_used?: string;
      qr_code_id?: string;
      qr_label?: string;
      qr_upi_id?: string;
      qr_image_url?: string;
      items: BillLineItem[];
      extra_discount_paise: number;
      weight_charge_paise?: number;
      wages_charge_paise?: number;
      payment_mode: PaymentMode;
      cash_amount_paise: number;
      online_amount_paise: number;
      account_id?: string;
      booking_id?: string;
      notes?: string;
      prior_advance_paise?: number;
    }): Sale => {
      const now = new Date().toISOString();
      const actorId = currentUser?.id || 'system';
      const totals = calculateBillTotals(
        params.items,
        params.extra_discount_paise,
        params.weight_charge_paise || 0,
        params.wages_charge_paise || 0
      );
      const priorAdv = params.prior_advance_paise || 0;
      const netDueAfterAdv = Math.max(0, totals.total_paise - priorAdv);
      let cash_amount_paise = 0;
      let online_amount_paise = 0;
      if (params.payment_mode === 'cash') cash_amount_paise = netDueAfterAdv;
      else if (params.payment_mode === 'online') online_amount_paise = netDueAfterAdv;
      else if (params.payment_mode === 'split') {
        cash_amount_paise = Math.max(0, params.cash_amount_paise);
        online_amount_paise = Math.max(0, params.online_amount_paise);
      }
      const paid_paise = Math.min(totals.total_paise, priorAdv + cash_amount_paise + online_amount_paise);
      const credit_amount_paise = Math.max(0, totals.total_paise - paid_paise);

      const seq = state.sales.length + 1;
      const bill_no = formatBillNumber(state.shopProfile.bill_prefix || 'KT', params.date, seq);
      const sale: Sale = {
        id: generateId('sale'),
        bill_no,
        date: params.date,
        party_id: params.party_id,
        party_name: params.party_name,
        party_mobile: params.party_mobile,
        party_address: params.party_address,
        party_gst: params.party_gst,
        shop_name_used: params.shop_name_used,
        shop_gst_used: params.shop_gst_used,
        qr_code_id: params.qr_code_id,
        qr_label: params.qr_label,
        qr_upi_id: params.qr_upi_id,
        qr_image_url: params.qr_image_url,
        items: params.items,
        ...totals,
        payment_mode: params.payment_mode,
        cash_amount_paise,
        online_amount_paise,
        credit_amount_paise,
        paid_paise,
        balance_paise: credit_amount_paise,
        account_id: params.account_id,
        booking_id: params.booking_id,
        notes: params.notes,
        created_at: now,
        created_by: actorId,
        updated_at: now,
        deleted_at: null
      };

      setState((prev) => {
        let items = prev.items;
        let stockMovements = prev.stockMovements;
        params.items.forEach((line) => {
          const mvRes = applyMovementToState(
            { ...prev, items, stockMovements },
            {
              item_id: line.item_id,
              location_id: line.location_id,
              movement_type: 'sale',
              quantity: -Math.abs(line.quantity),
              reference_type: 'sale',
              reference_id: sale.id,
              reference_no: bill_no,
              note: `Sale to ${params.party_name}`
            },
            actorId
          );
          items = mvRes.items;
          stockMovements = mvRes.stockMovements;
        });

        let cashCounterDays = prev.cashCounterDays;
        if (cash_amount_paise > 0) {
          cashCounterDays = postCashEntryToState(
            { ...prev, cashCounterDays },
            params.date,
            { direction: 'in', amount_paise: cash_amount_paise, category: 'sale', description: `Sale ${bill_no} (${params.party_name})`, reference_no: bill_no },
            actorId
          );
        }

        let upiTransactions = prev.upiTransactions;
        if (online_amount_paise > 0) {
          const defaultAcc = prev.accounts.find((a) => a.id === params.account_id) || prev.accounts.find((a) => a.account_type === 'upi' && a.is_default) || prev.accounts[0];
          const tx: UpiTransaction = {
            id: generateId('upi'),
            account_id: defaultAcc?.id || 'acc-upi-1',
            date: params.date,
            direction: 'in',
            amount_paise: online_amount_paise,
            person_name: params.party_name,
            description: `Online payment for ${bill_no}`,
            source: 'sale',
            reference_no: bill_no,
            created_at: now,
            created_by: actorId,
            updated_at: now,
            deleted_at: null
          };
          upiTransactions = [tx, ...upiTransactions];
        }

        let ledgerEntries = prev.ledgerEntries;
        if (credit_amount_paise > 0) {
          const party = prev.parties.find((p) => p.id === params.party_id);
          const le: LedgerEntry = {
            id: generateId('led'),
            party_id: params.party_id,
            party_name: params.party_name,
            company_name: party?.company_name,
            mobile_1: party?.mobile_1 || params.party_mobile || '',
            mobile_2: party?.mobile_2,
            mobile_3: party?.mobile_3,
            witness_name: party?.witness_name,
            witness_mobile: party?.witness_mobile,
            date: params.date,
            entry_type: 'credit',
            amount_paise: credit_amount_paise,
            paid_paise: 0,
            balance_paise: credit_amount_paise,
            status: 'pending',
            reference_type: 'sale',
            reference_id: sale.id,
            reference_no: bill_no,
            notes: `Credit balance on bill ${bill_no}`,
            payments: [],
            created_at: now,
            created_by: actorId,
            updated_at: now,
            deleted_at: null
          };
          ledgerEntries = [le, ...ledgerEntries];
        }

        return {
          ...prev,
          items,
          stockMovements,
          sales: [sale, ...prev.sales],
          cashCounterDays,
          upiTransactions,
          ledgerEntries,
          auditLog: appendAudit(prev, 'create', 'sales', sale.id, bill_no, undefined, { total_paise: sale.total_paise, cash_amount_paise, online_amount_paise, credit_amount_paise })
        };
      });

      enqueueIfOffline('sale', sale);
      notify(`Bill ${bill_no} created (${formatINR(sale.total_paise)})`);
      return sale;
    },
    [appendAudit, currentUser, enqueueIfOffline, notify, state.sales.length, state.shopProfile.bill_prefix]
  );

  const updateSale = useCallback(
    (id: string, patch: Partial<Sale>) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const old = prev.sales.find((s) => s.id === id);
        if (!old) return prev;
        const merged = { ...old, ...patch, updated_at: now };
        const totals = calculateBillTotals(
          merged.items,
          merged.discount_paise,
          merged.weight_charge_paise || 0,
          merged.wages_charge_paise || 0
        );
        const cash_amount_paise =
          merged.payment_mode === 'cash'
            ? totals.total_paise
            : merged.payment_mode === 'split'
            ? Math.max(0, merged.cash_amount_paise)
            : 0;
        const online_amount_paise =
          merged.payment_mode === 'online'
            ? totals.total_paise
            : merged.payment_mode === 'split'
            ? Math.max(0, merged.online_amount_paise)
            : 0;
        const paid_paise = Math.min(totals.total_paise, cash_amount_paise + online_amount_paise);
        const credit_amount_paise = Math.max(0, totals.total_paise - paid_paise);
        const updated: Sale = {
          ...merged,
          ...totals,
          cash_amount_paise,
          online_amount_paise,
          credit_amount_paise,
          paid_paise,
          balance_paise: credit_amount_paise
        };
        return {
          ...prev,
          sales: prev.sales.map((s) => (s.id === id ? updated : s)),
          ledgerEntries: prev.ledgerEntries.map((l) =>
            l.reference_type === 'sale' && l.reference_id === id
              ? {
                  ...l,
                  party_name: updated.party_name,
                  amount_paise: credit_amount_paise,
                  balance_paise: Math.max(0, credit_amount_paise - l.paid_paise),
                  status: Math.max(0, credit_amount_paise - l.paid_paise) === 0 ? 'paid' : l.paid_paise > 0 ? 'partial' : 'pending',
                  updated_at: now
                }
              : l
          ),
          auditLog: appendAudit(prev, 'update', 'sales', id, updated.bill_no, { total_paise: old.total_paise }, { total_paise: updated.total_paise })
        };
      });
      notify('Sale bill updated');
    },
    [appendAudit, notify]
  );

  const createPurchase = useCallback(
    (params: {
      date: string;
      supplier_bill_no?: string;
      party_id: string;
      party_name: string;
      party_mobile?: string;
      party_address?: string;
      party_gst?: string;
      shop_name_used?: string;
      shop_gst_used?: string;
      qr_code_id?: string;
      qr_label?: string;
      qr_upi_id?: string;
      qr_image_url?: string;
      items: BillLineItem[];
      extra_discount_paise: number;
      weight_charge_paise?: number;
      wages_charge_paise?: number;
      payment_mode: PaymentMode;
      cash_amount_paise: number;
      online_amount_paise: number;
      account_id?: string;
      notes?: string;
    }): Purchase => {
      const now = new Date().toISOString();
      const actorId = currentUser?.id || 'system';
      const totals = calculateBillTotals(
        params.items,
        params.extra_discount_paise,
        params.weight_charge_paise || 0,
        params.wages_charge_paise || 0
      );
      let cash_amount_paise = 0;
      let online_amount_paise = 0;
      if (params.payment_mode === 'cash') cash_amount_paise = totals.total_paise;
      else if (params.payment_mode === 'online') online_amount_paise = totals.total_paise;
      else if (params.payment_mode === 'split') {
        cash_amount_paise = params.cash_amount_paise;
        online_amount_paise = params.online_amount_paise;
      }
      const paid_paise = Math.min(totals.total_paise, cash_amount_paise + online_amount_paise);
      const credit_amount_paise = Math.max(0, totals.total_paise - paid_paise);
      const bill_no = formatBillNumber('KP', params.date, state.purchases.length + 1);
      const purchase: Purchase = {
        id: generateId('purch'),
        bill_no,
        supplier_bill_no: params.supplier_bill_no,
        date: params.date,
        party_id: params.party_id,
        party_name: params.party_name,
        party_mobile: params.party_mobile,
        party_address: params.party_address,
        party_gst: params.party_gst,
        shop_name_used: params.shop_name_used,
        shop_gst_used: params.shop_gst_used,
        qr_code_id: params.qr_code_id,
        qr_label: params.qr_label,
        qr_upi_id: params.qr_upi_id,
        qr_image_url: params.qr_image_url,
        items: params.items,
        ...totals,
        payment_mode: params.payment_mode,
        cash_amount_paise,
        online_amount_paise,
        credit_amount_paise,
        paid_paise,
        balance_paise: credit_amount_paise,
        account_id: params.account_id,
        notes: params.notes,
        created_at: now,
        created_by: actorId,
        updated_at: now,
        deleted_at: null
      };

      setState((prev) => {
        let items = prev.items;
        let stockMovements = prev.stockMovements;
        params.items.forEach((line) => {
          const mvRes = applyMovementToState(
            { ...prev, items, stockMovements },
            {
              item_id: line.item_id,
              location_id: line.location_id,
              movement_type: 'purchase',
              quantity: Math.abs(line.quantity),
              reference_type: 'purchase',
              reference_id: purchase.id,
              reference_no: bill_no,
              note: `Purchase from ${params.party_name}`
            },
            actorId
          );
          items = mvRes.items;
          stockMovements = mvRes.stockMovements;
        });

        let cashCounterDays = prev.cashCounterDays;
        if (cash_amount_paise > 0) {
          cashCounterDays = postCashEntryToState(
            { ...prev, cashCounterDays },
            params.date,
            { direction: 'out', amount_paise: cash_amount_paise, category: 'purchase', description: `Purchase ${bill_no} (${params.party_name})`, reference_no: bill_no },
            actorId
          );
        }

        let upiTransactions = prev.upiTransactions;
        if (online_amount_paise > 0) {
          const defaultAcc = prev.accounts.find((a) => a.id === params.account_id) || prev.accounts.find((a) => a.account_type === 'bank') || prev.accounts[0];
          upiTransactions = [
            {
              id: generateId('upi'),
              account_id: defaultAcc?.id || 'acc-bank-1',
              date: params.date,
              direction: 'out',
              amount_paise: online_amount_paise,
              person_name: params.party_name,
              description: `Purchase payment ${bill_no}`,
              source: 'purchase',
              reference_no: bill_no,
              created_at: now,
              created_by: actorId,
              updated_at: now,
              deleted_at: null
            },
            ...upiTransactions
          ];
        }

        let ledgerEntries = prev.ledgerEntries;
        if (credit_amount_paise > 0) {
          const party = prev.parties.find((p) => p.id === params.party_id);
          ledgerEntries = [
            {
              id: generateId('led'),
              party_id: params.party_id,
              party_name: params.party_name,
              company_name: party?.company_name,
              mobile_1: party?.mobile_1 || '',
              date: params.date,
              entry_type: 'debit',
              amount_paise: credit_amount_paise,
              paid_paise: 0,
              balance_paise: credit_amount_paise,
              status: 'pending',
              reference_type: 'purchase',
              reference_id: purchase.id,
              reference_no: bill_no,
              notes: `Payable on purchase ${bill_no}`,
              payments: [],
              created_at: now,
              created_by: actorId,
              updated_at: now,
              deleted_at: null
            },
            ...ledgerEntries
          ];
        }

        return {
          ...prev,
          items,
          stockMovements,
          purchases: [purchase, ...prev.purchases],
          cashCounterDays,
          upiTransactions,
          ledgerEntries,
          auditLog: appendAudit(prev, 'create', 'purchases', purchase.id, bill_no)
        };
      });
      notify(`Purchase ${bill_no} recorded`);
      return purchase;
    },
    [appendAudit, currentUser, notify, state.purchases.length]
  );

  const updatePurchase = useCallback(
    (id: string, patch: Partial<Purchase>) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const old = prev.purchases.find((p) => p.id === id);
        if (!old) return prev;
        const merged = { ...old, ...patch, updated_at: now };
        const totals = calculateBillTotals(
          merged.items,
          merged.discount_paise,
          merged.weight_charge_paise || 0,
          merged.wages_charge_paise || 0
        );
        const cash_amount_paise =
          merged.payment_mode === 'cash'
            ? totals.total_paise
            : merged.payment_mode === 'split'
            ? Math.max(0, merged.cash_amount_paise)
            : 0;
        const online_amount_paise =
          merged.payment_mode === 'online'
            ? totals.total_paise
            : merged.payment_mode === 'split'
            ? Math.max(0, merged.online_amount_paise)
            : 0;
        const paid_paise = Math.min(totals.total_paise, cash_amount_paise + online_amount_paise);
        const credit_amount_paise = Math.max(0, totals.total_paise - paid_paise);
        const updated: Purchase = {
          ...merged,
          ...totals,
          cash_amount_paise,
          online_amount_paise,
          credit_amount_paise,
          paid_paise,
          balance_paise: credit_amount_paise
        };
        return {
          ...prev,
          purchases: prev.purchases.map((p) => (p.id === id ? updated : p)),
          ledgerEntries: prev.ledgerEntries.map((l) =>
            l.reference_type === 'purchase' && l.reference_id === id
              ? {
                  ...l,
                  party_name: updated.party_name,
                  amount_paise: credit_amount_paise,
                  balance_paise: Math.max(0, credit_amount_paise - l.paid_paise),
                  status: Math.max(0, credit_amount_paise - l.paid_paise) === 0 ? 'paid' : l.paid_paise > 0 ? 'partial' : 'pending',
                  updated_at: now
                }
              : l
          ),
          auditLog: appendAudit(prev, 'update', 'purchases', id, updated.bill_no, { total_paise: old.total_paise }, { total_paise: updated.total_paise })
        };
      });
      notify('Purchase bill updated');
    },
    [appendAudit, notify]
  );

  const createReturn = useCallback(
    (params: {
      return_type: 'sale_return' | 'purchase_return';
      original_bill_id?: string;
      original_bill_no?: string;
      party_id?: string;
      party_name?: string;
      party_mobile?: string;
      party_gst?: string;
      shop_name_used?: string;
      shop_gst_used?: string;
      date: string;
      items: BillLineItem[];
      extra_discount_paise?: number;
      weight_charge_paise?: number;
      wages_charge_paise?: number;
      reason: string;
    }): BillReturn | null => {
      const now = new Date().toISOString();
      const actorId = currentUser?.id || 'system';
      const orig = params.original_bill_id
        ? params.return_type === 'sale_return'
          ? state.sales.find((s) => s.id === params.original_bill_id)
          : state.purchases.find((p) => p.id === params.original_bill_id)
        : undefined;

      const resolvedPartyId = params.party_id || orig?.party_id || '';
      const resolvedPartyName = params.party_name || orig?.party_name || '';
      if (!resolvedPartyName) return null;

      const totals = calculateBillTotals(
        params.items,
        params.extra_discount_paise || 0,
        params.weight_charge_paise || 0,
        params.wages_charge_paise || 0
      );
      const prefix = params.return_type === 'sale_return' ? 'CN' : 'DN';
      const note_no = formatBillNumber(prefix, params.date, state.returns.length + 1);
      const ret: BillReturn = {
        id: generateId('ret'),
        return_type: params.return_type,
        note_no,
        original_bill_id: orig?.id || '',
        original_bill_no: params.original_bill_no || orig?.bill_no || 'DIRECT',
        party_id: resolvedPartyId,
        party_name: resolvedPartyName,
        party_mobile: params.party_mobile || orig?.party_mobile,
        party_gst: params.party_gst || orig?.party_gst,
        shop_name_used: params.shop_name_used || orig?.shop_name_used,
        shop_gst_used: params.shop_gst_used || orig?.shop_gst_used,
        date: params.date,
        items: params.items,
        ...totals,
        reason: params.reason,
        created_at: now,
        created_by: actorId,
        updated_at: now,
        deleted_at: null
      };

      setState((prev) => {
        let items = prev.items;
        let stockMovements = prev.stockMovements;
        params.items.forEach((line) => {
          const mvRes = applyMovementToState(
            { ...prev, items, stockMovements },
            {
              item_id: line.item_id,
              location_id: line.location_id,
              movement_type: params.return_type,
              quantity: params.return_type === 'sale_return' ? Math.abs(line.quantity) : -Math.abs(line.quantity),
              reference_type: params.return_type,
              reference_id: ret.id,
              reference_no: note_no,
              note: params.reason
            },
            actorId
          );
          items = mvRes.items;
          stockMovements = mvRes.stockMovements;
        });

        // Adjust party ledger (offset entry so full audit trail stays intact)
        const ledgerEntries: LedgerEntry[] = [
          {
            id: generateId('led'),
            party_id: resolvedPartyId,
            party_name: resolvedPartyName,
            mobile_1: params.party_mobile || prev.parties.find((p) => p.id === resolvedPartyId)?.mobile_1 || '',
            date: params.date,
            entry_type: params.return_type === 'sale_return' ? 'debit' : 'credit',
            amount_paise: totals.total_paise,
            paid_paise: 0,
            balance_paise: totals.total_paise,
            status: 'pending',
            reference_type: params.return_type,
            reference_id: ret.id,
            reference_no: note_no,
            notes: `${prefix === 'CN' ? 'Credit Note' : 'Debit Note'} against ${ret.original_bill_no}: ${params.reason}`,
            payments: [],
            created_at: now,
            created_by: actorId,
            updated_at: now,
            deleted_at: null
          },
          ...prev.ledgerEntries
        ];

        return {
          ...prev,
          items,
          stockMovements,
          returns: [ret, ...prev.returns],
          ledgerEntries,
          auditLog: appendAudit(prev, 'create', 'returns', ret.id, note_no)
        };
      });
      notify(`${note_no} created and stock/ledger adjusted`);
      return ret;
    },
    [appendAudit, currentUser, notify, state.purchases, state.returns.length, state.sales]
  );

  const updateReturn = useCallback(
    (id: string, patch: Partial<BillReturn>) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const old = prev.returns.find((r) => r.id === id);
        if (!old) return prev;
        const merged = { ...old, ...patch, updated_at: now };
        const totals = calculateBillTotals(
          merged.items,
          merged.discount_paise || 0,
          merged.weight_charge_paise || 0,
          merged.wages_charge_paise || 0
        );
        const updated: BillReturn = { ...merged, ...totals };
        return {
          ...prev,
          returns: prev.returns.map((r) => (r.id === id ? updated : r)),
          auditLog: appendAudit(prev, 'update', 'returns', id, updated.note_no, { total_paise: old.total_paise }, { total_paise: updated.total_paise })
        };
      });
      notify('Return bill updated');
    },
    [appendAudit, notify]
  );

  const createBooking = useCallback(
    (params: {
      party_id: string;
      party_name: string;
      party_mobile: string;
      party_gst?: string;
      shop_name_used?: string;
      shop_gst_used?: string;
      qr_code_id?: string;
      qr_label?: string;
      qr_upi_id?: string;
      qr_image_url?: string;
      address: string;
      items: BillLineItem[];
      extra_discount_paise?: number;
      weight_charge_paise?: number;
      wages_charge_paise?: number;
      advance_paise: number;
      payment_mode: 'cash' | 'online' | 'split';
      cash_advance_paise: number;
      online_advance_paise: number;
      booking_date: string;
      expected_delivery_date: string;
      account_id?: string;
      notes?: string;
    }): Booking => {
      const now = new Date().toISOString();
      const actorId = currentUser?.id || 'system';
      const totals = calculateBillTotals(
        params.items,
        params.extra_discount_paise || 0,
        params.weight_charge_paise || 0,
        params.wages_charge_paise || 0
      );
      const booking_no = formatBillNumber('BK', params.booking_date, state.bookings.length + 1);
      const cashAdv = params.payment_mode === 'cash' ? params.advance_paise : params.payment_mode === 'split' ? params.cash_advance_paise : 0;
      const onlineAdv = params.payment_mode === 'online' ? params.advance_paise : params.payment_mode === 'split' ? params.online_advance_paise : 0;
      const totalAdv = params.payment_mode === 'split' ? cashAdv + onlineAdv : params.advance_paise;
      const booking: Booking = {
        id: generateId('book'),
        booking_no,
        party_id: params.party_id,
        party_name: params.party_name,
        party_mobile: params.party_mobile,
        party_gst: params.party_gst,
        shop_name_used: params.shop_name_used,
        shop_gst_used: params.shop_gst_used,
        qr_code_id: params.qr_code_id,
        qr_label: params.qr_label,
        qr_upi_id: params.qr_upi_id,
        qr_image_url: params.qr_image_url,
        address: params.address,
        items: params.items,
        ...totals,
        advance_paise: totalAdv,
        balance_paise: Math.max(0, totals.total_paise - totalAdv),
        booking_date: params.booking_date,
        expected_delivery_date: params.expected_delivery_date,
        status: 'booked',
        payment_mode: params.payment_mode,
        cash_advance_paise: cashAdv,
        online_advance_paise: onlineAdv,
        account_id: params.account_id,
        notes: params.notes,
        created_at: now,
        created_by: actorId,
        updated_at: now,
        deleted_at: null
      };

      setState((prev) => {
        let cashCounterDays = prev.cashCounterDays;
        if (cashAdv > 0) {
          cashCounterDays = postCashEntryToState(
            { ...prev, cashCounterDays },
            params.booking_date,
            { direction: 'in', amount_paise: cashAdv, category: 'booking', description: `Booking advance ${booking_no} (${params.party_name})`, reference_no: booking_no },
            actorId
          );
        }
        let upiTransactions = prev.upiTransactions;
        if (onlineAdv > 0) {
          const defaultAcc = prev.accounts.find((a) => a.id === params.account_id) || prev.accounts.find((a) => a.account_type === 'upi' && a.is_default) || prev.accounts[0];
          upiTransactions = [
            {
              id: generateId('upi'),
              account_id: defaultAcc?.id || 'acc-upi-1',
              date: params.booking_date,
              direction: 'in',
              amount_paise: onlineAdv,
              person_name: params.party_name,
              description: `Booking advance ${booking_no}`,
              source: 'booking',
              reference_no: booking_no,
              created_at: now,
              created_by: actorId,
              updated_at: now,
              deleted_at: null
            },
            ...upiTransactions
          ];
        }
        return {
          ...prev,
          bookings: [booking, ...prev.bookings],
          cashCounterDays,
          upiTransactions,
          auditLog: appendAudit(prev, 'create', 'bookings', booking.id, booking_no)
        };
      });
      notify(`Advance booking ${booking_no} saved`);
      return booking;
    },
    [appendAudit, currentUser, notify, state.bookings.length]
  );

  const updateBooking = useCallback(
    (id: string, patch: Partial<Booking>) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const old = prev.bookings.find((b) => b.id === id);
        if (!old) return prev;
        const merged = { ...old, ...patch, updated_at: now };
        const totals = calculateBillTotals(
          merged.items,
          merged.discount_paise || 0,
          merged.weight_charge_paise || 0,
          merged.wages_charge_paise || 0
        );
        const cashAdv = merged.payment_mode === 'split' ? merged.cash_advance_paise : merged.payment_mode === 'cash' ? merged.advance_paise : 0;
        const onlineAdv = merged.payment_mode === 'split' ? merged.online_advance_paise : merged.payment_mode === 'online' ? merged.advance_paise : 0;
        const totalAdv = merged.payment_mode === 'split' ? cashAdv + onlineAdv : merged.advance_paise;
        const updated: Booking = {
          ...merged,
          ...totals,
          cash_advance_paise: cashAdv,
          online_advance_paise: onlineAdv,
          advance_paise: totalAdv,
          balance_paise: Math.max(0, totals.total_paise - totalAdv)
        };
        return {
          ...prev,
          bookings: prev.bookings.map((b) => (b.id === id ? updated : b)),
          auditLog: appendAudit(prev, 'update', 'bookings', id, updated.booking_no, { total_paise: old.total_paise }, { total_paise: updated.total_paise })
        };
      });
      notify('Booking updated');
    },
    [appendAudit, notify]
  );

  const convertBookingToSale = useCallback(
    (bookingId: string): Sale | null => {
      const booking = state.bookings.find((b) => b.id === bookingId);
      if (!booking || booking.status !== 'booked') return null;
      const sale = createSale({
        date: todayIST(),
        party_id: booking.party_id,
        party_name: booking.party_name,
        party_mobile: booking.party_mobile,
        party_address: booking.address,
        party_gst: booking.party_gst,
        shop_name_used: booking.shop_name_used,
        shop_gst_used: booking.shop_gst_used,
        qr_code_id: booking.qr_code_id,
        qr_label: booking.qr_label,
        qr_upi_id: booking.qr_upi_id,
        qr_image_url: booking.qr_image_url,
        items: booking.items,
        extra_discount_paise: 0,
        payment_mode: booking.balance_paise > 0 ? 'credit' : 'online',
        cash_amount_paise: 0,
        online_amount_paise: 0,
        booking_id: booking.id,
        prior_advance_paise: booking.advance_paise,
        notes: `Converted from Advance Booking ${booking.booking_no} (Advance adjusted: ${formatINR(booking.advance_paise)})`
      });
      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId ? { ...b, status: 'delivered', converted_sale_id: sale.id, updated_at: new Date().toISOString() } : b
        )
      }));
      return sale;
    },
    [createSale, state.bookings]
  );

  const cancelBooking = useCallback(
    (bookingId: string) => {
      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled', updated_at: new Date().toISOString() } : b))
      }));
      notify('Booking cancelled');
    },
    [notify]
  );

  // Ledger
  const addLedgerEntry = useCallback(
    (data: Omit<LedgerEntry, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at' | 'paid_paise' | 'balance_paise' | 'status' | 'payments'>): LedgerEntry => {
      const now = new Date().toISOString();
      const entry: LedgerEntry = {
        ...data,
        id: generateId('led'),
        paid_paise: 0,
        balance_paise: data.amount_paise,
        status: 'pending',
        payments: [],
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => ({
        ...prev,
        ledgerEntries: [entry, ...prev.ledgerEntries],
        auditLog: appendAudit(prev, 'create', 'ledger', entry.id, `${entry.party_name} ${formatINR(entry.amount_paise)}`)
      }));
      notify('Ledger entry added');
      return entry;
    },
    [appendAudit, currentUser, notify]
  );

  const recordLedgerPayment = useCallback(
    (params: { ledger_entry_id: string; amount_paise: number; date: string; mode: 'cash' | 'upi' | 'bank'; account_id?: string; note?: string }) => {
      const now = new Date().toISOString();
      const actorId = currentUser?.id || 'system';
      setState((prev) => {
        const entry = prev.ledgerEntries.find((e) => e.id === params.ledger_entry_id);
        if (!entry) return prev;
        const payAmt = Math.min(entry.balance_paise, Math.max(0, params.amount_paise));
        const payment = {
          id: generateId('lp'),
          ledger_entry_id: entry.id,
          amount_paise: payAmt,
          date: params.date,
          mode: params.mode,
          account_id: params.account_id,
          note: params.note,
          created_at: now,
          created_by: actorId
        };
        const paid_paise = entry.paid_paise + payAmt;
        const balance_paise = Math.max(0, entry.amount_paise - paid_paise);
        const status = balance_paise === 0 ? 'paid' : paid_paise > 0 ? 'partial' : 'pending';
        const direction: 'in' | 'out' = entry.entry_type === 'credit' ? 'in' : 'out';

        let cashCounterDays = prev.cashCounterDays;
        let upiTransactions = prev.upiTransactions;
        if (params.mode === 'cash') {
          cashCounterDays = postCashEntryToState(
            { ...prev, cashCounterDays },
            params.date,
            { direction, amount_paise: payAmt, category: 'ledger', description: `Ledger ${entry.entry_type === 'credit' ? 'receipt' : 'payment'} – ${entry.party_name}`, reference_no: entry.reference_no },
            actorId
          );
        } else {
          const defaultAcc = prev.accounts.find((a) => a.id === params.account_id) || prev.accounts.find((a) => a.account_type === 'upi' && a.is_default) || prev.accounts[0];
          upiTransactions = [
            {
              id: generateId('upi'),
              account_id: defaultAcc?.id || 'acc-upi-1',
              date: params.date,
              direction,
              amount_paise: payAmt,
              person_name: entry.party_name,
              description: `Ledger payment (${params.note || entry.reference_no || 'Udhaar'})`,
              source: 'ledger',
              reference_no: entry.reference_no,
              created_at: now,
              created_by: actorId,
              updated_at: now,
              deleted_at: null
            },
            ...upiTransactions
          ];
        }

        // Also sync linked sale balance if applicable
        const sales =
          entry.reference_type === 'sale' && entry.reference_id
            ? prev.sales.map((s) =>
                s.id === entry.reference_id
                  ? { ...s, paid_paise: Math.min(s.total_paise, s.paid_paise + payAmt), balance_paise: Math.max(0, s.balance_paise - payAmt) }
                  : s
              )
            : prev.sales;

        return {
          ...prev,
          sales,
          cashCounterDays,
          upiTransactions,
          ledgerEntries: prev.ledgerEntries.map((e) =>
            e.id === entry.id
              ? { ...e, paid_paise, balance_paise, status, payments: [payment, ...e.payments], updated_at: now }
              : e
          ),
          auditLog: appendAudit(prev, 'update', 'ledger', entry.id, `Payment ${formatINR(payAmt)} – ${entry.party_name}`)
        };
      });
      notify(`Payment of ${formatINR(params.amount_paise)} recorded`);
    },
    [appendAudit, currentUser, notify]
  );

  // Wages
  const addEmployee = useCallback(
    (data: Omit<Employee, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>) => {
      const now = new Date().toISOString();
      const emp: Employee = { ...data, id: generateId('emp'), created_at: now, created_by: currentUser?.id || 'system', updated_at: now, deleted_at: null };
      setState((prev) => ({ ...prev, employees: [emp, ...prev.employees] }));
      notify(`Employee "${emp.name}" added`);
    },
    [currentUser, notify]
  );

  const updateEmployee = useCallback(
    (id: string, patch: Partial<Employee>) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === id ? { ...e, ...patch, updated_at: new Date().toISOString() } : e))
      }));
      notify('Employee updated');
    },
    [notify]
  );

  const setAttendance = useCallback(
    (employee_id: string, date: string, status: AttendanceStatus, overtime_hours = 0) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const existing = prev.attendance.find((a) => a.employee_id === employee_id && a.date === date);
        if (existing) {
          return {
            ...prev,
            attendance: prev.attendance.map((a) =>
              a.id === existing.id ? { ...a, status, overtime_hours, updated_at: now } : a
            )
          };
        }
        return {
          ...prev,
          attendance: [
            {
              id: generateId('att'),
              employee_id,
              date,
              status,
              overtime_hours,
              created_at: now,
              created_by: currentUser?.id || 'system',
              updated_at: now,
              deleted_at: null
            },
            ...prev.attendance
          ]
        };
      });
      enqueueIfOffline('attendance', { employee_id, date, status, overtime_hours });
    },
    [currentUser, enqueueIfOffline]
  );

  const markAllPresent = useCallback(
    (date: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const nextAtt = [...prev.attendance];
        prev.employees
          .filter((e) => !e.deleted_at && e.active)
          .forEach((emp) => {
            const idx = nextAtt.findIndex((a) => a.employee_id === emp.id && a.date === date);
            if (idx >= 0) nextAtt[idx] = { ...nextAtt[idx], status: 'present', updated_at: now };
            else
              nextAtt.push({
                id: generateId('att'),
                employee_id: emp.id,
                date,
                status: 'present',
                overtime_hours: 0,
                created_at: now,
                created_by: currentUser?.id || 'system',
                updated_at: now,
                deleted_at: null
              });
          });
        return { ...prev, attendance: nextAtt };
      });
      notify('All active employees marked Present');
    },
    [currentUser, notify]
  );

  const addAdvance = useCallback(
    (data: Omit<AdvanceRecord, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at' | 'remaining_paise' | 'settled'>) => {
      const now = new Date().toISOString();
      const actorId = currentUser?.id || 'system';
      const adv: AdvanceRecord = {
        ...data,
        id: generateId('adv'),
        remaining_paise: data.amount_paise,
        settled: false,
        created_at: now,
        created_by: actorId,
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => {
        let cashCounterDays = prev.cashCounterDays;
        if (data.mode === 'cash') {
          cashCounterDays = postCashEntryToState(
            { ...prev, cashCounterDays },
            data.date,
            { direction: 'out', amount_paise: data.amount_paise, category: 'advance', description: `Advance to ${data.employee_name}: ${data.reason}` },
            actorId
          );
        }
        return { ...prev, advances: [adv, ...prev.advances], cashCounterDays };
      });
      notify(`Advance of ${formatINR(data.amount_paise)} recorded`);
    },
    [currentUser, notify]
  );

  const generatePayslip = useCallback(
    (employeeId: string, month: string): Payslip | null => {
      const emp = state.employees.find((e) => e.id === employeeId);
      if (!emp) return null;
      const monthAtt = state.attendance.filter((a) => a.employee_id === employeeId && a.date.startsWith(month) && !a.deleted_at);
      const present_days = monthAtt.filter((a) => a.status === 'present').length;
      const half_days = monthAtt.filter((a) => a.status === 'half_day').length;
      const absent_days = monthAtt.filter((a) => a.status === 'absent').length;
      const effective_days = present_days + half_days * 0.5;
      const overtime_hours = monthAtt.reduce((s, a) => s + (a.overtime_hours || 0), 0);

      const perDay = emp.pay_type === 'daily' ? emp.wage_paise : Math.round(emp.wage_paise / 26);
      const base_earned_paise =
        emp.pay_type === 'monthly' && monthAtt.length === 0
          ? emp.wage_paise
          : Math.round(effective_days * perDay);
      const overtime_paise = Math.round((perDay / 8) * overtime_hours);
      const gross_paise = base_earned_paise + overtime_paise;

      const openAdvances = state.advances.filter((a) => a.employee_id === employeeId && !a.settled && !a.deleted_at);
      const advance_deducted_paise = Math.min(
        gross_paise,
        openAdvances.reduce((s, a) => s + Math.min(a.remaining_paise, a.monthly_instalment_paise || a.remaining_paise), 0)
      );
      const net_pay_paise = Math.max(0, gross_paise - advance_deducted_paise);

      const now = new Date().toISOString();
      const payslip: Payslip = {
        id: generateId('pay'),
        payslip_no: `PS/${month}/${String(state.payslips.length + 1).padStart(3, '0')}`,
        employee_id: emp.id,
        employee_name: emp.name,
        employee_role: emp.role,
        month,
        present_days,
        half_days,
        absent_days,
        effective_days,
        overtime_hours,
        base_earned_paise,
        overtime_paise,
        gross_paise,
        advance_deducted_paise,
        net_pay_paise,
        paid: false,
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };

      setState((prev) => ({
        ...prev,
        payslips: [payslip, ...prev.payslips],
        auditLog: appendAudit(prev, 'create', 'payslips', payslip.id, payslip.payslip_no)
      }));
      notify(`Payslip ${payslip.payslip_no} generated`);
      return payslip;
    },
    [appendAudit, currentUser, notify, state.advances, state.attendance, state.employees, state.payslips.length]
  );

  const markPayslipPaid = useCallback(
    (payslipId: string, mode: 'cash' | 'upi' | 'bank', accountId?: string) => {
      const now = new Date().toISOString();
      const date = todayIST();
      const actorId = currentUser?.id || 'system';
      setState((prev) => {
        const ps = prev.payslips.find((p) => p.id === payslipId);
        if (!ps || ps.paid) return prev;

        // Deduct from open advances
        let remainingToDeduct = ps.advance_deducted_paise;
        const advances = prev.advances.map((a) => {
          if (a.employee_id !== ps.employee_id || a.settled || remainingToDeduct <= 0) return a;
          const take = Math.min(a.remaining_paise, a.monthly_instalment_paise || a.remaining_paise, remainingToDeduct);
          remainingToDeduct -= take;
          const rem = Math.max(0, a.remaining_paise - take);
          return { ...a, remaining_paise: rem, settled: rem === 0, updated_at: now };
        });

        let cashCounterDays = prev.cashCounterDays;
        let upiTransactions = prev.upiTransactions;
        if (mode === 'cash') {
          cashCounterDays = postCashEntryToState(
            { ...prev, cashCounterDays },
            date,
            { direction: 'out', amount_paise: ps.net_pay_paise, category: 'salary', description: `Salary ${ps.employee_name} (${ps.month})`, reference_no: ps.payslip_no },
            actorId
          );
        } else {
          const defaultAcc = prev.accounts.find((a) => a.id === accountId) || prev.accounts.find((a) => a.account_type === 'upi' && a.is_default) || prev.accounts[0];
          upiTransactions = [
            {
              id: generateId('upi'),
              account_id: defaultAcc?.id || 'acc-upi-1',
              date,
              direction: 'out',
              amount_paise: ps.net_pay_paise,
              person_name: ps.employee_name,
              description: `Salary ${ps.payslip_no} (${ps.month})`,
              source: 'salary',
              reference_no: ps.payslip_no,
              created_at: now,
              created_by: actorId,
              updated_at: now,
              deleted_at: null
            },
            ...upiTransactions
          ];
        }

        return {
          ...prev,
          advances,
          cashCounterDays,
          upiTransactions,
          payslips: prev.payslips.map((p) => (p.id === payslipId ? { ...p, paid: true, paid_date: date, paid_mode: mode, account_id: accountId, updated_at: now } : p)),
          auditLog: appendAudit(prev, 'update', 'payslips', payslipId, `Paid ${ps.payslip_no} via ${mode}`)
        };
      });
      notify('Payslip marked paid and posted to accounts');
    },
    [appendAudit, currentUser, notify]
  );

  // Cash Counter
  const getOrCreateCashDay = useCallback(
    (date: string): CashCounterDay => {
      const existing = state.cashCounterDays.find((d) => d.date === date);
      if (existing) return existing;
      const prevDays = [...state.cashCounterDays].filter((d) => d.date < date).sort((a, b) => b.date.localeCompare(a.date));
      const opening = prevDays[0]?.closing_balance_paise || 0;
      const now = new Date().toISOString();
      return {
        id: `temp-cash-${date}`,
        date,
        opening_balance_paise: opening,
        cash_in_paise: 0,
        cash_out_paise: 0,
        closing_balance_paise: opening,
        locked: false,
        entries: [],
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
    },
    [currentUser, state.cashCounterDays]
  );

  const addCashEntry = useCallback(
    (date: string, entry: Omit<CashCounterEntry, 'id' | 'created_at' | 'created_by'>) => {
      const day = state.cashCounterDays.find((d) => d.date === date);
      if (day?.locked) {
        return { ok: false, error: 'This day is locked. Owner must unlock it first.' };
      }
      setState((prev) => ({
        ...prev,
        cashCounterDays: postCashEntryToState(prev, date, entry, currentUser?.id || 'system'),
        auditLog: appendAudit(prev, 'create', 'cash_counter', date, `${entry.direction.toUpperCase()} ${formatINR(entry.amount_paise)}`)
      }));
      enqueueIfOffline('cash_entry', { date, entry });
      notify('Cash counter entry saved');
      return { ok: true };
    },
    [appendAudit, currentUser, enqueueIfOffline, notify, state.cashCounterDays]
  );

  const toggleCashDayLock = useCallback(
    (date: string, locked: boolean) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const exists = prev.cashCounterDays.find((d) => d.date === date);
        const days = exists
          ? prev.cashCounterDays.map((d) => (d.date === date ? { ...d, locked, locked_at: locked ? now : undefined, locked_by: locked ? currentUser?.id : undefined } : d))
          : [...prev.cashCounterDays, { ...getOrCreateCashDay(date), id: generateId('cash'), locked, locked_at: locked ? now : undefined }];
        return {
          ...prev,
          cashCounterDays: days,
          auditLog: appendAudit(prev, locked ? 'lock' : 'unlock', 'cash_counter', date, `Day ${locked ? 'locked' : 'unlocked'}`)
        };
      });
      notify(locked ? 'Cash counter day locked' : 'Cash counter day unlocked');
    },
    [appendAudit, currentUser, getOrCreateCashDay, notify]
  );

  // Temp Money
  const addTempMoney = useCallback(
    (data: Omit<TempMoney, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at' | 'returned_paise' | 'balance_paise' | 'status' | 'returns'>) => {
      const now = new Date().toISOString();
      const tm: TempMoney = {
        ...data,
        id: generateId('tm'),
        returned_paise: 0,
        balance_paise: data.amount_paise,
        status: 'pending',
        returns: [],
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => ({
        ...prev,
        tempMoney: [tm, ...prev.tempMoney],
        cashCounterDays: postCashEntryToState(prev, data.date, { direction: 'out', amount_paise: data.amount_paise, category: 'temp_money', description: `Temp money to ${data.person_name}` }, currentUser?.id || 'system')
      }));
      notify('Temporary money entry added');
    },
    [currentUser, notify]
  );

  const recordTempMoneyReturn = useCallback(
    (id: string, amount_paise: number, date: string, note?: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const tm = prev.tempMoney.find((t) => t.id === id);
        if (!tm) return prev;
        const ret = Math.min(tm.balance_paise, Math.max(0, amount_paise));
        const returned_paise = tm.returned_paise + ret;
        const balance_paise = Math.max(0, tm.amount_paise - returned_paise);
        return {
          ...prev,
          tempMoney: prev.tempMoney.map((t) =>
            t.id === id
              ? {
                  ...t,
                  returned_paise,
                  balance_paise,
                  status: balance_paise === 0 ? 'returned' : 'partial',
                  returns: [{ id: generateId('tmr'), date, amount_paise: ret, note, created_at: now }, ...t.returns],
                  updated_at: now
                }
              : t
          ),
          cashCounterDays: postCashEntryToState(prev, date, { direction: 'in', amount_paise: ret, category: 'temp_money', description: `Temp money returned by ${tm.person_name}` }, currentUser?.id || 'system')
        };
      });
      notify('Return recorded');
    },
    [currentUser, notify]
  );

  // Accounts & UPI
  const addAccount = useCallback(
    (data: Omit<Account, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>) => {
      const now = new Date().toISOString();
      const acc: Account = { ...data, id: generateId('acc'), created_at: now, created_by: currentUser?.id || 'system', updated_at: now, deleted_at: null };
      setState((prev) => ({ ...prev, accounts: [...prev.accounts, acc] }));
      notify(`Account "${acc.name}" added`);
    },
    [currentUser, notify]
  );

  const addUpiTransaction = useCallback(
    (data: Omit<UpiTransaction, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>): boolean => {
      const hash = data.import_hash || simpleHash(`${data.account_id}|${data.date}|${data.direction}|${data.amount_paise}|${data.utr_ref || data.description}`);
      const duplicate = state.upiTransactions.some((t) => t.utr_ref && data.utr_ref && t.utr_ref === data.utr_ref);
      if (duplicate) {
        notify('Duplicate transaction (same UTR already exists)', 'error');
        return false;
      }
      const now = new Date().toISOString();
      const tx: UpiTransaction = {
        ...data,
        import_hash: hash,
        id: generateId('upi'),
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => ({ ...prev, upiTransactions: [tx, ...prev.upiTransactions] }));
      notify('Transaction recorded');
      return true;
    },
    [currentUser, notify, state.upiTransactions]
  );

  const importUpiTransactions = useCallback(
    (rows: Array<Omit<UpiTransaction, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'deleted_at'>>) => {
      const now = new Date().toISOString();
      const existingHashes = new Set(state.upiTransactions.map((t) => t.import_hash || simpleHash(`${t.date}|${t.direction}|${t.amount_paise}|${t.utr_ref || t.description}`)));
      let imported = 0;
      let skipped = 0;
      const toAdd: UpiTransaction[] = [];
      rows.forEach((r) => {
        const hash = simpleHash(`${r.date}|${r.direction}|${r.amount_paise}|${r.utr_ref || r.description}`);
        if (existingHashes.has(hash)) {
          skipped++;
          return;
        }
        existingHashes.add(hash);
        imported++;
        toAdd.push({
          ...r,
          import_hash: hash,
          id: generateId('upi'),
          created_at: now,
          created_by: currentUser?.id || 'system',
          updated_at: now,
          deleted_at: null
        });
      });
      if (toAdd.length > 0) {
        setState((prev) => ({ ...prev, upiTransactions: [...toAdd, ...prev.upiTransactions] }));
      }
      notify(`Imported ${imported} transactions (${skipped} duplicates skipped)`);
      return { imported, skipped };
    },
    [currentUser, notify, state.upiTransactions]
  );

  // Payment Links (Razorpay / Cashfree sandbox adapter)
  const createPaymentLink = useCallback(
    (params: { target_type: 'sale' | 'ledger' | 'booking'; target_id: string; target_ref: string; party_name: string; party_mobile?: string; amount_paise: number }): PaymentLinkRecord => {
      const now = new Date().toISOString();
      const provider = state.shopProfile.payment_provider || 'razorpay';
      const code = Math.random().toString(36).slice(2, 10);
      const link: PaymentLinkRecord = {
        id: generateId('plink'),
        provider,
        provider_link_id: `${provider === 'razorpay' ? 'plink_' : 'cf_'}${code}`,
        short_url: provider === 'razorpay' ? `https://rzp.io/i/${code}` : `https://payments-test.cashfree.com/links/${code}`,
        ...params,
        status: 'created',
        mode: 'sandbox',
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };
      setState((prev) => ({ ...prev, paymentLinks: [link, ...prev.paymentLinks] }));
      notify(`Sandbox ${provider} link created for ${formatINR(params.amount_paise)}`);
      return link;
    },
    [currentUser, notify, state.shopProfile.payment_provider]
  );

  const simulatePaymentWebhookPaid = useCallback(
    (paymentLinkId: string) => {
      const link = state.paymentLinks.find((l) => l.id === paymentLinkId);
      if (!link || link.status === 'paid') return;
      const now = new Date().toISOString();
      const date = todayIST();
      if (link.target_type === 'ledger') {
        recordLedgerPayment({
          ledger_entry_id: link.target_id,
          amount_paise: link.amount_paise,
          date,
          mode: 'upi',
          note: `${link.provider} webhook (${link.provider_link_id})`
        });
      } else if (link.target_type === 'sale') {
        const linkedLedger = state.ledgerEntries.find((l) => l.reference_type === 'sale' && l.reference_id === link.target_id);
        if (linkedLedger) {
          recordLedgerPayment({ ledger_entry_id: linkedLedger.id, amount_paise: link.amount_paise, date, mode: 'upi', note: `${link.provider} payment link` });
        } else {
          setState((prev) => ({
            ...prev,
            sales: prev.sales.map((s) =>
              s.id === link.target_id
                ? { ...s, paid_paise: Math.min(s.total_paise, s.paid_paise + link.amount_paise), balance_paise: Math.max(0, s.balance_paise - link.amount_paise) }
                : s
            ),
            upiTransactions: [
              {
                id: generateId('upi'),
                account_id: prev.accounts.find((a) => a.is_default)?.id || 'acc-upi-1',
                date,
                direction: 'in',
                amount_paise: link.amount_paise,
                person_name: link.party_name,
                description: `Payment link for ${link.target_ref}`,
                utr_ref: link.provider_link_id,
                source: 'payment_link',
                reference_no: link.target_ref,
                created_at: now,
                created_by: 'webhook',
                updated_at: now,
                deleted_at: null
              },
              ...prev.upiTransactions
            ]
          }));
        }
      } else if (link.target_type === 'booking') {
        setState((prev) => ({
          ...prev,
          bookings: prev.bookings.map((b) =>
            b.id === link.target_id
              ? {
                  ...b,
                  advance_paise: b.advance_paise + link.amount_paise,
                  online_advance_paise: b.online_advance_paise + link.amount_paise,
                  balance_paise: Math.max(0, b.total_paise - (b.advance_paise + link.amount_paise))
                }
              : b
          ),
          upiTransactions: [
            {
              id: generateId('upi'),
              account_id: prev.accounts.find((a) => a.is_default)?.id || 'acc-upi-1',
              date,
              direction: 'in',
              amount_paise: link.amount_paise,
              person_name: link.party_name,
              description: `Booking online payment ${link.target_ref}`,
              utr_ref: link.provider_link_id,
              source: 'payment_link',
              reference_no: link.target_ref,
              created_at: now,
              created_by: 'webhook',
              updated_at: now,
              deleted_at: null
            },
            ...prev.upiTransactions
          ]
        }));
      }

      setState((prev) => ({
        ...prev,
        paymentLinks: prev.paymentLinks.map((l) => (l.id === paymentLinkId ? { ...l, status: 'paid', paid_at: now } : l)),
        auditLog: appendAudit(prev, 'payment_webhook', 'upi', link.id, `Webhook PAID ${formatINR(link.amount_paise)} – ${link.target_ref}`)
      }));
      notify(`Webhook received: ${formatINR(link.amount_paise)} marked PAID!`);
    },
    [appendAudit, notify, recordLedgerPayment, state.ledgerEntries, state.paymentLinks]
  );

  // Reminders & Daily Reports
  const updateReminderTemplate = useCallback(
    (id: string, patch: Partial<ReminderTemplate>) => {
      setState((prev) => ({
        ...prev,
        reminderTemplates: prev.reminderTemplates.map((rt) => (rt.id === id ? { ...rt, ...patch } : rt))
      }));
      notify('Reminder template updated');
    },
    [notify]
  );

  const markReminderRead = useCallback((id: string) => {
    setState((prev) => ({ ...prev, reminders: prev.reminders.map((r) => (r.id === id ? { ...r, read: true } : r)) }));
  }, []);

  const markAllRemindersRead = useCallback(() => {
    setState((prev) => ({ ...prev, reminders: prev.reminders.map((r) => ({ ...r, read: true })) }));
  }, []);

  const generateDailyReport = useCallback(
    (date: string = todayIST()): DailyReport => {
      const sales_paise = state.sales.filter((s) => !s.deleted_at && s.date === date).reduce((sum, s) => sum + s.total_paise, 0);
      const purchases_paise = state.purchases.filter((p) => !p.deleted_at && p.date === date).reduce((sum, p) => sum + p.total_paise, 0);
      const cashDay = getOrCreateCashDay(date);
      const cash_balance_paise = cashDay.closing_balance_paise;
      const upi_in_paise = state.upiTransactions.filter((t) => !t.deleted_at && t.date === date && t.direction === 'in').reduce((s, t) => s + t.amount_paise, 0);
      const upi_out_paise = state.upiTransactions.filter((t) => !t.deleted_at && t.date === date && t.direction === 'out').reduce((s, t) => s + t.amount_paise, 0);
      const receivable_paise = state.ledgerEntries.filter((l) => !l.deleted_at && l.entry_type === 'credit').reduce((s, l) => s + l.balance_paise, 0);
      const payable_paise = state.ledgerEntries.filter((l) => !l.deleted_at && l.entry_type === 'debit').reduce((s, l) => s + l.balance_paise, 0);
      const low_stock_count = state.items.filter((it) => !it.deleted_at && Object.values(it.stock_by_location).reduce((a, b) => a + b, 0) <= it.min_stock_alert).length;
      const todayAtt = state.attendance.filter((a) => a.date === date && !a.deleted_at);
      const present_count = todayAtt.filter((a) => a.status === 'present').length;
      const absent_count = todayAtt.filter((a) => a.status === 'absent').length;

      const summary_text = [
        `*${state.shopProfile.shop_name_primary} & ${state.shopProfile.shop_name_secondary}*`,
        `Daily Report – ${date.split('-').reverse().join('/')}`,
        `----------------------`,
        `Sales: ${formatINR(sales_paise)}`,
        `Purchases: ${formatINR(purchases_paise)}`,
        `Cash Closing: ${formatINR(cash_balance_paise)}`,
        `UPI In: ${formatINR(upi_in_paise)} | Out: ${formatINR(upi_out_paise)}`,
        `Receivable (Udhaar): ${formatINR(receivable_paise)}`,
        `Payable: ${formatINR(payable_paise)}`,
        `Low Stock Alerts: ${low_stock_count}`,
        `Attendance: ${present_count} Present / ${absent_count} Absent`
      ].join('\n');

      const now = new Date().toISOString();
      const report: DailyReport = {
        id: generateId('dr'),
        report_date: date,
        sales_paise,
        purchases_paise,
        cash_balance_paise,
        upi_in_paise,
        upi_out_paise,
        receivable_paise,
        payable_paise,
        low_stock_count,
        present_count,
        absent_count,
        summary_text,
        sent_mode: state.shopProfile.reminder_mode,
        created_at: now,
        created_by: currentUser?.id || 'system',
        updated_at: now,
        deleted_at: null
      };

      setState((prev) => ({
        ...prev,
        dailyReports: [report, ...prev.dailyReports.filter((r) => r.report_date !== date)]
      }));
      notify('Daily report generated');
      return report;
    },
    [currentUser, getOrCreateCashDay, notify, state.attendance, state.items, state.ledgerEntries, state.purchases, state.sales, state.shopProfile, state.upiTransactions]
  );

  const setGmailConnected = useCallback(
    (connected: boolean) => {
      setState((prev) => ({ ...prev, gmailConnected: connected }));
      notify(connected ? 'Gmail connected (read-only mode)' : 'Gmail disconnected');
    },
    [notify]
  );

  // Soft delete / Restore / Permanent delete
  const softDelete = useCallback(
    (table: SoftDeleteTable, id: string, label: string) => {
      if (!isOwner) {
        notify('Only the Owner can delete records.', 'error');
        return;
      }
      const now = new Date().toISOString();
      setState((prev) => {
        const list = prev[table] as any[];
        return {
          ...prev,
          [table]: list.map((r) =>
            r.id === id ? { ...r, deleted_at: now, deleted_by: currentUser?.id, deleted_table: table, deleted_label: label } : r
          ),
          auditLog: appendAudit(prev, 'soft_delete', table, id, label)
        };
      });
      notify(`Moved "${label}" to Recycle Bin`);
    },
    [appendAudit, currentUser, isOwner, notify]
  );

  const restoreRecord = useCallback(
    (table: SoftDeleteTable, id: string) => {
      if (!isOwner) return;
      setState((prev) => {
        const list = prev[table] as any[];
        return {
          ...prev,
          [table]: list.map((r) => (r.id === id ? { ...r, deleted_at: null, deleted_by: null } : r)),
          auditLog: appendAudit(prev, 'restore', table, id, `Restored from ${table}`)
        };
      });
      notify('Record restored');
    },
    [appendAudit, isOwner, notify]
  );

  const permanentDelete = useCallback(
    (table: SoftDeleteTable, id: string, password: string) => {
      if (!isOwner) return { ok: false, error: 'Only Owner can permanently delete.' };
      if (!password || (password !== state.ownerPasswordHash && password.length < 4)) {
        return { ok: false, error: `Invalid Owner password. (Demo default: ${state.ownerPasswordHash})` };
      }
      setState((prev) => {
        const list = prev[table] as any[];
        return {
          ...prev,
          [table]: list.filter((r) => r.id !== id),
          auditLog: appendAudit(prev, 'permanent_delete', table, id, `Permanently deleted from ${table}`)
        };
      });
      notify('Record permanently deleted');
      return { ok: true };
    },
    [appendAudit, isOwner, notify, state.ownerPasswordHash]
  );

  const logBackup = useCallback(
    (sizeBytes: number, trigger: 'manual' | 'scheduled'): BackupRecord => {
      const now = new Date().toISOString();
      const record_count =
        state.items.length +
        state.sales.length +
        state.purchases.length +
        state.ledgerEntries.length +
        state.employees.length +
        state.upiTransactions.length;
      const bk: BackupRecord = {
        id: generateId('bk'),
        filename: `krishna_backup_${todayIST()}.json`,
        created_at: now,
        created_by: currentUser?.id || 'system',
        size_bytes: sizeBytes,
        record_count,
        trigger,
        status: 'success'
      };
      setState((prev) => ({
        ...prev,
        backups: [bk, ...prev.backups],
        auditLog: appendAudit(prev, 'backup', 'database_backup', bk.id, bk.filename)
      }));
      notify('Backup completed and logged');
      return bk;
    },
    [appendAudit, currentUser, notify, state.employees.length, state.items.length, state.ledgerEntries.length, state.purchases.length, state.sales.length, state.upiTransactions.length]
  );

  const syncPendingQueue = useCallback(() => {
    if (!isOnline) {
      notify('Still offline. Connect to internet to sync.', 'error');
      return;
    }
    if (isSupabaseConfigured && supabase) {
      setCloudSyncStatus('syncing');
      const nextVersion = cloudVersionRef.current + 1;
      pushCloudState(latestStateRef.current, currentUserId || 'shop', nextVersion)
        .then((res) => {
          if (res) {
            cloudVersionRef.current = res.version;
            setLastCloudSyncedAt(res.updated_at);
          }
          setCloudSyncStatus('synced');
          setPendingSyncQueue([]);
          notify('Synced to Supabase Cloud!');
        })
        .catch(() => {
          setCloudSyncStatus('error');
          notify('Cloud sync failed. Will retry automatically.', 'error');
        });
      return;
    }
    setPendingSyncQueue([]);
    notify('All pending changes synced!');
  }, [isOnline, notify, currentUserId]);

  const resetDemoData = useCallback(() => {
    clearPersistedState();
    const fresh = createSeedState();
    setState(fresh);
    setCurrentUserId('user-owner-1');
    saveUserId('user-owner-1');
    notify('Demo data reset to defaults');
  }, [notify]);

  const updateLedgerEntry = useCallback(
    (id: string, patch: Partial<LedgerEntry>) => {
      if (!isOwner) { notify('Only Owner can edit report entries.', 'error'); return; }
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        ledgerEntries: prev.ledgerEntries.map((l) => {
          if (l.id !== id) return l;
          const nextAmt = patch.amount_paise !== undefined ? Math.max(0, patch.amount_paise) : l.amount_paise;
          const nextPaid = patch.paid_paise !== undefined ? Math.max(0, patch.paid_paise) : l.paid_paise;
          const bal = Math.max(0, nextAmt - nextPaid);
          const status = bal === 0 ? 'paid' : nextPaid > 0 ? 'partial' : 'pending';
          return { ...l, ...patch, amount_paise: nextAmt, paid_paise: nextPaid, balance_paise: bal, status, updated_at: now };
        }),
        auditLog: appendAudit(prev, 'update', 'ledger', id, patch.party_name || 'Edited from Reports')
      }));
      notify('Ledger entry updated');
    },
    [appendAudit, isOwner, notify]
  );

  const updateUpiTransaction = useCallback(
    (id: string, patch: Partial<UpiTransaction>) => {
      if (!isOwner) { notify('Only Owner can edit report entries.', 'error'); return; }
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        upiTransactions: prev.upiTransactions.map((tx) => (tx.id === id ? { ...tx, ...patch, updated_at: now } : tx)),
        auditLog: appendAudit(prev, 'update', 'upi', id, patch.person_name || 'Edited from Reports')
      }));
      notify('UPI transaction updated');
    },
    [appendAudit, isOwner, notify]
  );

  const updatePayslip = useCallback(
    (id: string, patch: Partial<Payslip>) => {
      if (!isOwner) { notify('Only Owner can edit report entries.', 'error'); return; }
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        payslips: prev.payslips.map((ps) => {
          if (ps.id !== id) return ps;
          const gross = patch.gross_paise !== undefined ? patch.gross_paise : ps.gross_paise;
          const adv = patch.advance_deducted_paise !== undefined ? patch.advance_deducted_paise : ps.advance_deducted_paise;
          return { ...ps, ...patch, gross_paise: gross, advance_deducted_paise: adv, net_pay_paise: Math.max(0, gross - adv), updated_at: now };
        }),
        auditLog: appendAudit(prev, 'update', 'payslips', id, 'Edited from Reports')
      }));
      notify('Payslip updated');
    },
    [appendAudit, isOwner, notify]
  );

  const updateCashDay = useCallback(
    (date: string, patch: Partial<CashCounterDay>) => {
      if (!isOwner) { notify('Only Owner can edit report entries.', 'error'); return; }
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        cashCounterDays: prev.cashCounterDays.map((d) => {
          if (d.date !== date) return d;
          const opening = patch.opening_balance_paise ?? d.opening_balance_paise;
          const cin = patch.cash_in_paise ?? d.cash_in_paise;
          const cout = patch.cash_out_paise ?? d.cash_out_paise;
          return { ...d, ...patch, opening_balance_paise: opening, cash_in_paise: cin, cash_out_paise: cout, closing_balance_paise: opening + cin - cout, updated_at: now };
        }),
        auditLog: appendAudit(prev, 'update', 'cash_counter', date, 'Edited from Reports')
      }));
      notify('Cash counter day updated');
    },
    [appendAudit, isOwner, notify]
  );

  const value: AppContextValue = {
    state,
    currentUser,
    isOnline,
    isSupabaseLive: isSupabaseConfigured,
    cloudSyncStatus,
    lastCloudSyncedAt,
    pendingSyncQueue,
    toast,
    clearToast: () => setToast(null),
    notify,
    loginAsUser,
    loginWithCredentials,
    registerUserRequest,
    bootstrapOwnerPassword,
    loginWithGoogle,
    logout,
    isOwner,
    hasPermission,
    canViewItem,
    canViewOwnerContact,
    setLanguage,
    updateShopProfile,
    updateProfile,
    createUser,
    removeUser,
    addLocation,
    addCategory,
    updateCategory,
    deleteCategory,
    addItem,
    updateItem,
    addQrCode,
    deleteQrCode,
    addTransport,
    updateTransport,
    addStockMovement,
    transferStock,
    generateCatalogueLink,
    toggleCatalogueLink,
    addParty,
    updateParty,
    createSale,
    updateSale,
    createPurchase,
    updatePurchase,
    createReturn,
    updateReturn,
    createBooking,
    updateBooking,
    convertBookingToSale,
    cancelBooking,
    updateLedgerEntry,
    updateUpiTransaction,
    updatePayslip,
    updateCashDay,
    addLedgerEntry,
    recordLedgerPayment,
    addEmployee,
    updateEmployee,
    setAttendance,
    markAllPresent,
    addAdvance,
    generatePayslip,
    markPayslipPaid,
    getOrCreateCashDay,
    addCashEntry,
    toggleCashDayLock,
    addTempMoney,
    recordTempMoneyReturn,
    addAccount,
    addUpiTransaction,
    importUpiTransactions,
    createPaymentLink,
    simulatePaymentWebhookPaid,
    updateReminderTemplate,
    markReminderRead,
    markAllRemindersRead,
    generateDailyReport,
    setGmailConnected,
    softDelete,
    restoreRecord,
    permanentDelete,
    logBackup,
    syncPendingQueue,
    resetDemoData
  };

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
};

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
