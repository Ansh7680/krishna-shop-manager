export type LanguageCode = 'en' | 'hi' | 'gu';

export type UserRole = 'owner' | 'manager' | 'accountant' | 'staff';

export type PermissionAction = 'none' | 'view' | 'add' | 'edit' | 'delete';

export type ModuleKey =
  | 'dashboard'
  | 'inventory'
  | 'stock_transfer'
  | 'sales'
  | 'purchases'
  | 'returns'
  | 'bookings'
  | 'ledger'
  | 'employees'
  | 'attendance'
  | 'advances'
  | 'payslips'
  | 'cash_counter'
  | 'temp_money'
  | 'accounts'
  | 'upi'
  | 'reminders'
  | 'reports'
  | 'gmail'
  | 'shop_profile'
  | 'database_backup'
  | 'users';

export const ALL_MODULES: ModuleKey[] = [
  'dashboard',
  'inventory',
  'stock_transfer',
  'sales',
  'purchases',
  'returns',
  'bookings',
  'ledger',
  'employees',
  'attendance',
  'advances',
  'payslips',
  'cash_counter',
  'temp_money',
  'accounts',
  'upi',
  'reminders',
  'reports',
  'gmail',
  'shop_profile',
  'database_backup',
  'users'
];

export const PERMISSION_RANK: Record<PermissionAction, number> = {
  none: 0,
  view: 1,
  add: 2,
  edit: 3,
  delete: 4
};

export interface BaseRecord {
  id: string;
  created_at: string;
  created_by: string;
  updated_at: string;
  deleted_at: string | null;
  deleted_by?: string | null;
  deleted_table?: string;
  deleted_label?: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  password?: string; // demo/local password set by Owner
  pending_approval?: boolean; // true when user signed up and awaits Owner access
  language: LanguageCode;
  active: boolean;
  can_view_owner_contact: boolean;
  permissions: Record<ModuleKey, PermissionAction>;
  allowed_item_ids: string[] | null; // null = all items
  allowed_category_ids: string[] | null;
  session_timeout_minutes: number;
  created_at: string;
  last_login_at?: string;
}

export interface ShopQrCode {
  id: string;
  label: string;
  upi_id?: string;
  image_url?: string; // uploaded QR image (compressed data URL)
  is_default?: boolean;
}

export interface ShopProfile {
  id: string;
  shop_name_primary: string;
  shop_name_secondary: string;
  gst_number: string;
  gst_number_secondary?: string;
  address: string;
  phone: string;
  email: string;
  upi_id: string;
  qr_codes?: ShopQrCode[];
  owner_name: string;
  owner_mobile: string;
  bill_terms: string;
  extra_instructions: string;
  logo_url: string;
  bill_prefix: string;
  payment_provider: 'razorpay' | 'cashfree';
  reminder_mode: 'manual' | 'twilio';
  daily_report_time: string; // HH:MM IST
  daily_report_whatsapp: string;
  gmail_filter_keywords: string;
  gmail_filter_senders: string;
  session_timeout_minutes: number;
  updated_at: string;
}

export interface Location extends BaseRecord {
  name: string;
  code: string;
  address: string;
  is_default: boolean;
}

export interface ItemCategory extends BaseRecord {
  name: string;
  description?: string;
}

export interface Item extends BaseRecord {
  name: string;
  sku: string;
  category_id: string;
  unit: string;
  purchase_price_paise: number;
  selling_price_paise: number;
  opening_stock: number;
  stock_by_location: Record<string, number>;
  min_stock_alert: number;
  hsn_code: string;
  gst_percent: number;
  photos: string[]; // base64 data URLs in demo mode, Storage paths/signed URLs in Supabase
  show_in_catalogue: boolean;
  description?: string;
}

export type StockMovementType =
  | 'opening'
  | 'purchase'
  | 'sale'
  | 'transfer_in'
  | 'transfer_out'
  | 'adjustment'
  | 'sale_return'
  | 'purchase_return';

export interface StockMovement extends BaseRecord {
  item_id: string;
  location_id: string;
  movement_type: StockMovementType;
  quantity: number; // positive for in, negative for out
  reference_type?: string;
  reference_id?: string;
  reference_no?: string;
  note?: string;
}

export interface StockTransfer extends BaseRecord {
  transfer_no: string;
  item_id: string;
  from_location_id: string;
  to_location_id: string;
  quantity: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface CatalogueLink extends BaseRecord {
  token: string;
  title: string;
  show_prices: boolean;
  active: boolean;
  expires_at?: string | null;
  item_ids?: string[] | null;
}

export interface Party extends BaseRecord {
  name: string;
  party_type: 'customer' | 'supplier' | 'both';
  company_name?: string;
  mobile_1: string;
  mobile_2?: string;
  mobile_3?: string;
  gst_number?: string;
  address?: string;
  witness_name?: string;
  witness_mobile?: string;
  notes?: string;
}

export interface BillLineItem {
  id: string;
  item_id: string;
  item_name: string;
  hsn_code: string;
  unit: string;
  location_id: string;
  quantity: number;
  rate_paise: number;
  discount_paise: number;
  gst_percent: number;
  taxable_paise: number;
  gst_paise: number;
  line_total_paise: number;
}

export type PaymentMode = 'cash' | 'online' | 'split' | 'credit';

export interface Sale extends BaseRecord {
  bill_no: string;
  date: string; // YYYY-MM-DD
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
  subtotal_paise: number;
  discount_paise: number;
  gst_total_paise: number;
  weight_charge_paise?: number;
  wages_charge_paise?: number;
  round_off_paise: number;
  total_paise: number;
  payment_mode: PaymentMode;
  cash_amount_paise: number;
  online_amount_paise: number;
  credit_amount_paise: number;
  paid_paise: number;
  balance_paise: number;
  account_id?: string;
  booking_id?: string;
  notes?: string;
}

export interface Purchase extends BaseRecord {
  bill_no: string;
  supplier_bill_no?: string;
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
  subtotal_paise: number;
  discount_paise: number;
  gst_total_paise: number;
  weight_charge_paise?: number;
  wages_charge_paise?: number;
  round_off_paise: number;
  total_paise: number;
  payment_mode: PaymentMode;
  cash_amount_paise: number;
  online_amount_paise: number;
  credit_amount_paise: number;
  paid_paise: number;
  balance_paise: number;
  account_id?: string;
  notes?: string;
}

export interface BillReturn extends BaseRecord {
  return_type: 'sale_return' | 'purchase_return';
  note_no: string; // Credit note CN/... or Debit note DN/...
  original_bill_id: string;
  original_bill_no: string;
  party_id: string;
  party_name: string;
  party_mobile?: string;
  party_gst?: string;
  shop_name_used?: string;
  shop_gst_used?: string;
  date: string;
  items: BillLineItem[];
  subtotal_paise?: number;
  discount_paise?: number;
  gst_total_paise?: number;
  weight_charge_paise?: number;
  wages_charge_paise?: number;
  round_off_paise?: number;
  total_paise: number;
  reason: string;
}

export type BookingStatus = 'booked' | 'delivered' | 'cancelled';

export interface Booking extends BaseRecord {
  booking_no: string;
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
  subtotal_paise?: number;
  discount_paise?: number;
  gst_total_paise?: number;
  weight_charge_paise?: number;
  wages_charge_paise?: number;
  round_off_paise?: number;
  total_paise: number;
  advance_paise: number;
  balance_paise: number;
  booking_date: string;
  expected_delivery_date: string;
  status: BookingStatus;
  payment_mode: 'cash' | 'online' | 'split';
  cash_advance_paise: number;
  online_advance_paise: number;
  account_id?: string;
  converted_sale_id?: string;
  notes?: string;
}

export type LedgerType = 'credit' | 'debit'; // credit = receivable (party owes us), debit = payable (we owe party)
export type LedgerStatus = 'pending' | 'partial' | 'paid';

export interface LedgerPayment {
  id: string;
  ledger_entry_id: string;
  amount_paise: number;
  date: string;
  mode: 'cash' | 'upi' | 'bank';
  account_id?: string;
  note?: string;
  created_at: string;
  created_by: string;
}

export interface LedgerEntry extends BaseRecord {
  party_id: string;
  party_name: string;
  company_name?: string;
  mobile_1: string;
  mobile_2?: string;
  mobile_3?: string;
  witness_name?: string;
  witness_mobile?: string;
  date: string;
  due_date?: string;
  entry_type: LedgerType;
  amount_paise: number;
  paid_paise: number;
  balance_paise: number;
  status: LedgerStatus;
  reference_type?: string;
  reference_id?: string;
  reference_no?: string;
  notes?: string;
  payments: LedgerPayment[];
}

export interface Employee extends BaseRecord {
  name: string;
  phone: string;
  role: string;
  pay_type: 'daily' | 'monthly';
  wage_paise: number; // per day or per month
  joining_date: string;
  photo_url?: string;
  active: boolean;
  notes?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'half_day';

export interface AttendanceRecord extends BaseRecord {
  employee_id: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  overtime_hours: number;
  notes?: string;
}

export interface AdvanceRecord extends BaseRecord {
  employee_id: string;
  employee_name: string;
  date: string;
  amount_paise: number;
  remaining_paise: number;
  reason: string;
  monthly_instalment_paise: number;
  mode: 'cash' | 'upi' | 'bank';
  settled: boolean;
}

export interface Payslip extends BaseRecord {
  payslip_no: string;
  employee_id: string;
  employee_name: string;
  employee_role: string;
  month: string; // YYYY-MM
  present_days: number;
  half_days: number;
  absent_days: number;
  effective_days: number;
  overtime_hours: number;
  base_earned_paise: number;
  overtime_paise: number;
  gross_paise: number;
  advance_deducted_paise: number;
  net_pay_paise: number;
  paid: boolean;
  paid_date?: string;
  paid_mode?: 'cash' | 'upi' | 'bank';
  account_id?: string;
  notes?: string;
}

export interface CashCounterEntry {
  id: string;
  direction: 'in' | 'out';
  amount_paise: number;
  category: 'sale' | 'purchase' | 'ledger' | 'booking' | 'salary' | 'advance' | 'expense' | 'manual' | 'temp_money';
  description: string;
  reference_no?: string;
  created_at: string;
  created_by: string;
}

export interface CashCounterDay extends BaseRecord {
  date: string; // YYYY-MM-DD
  opening_balance_paise: number;
  cash_in_paise: number;
  cash_out_paise: number;
  closing_balance_paise: number;
  locked: boolean;
  locked_at?: string;
  locked_by?: string;
  entries: CashCounterEntry[];
  notes?: string;
}

export interface TempMoneyReturn {
  id: string;
  date: string;
  amount_paise: number;
  note?: string;
  created_at: string;
}

export interface TempMoney extends BaseRecord {
  person_name: string;
  phone?: string;
  amount_paise: number;
  returned_paise: number;
  balance_paise: number;
  date: string;
  expected_return_date?: string;
  purpose: string;
  status: 'pending' | 'partial' | 'returned';
  returns: TempMoneyReturn[];
}

export interface Account extends BaseRecord {
  name: string;
  account_type: 'cash' | 'bank' | 'upi';
  bank_name?: string;
  account_number_last4?: string;
  ifsc?: string;
  upi_id?: string;
  opening_balance_paise: number;
  is_default: boolean;
  active: boolean;
}

export interface UpiTransaction extends BaseRecord {
  account_id: string;
  date: string;
  direction: 'in' | 'out';
  amount_paise: number;
  person_name: string;
  description: string;
  utr_ref?: string;
  source: 'manual' | 'sale' | 'purchase' | 'ledger' | 'booking' | 'salary' | 'payment_link' | 'csv_import';
  reference_no?: string;
  import_hash?: string;
}

export interface PaymentLinkRecord extends BaseRecord {
  provider: 'razorpay' | 'cashfree';
  provider_link_id: string;
  short_url: string;
  target_type: 'sale' | 'ledger' | 'booking';
  target_id: string;
  target_ref: string;
  party_name: string;
  party_mobile?: string;
  amount_paise: number;
  status: 'created' | 'paid' | 'expired' | 'cancelled';
  paid_at?: string;
  mode: 'sandbox' | 'live';
}

export type ReminderType = 'ledger_due' | 'booking_delivery' | 'low_stock' | 'salary_day' | 'pending_payment';

export interface ReminderTemplate {
  id: string;
  type: ReminderType;
  enabled: boolean;
  templates: Record<LanguageCode, string>;
}

export interface Reminder extends BaseRecord {
  type: ReminderType;
  title: string;
  message: string;
  due_date: string;
  party_name?: string;
  party_mobile?: string;
  amount_paise?: number;
  reference_id?: string;
  read: boolean;
  sent_via?: 'whatsapp' | 'sms' | 'in_app';
  sent_at?: string;
}

export interface DailyReport extends BaseRecord {
  report_date: string; // YYYY-MM-DD
  sales_paise: number;
  purchases_paise: number;
  cash_balance_paise: number;
  upi_in_paise: number;
  upi_out_paise: number;
  receivable_paise: number;
  payable_paise: number;
  low_stock_count: number;
  present_count: number;
  absent_count: number;
  summary_text: string;
  sent_at?: string;
  sent_mode?: 'manual' | 'twilio';
}

export interface GmailEmail {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  body_preview: string;
  category: 'krishna_traders' | 'wages' | 'supplier' | 'bank';
  read: boolean;
}

export interface LoginHistoryRecord {
  id: string;
  user_id: string;
  email: string;
  role: UserRole;
  timestamp: string;
  device: string;
  status: 'success' | 'failed';
}

export interface AuditLogRecord {
  id: string;
  user_id: string;
  user_email: string;
  action: 'create' | 'update' | 'soft_delete' | 'restore' | 'permanent_delete' | 'lock' | 'unlock' | 'permission_change' | 'backup' | 'payment_webhook' | 'login';
  module: string;
  record_id?: string;
  record_label?: string;
  old_value?: any;
  new_value?: any;
  timestamp: string;
}

export interface BackupRecord {
  id: string;
  filename: string;
  created_at: string;
  created_by: string;
  size_bytes: number;
  record_count: number;
  trigger: 'manual' | 'scheduled';
  status: 'success' | 'failed';
}

export interface TransportItemLine {
  id: string;
  item_id?: string;
  item_name: string;
  quantity: number;
  unit: string;
}

export interface TransportEntry extends BaseRecord {
  transport_no: string;
  date: string; // YYYY-MM-DD
  direction: 'incoming' | 'outgoing';
  vehicle_number: string; // Number plate e.g. GJ-05-AB-1234
  transporter_name: string;
  driver_name?: string;
  driver_mobile?: string;
  party_name?: string;
  lr_bilty_no?: string;
  from_location?: string;
  to_location?: string;
  freight_charge_paise: number;
  status: 'in_transit' | 'received' | 'delivered';
  items: TransportItemLine[];
  notes?: string;
}

export interface OfflineQueueItem {
  id: string;
  action: string;
  payload: any;
  created_at: string;
  retries: number;
}
