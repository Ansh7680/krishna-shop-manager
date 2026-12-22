import {
  ALL_MODULES,
  Account,
  AdvanceRecord,
  AttendanceRecord,
  AuditLogRecord,
  BackupRecord,
  BillReturn,
  Booking,
  CashCounterDay,
  CatalogueLink,
  DailyReport,
  Employee,
  GmailEmail,
  Item,
  ItemCategory,
  LedgerEntry,
  Location,
  LoginHistoryRecord,
  ModuleKey,
  Party,
  PaymentLinkRecord,
  Payslip,
  PermissionAction,
  Profile,
  Purchase,
  Reminder,
  ReminderTemplate,
  Sale,
  ShopProfile,
  StockMovement,
  StockTransfer,
  TempMoney,
  TransportEntry,
  UpiTransaction
} from '@/types';
import { calculateBillLine, calculateBillTotals, formatBillNumber, todayIST, currentMonthIST } from '@/lib/format';

function makeProductSvg(title: string, subtitle: string, bg: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="${accent}"/></linearGradient></defs>
    <rect width="400" height="300" fill="url(#g)"/>
    <rect x="24" y="24" width="352" height="252" rx="20" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
    <circle cx="200" cy="112" r="42" fill="rgba(255,255,255,0.22)"/>
    <rect x="176" y="88" width="48" height="48" rx="10" fill="rgba(255,255,255,0.85)"/>
    <text x="200" y="198" text-anchor="middle" font-family="Noto Sans, sans-serif" font-weight="800" font-size="22" fill="#ffffff">${title}</text>
    <text x="200" y="228" text-anchor="middle" font-family="Noto Sans, sans-serif" font-weight="600" font-size="14" fill="rgba(255,255,255,0.88)">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildPermissions(preset: 'owner' | 'manager' | 'accountant' | 'staff'): Record<ModuleKey, PermissionAction> {
  const perms = {} as Record<ModuleKey, PermissionAction>;
  ALL_MODULES.forEach((m) => {
    if (preset === 'owner') {
      perms[m] = 'delete';
    } else if (preset === 'manager') {
      if (['gmail', 'shop_profile', 'database_backup', 'users', 'upi', 'accounts'].includes(m)) perms[m] = 'none';
      else if (['dashboard', 'reports'].includes(m)) perms[m] = 'view';
      else perms[m] = 'edit';
    } else if (preset === 'accountant') {
      if (['gmail', 'shop_profile', 'database_backup', 'users'].includes(m)) perms[m] = 'none';
      else if (['ledger', 'sales', 'purchases', 'returns', 'cash_counter', 'temp_money', 'payslips', 'advances'].includes(m)) perms[m] = 'edit';
      else perms[m] = 'view';
    } else {
      // Staff default: ONLY Inventory with Add stock & view items
      perms[m] = m === 'inventory' ? 'add' : 'none';
    }
  });
  return perms;
}

export interface AppState {
  shopProfile: ShopProfile;
  profiles: Profile[];
  locations: Location[];
  categories: ItemCategory[];
  items: Item[];
  stockMovements: StockMovement[];
  stockTransfers: StockTransfer[];
  catalogueLinks: CatalogueLink[];
  parties: Party[];
  sales: Sale[];
  purchases: Purchase[];
  returns: BillReturn[];
  bookings: Booking[];
  ledgerEntries: LedgerEntry[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  advances: AdvanceRecord[];
  payslips: Payslip[];
  cashCounterDays: CashCounterDay[];
  tempMoney: TempMoney[];
  accounts: Account[];
  upiTransactions: UpiTransaction[];
  paymentLinks: PaymentLinkRecord[];
  reminderTemplates: ReminderTemplate[];
  reminders: Reminder[];
  dailyReports: DailyReport[];
  gmailConnected: boolean;
  gmailEmails: GmailEmail[];
  loginHistory: LoginHistoryRecord[];
  auditLog: AuditLogRecord[];
  backups: BackupRecord[];
  transports: TransportEntry[];
  ownerPasswordHash: string; // demo-only password check for permanent delete
}

const now = new Date().toISOString();
const today = todayIST();
const thisMonth = currentMonthIST();

function daysAgo(n: number): string {
  const d = new Date(`${today}T12:00:00+05:30`);
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function daysAhead(n: number): string {
  const d = new Date(`${today}T12:00:00+05:30`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export function createSeedState(): AppState {
  const ownerId = 'user-owner-1';
  const locShop = 'loc-shop';
  const locGodown = 'loc-godown';

  const catPlywood = 'cat-plywood';
  const catHardware = 'cat-hardware';
  const catPaints = 'cat-paints';
  const catLaminates = 'cat-laminates';
  const catPipes = 'cat-pipes';

  const sampleSaleLine1 = calculateBillLine({
    id: 'sl-1',
    item_id: 'item-ply-18',
    item_name: 'CenturyPly 18mm BWP Plywood',
    hsn_code: '4412',
    unit: 'sheet',
    location_id: locShop,
    quantity: 4,
    rate_paise: 245000,
    discount_paise: 0,
    gst_percent: 18
  });
  const sampleSaleLine2 = calculateBillLine({
    id: 'sl-2',
    item_id: 'item-lam-teak',
    item_name: 'Merino Matte Teak Laminate 1mm',
    hsn_code: '4823',
    unit: 'sheet',
    location_id: locShop,
    quantity: 3,
    rate_paise: 145000,
    discount_paise: 15000,
    gst_percent: 18
  });
  const sampleSaleTotals = calculateBillTotals([sampleSaleLine1, sampleSaleLine2], 0);

  const sale2Line = calculateBillLine({
    id: 'sl-3',
    item_id: 'item-paint-ap',
    item_name: 'Asian Paints Royale Luxury 20L',
    hsn_code: '3209',
    unit: 'bucket',
    location_id: locGodown,
    quantity: 2,
    rate_paise: 820000,
    discount_paise: 0,
    gst_percent: 18
  });
  const sale2Totals = calculateBillTotals([sale2Line], 0);

  const purchLine = calculateBillLine({
    id: 'pl-1',
    item_id: 'item-fevicol',
    item_name: 'Fevicol SH Synthetic Adhesive 5kg',
    hsn_code: '3506',
    unit: 'bucket',
    location_id: locGodown,
    quantity: 12,
    rate_paise: 118000,
    discount_paise: 0,
    gst_percent: 18
  });
  const purchTotals = calculateBillTotals([purchLine], 0);

  const bookingLine = calculateBillLine({
    id: 'bl-1',
    item_id: 'item-ply-18',
    item_name: 'CenturyPly 18mm BWP Plywood',
    hsn_code: '4412',
    unit: 'sheet',
    location_id: locGodown,
    quantity: 10,
    rate_paise: 245000,
    discount_paise: 0,
    gst_percent: 18
  });
  const bookingTotals = calculateBillTotals([bookingLine], 0);

  return {
    ownerPasswordHash: 'krishna123',
    shopProfile: {
      id: 'shop-1',
      shop_name_primary: 'KRISHNA TRADERS',
      shop_name_secondary: 'KRISHNA INTERIOR',
      gst_number: '24ABCPK1234F1Z5',
      gst_number_secondary: '',
      address: 'Shop No. 12, Station Road, Near GIDC Circle, Surat, Gujarat – 395003',
      phone: '+91 98250 12345',
      email: 'anshmistry10608@gmail.com',
      upi_id: 'krishnatraders@okicici',
      qr_codes: [
        { id: 'qr-default-1', label: 'Krishna Traders UPI', upi_id: 'krishnatraders@okicici', is_default: true }
      ],
      owner_name: 'Ansh Mistry',
      owner_mobile: '+91 98250 12345',
      bill_terms:
        '1. Goods once sold will not be taken back without original bill.\n2. Interest @18% p.a. will be charged on delayed payments after due date.\n3. Subject to Surat Jurisdiction only.',
      extra_instructions: 'Please check material count and finish at the time of delivery.',
      logo_url: '',
      bill_prefix: 'KT',
      payment_provider: 'razorpay',
      reminder_mode: 'manual',
      daily_report_time: '20:00',
      daily_report_whatsapp: '+91 98250 12345',
      gmail_filter_keywords: 'Krishna Traders, Krishna Interior, wage, salary, invoice, plywood, payment',
      gmail_filter_senders: '',
      session_timeout_minutes: 30,
      updated_at: now
    },
    profiles: [
      {
        id: ownerId,
        email: 'anshmistry10608@gmail.com',
        full_name: 'Ansh Mistry',
        phone: '+91 98250 12345',
        role: 'owner',
        password: 'krishna123',
        language: 'en',
        active: true,
        can_view_owner_contact: true,
        permissions: buildPermissions('owner'),
        allowed_item_ids: null,
        allowed_category_ids: null,
        session_timeout_minutes: 30,
        created_at: now,
        last_login_at: now
      },
      {
        id: 'user-manager-1',
        email: 'manager@krishnatraders.in',
        full_name: 'Rajesh Patel',
        phone: '+91 98251 22334',
        role: 'manager',
        password: 'manager123',
        language: 'en',
        active: true,
        can_view_owner_contact: false,
        permissions: buildPermissions('manager'),
        allowed_item_ids: null,
        allowed_category_ids: null,
        session_timeout_minutes: 30,
        created_at: now
      },
      {
        id: 'user-accountant-1',
        email: 'accounts@krishnatraders.in',
        full_name: 'Meena Shah',
        phone: '+91 98252 33445',
        role: 'accountant',
        language: 'gu',
        active: true,
        can_view_owner_contact: false,
        permissions: buildPermissions('accountant'),
        allowed_item_ids: null,
        allowed_category_ids: null,
        session_timeout_minutes: 30,
        created_at: now
      },
      {
        id: 'user-staff-1',
        email: 'staff@krishnatraders.in',
        full_name: 'Suresh Yadav',
        phone: '+91 98253 44556',
        role: 'staff',
        language: 'hi',
        active: true,
        can_view_owner_contact: false,
        permissions: buildPermissions('staff'),
        allowed_item_ids: ['item-ply-18', 'item-fevicol', 'item-pvc-pipe'],
        allowed_category_ids: null,
        session_timeout_minutes: 30,
        created_at: now
      }
    ],
    locations: [
      { id: locShop, name: 'Main Shop', code: 'SHOP', address: 'Station Road, Surat', is_default: true, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: locGodown, name: 'Godown #1', code: 'GDN1', address: 'GIDC Plot 44, Surat', is_default: false, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null }
    ],
    categories: [
      { id: catPlywood, name: 'Plywood & Boards', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: catLaminates, name: 'Laminates & Veneer', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: catPaints, name: 'Paints & Adhesives', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: catHardware, name: 'Interior Hardware', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: catPipes, name: 'Pipes & Fittings', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null }
    ],
    items: [
      {
        id: 'item-ply-18',
        name: 'CenturyPly 18mm BWP Plywood',
        sku: 'KT-PLY-18',
        category_id: catPlywood,
        unit: 'sheet',
        purchase_price_paise: 195000,
        selling_price_paise: 245000,
        opening_stock: 60,
        stock_by_location: { [locShop]: 18, [locGodown]: 42 },
        min_stock_alert: 15,
        hsn_code: '4412',
        gst_percent: 18,
        photos: [makeProductSvg('CenturyPly 18mm', 'BWP Marine Grade 8x4', '#1e3a8a', '#3b82f6')],
        show_in_catalogue: true,
        description: 'Waterproof marine-grade plywood for modular kitchen & interiors.',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'item-lam-teak',
        name: 'Merino Matte Teak Laminate 1mm',
        sku: 'KI-LAM-TK',
        category_id: catLaminates,
        unit: 'sheet',
        purchase_price_paise: 108000,
        selling_price_paise: 145000,
        opening_stock: 40,
        stock_by_location: { [locShop]: 8, [locGodown]: 4 },
        min_stock_alert: 15,
        hsn_code: '4823',
        gst_percent: 18,
        photos: [makeProductSvg('Merino Laminate', 'Matte Teak Wood 1mm', '#92400e', '#d97706')],
        show_in_catalogue: true,
        description: 'Scratch-resistant decorative laminate for wardrobes and panels.',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'item-paint-ap',
        name: 'Asian Paints Royale Luxury 20L',
        sku: 'KT-PNT-20',
        category_id: catPaints,
        unit: 'bucket',
        purchase_price_paise: 690000,
        selling_price_paise: 820000,
        opening_stock: 16,
        stock_by_location: { [locShop]: 5, [locGodown]: 9 },
        min_stock_alert: 6,
        hsn_code: '3209',
        gst_percent: 18,
        photos: [makeProductSvg('Royale Luxury', '20L Interior Emulsion', '#065f46', '#10b981')],
        show_in_catalogue: true,
        description: 'Washable silk finish luxury emulsion paint.',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'item-fevicol',
        name: 'Fevicol SH Synthetic Adhesive 5kg',
        sku: 'KT-ADH-05',
        category_id: catPaints,
        unit: 'bucket',
        purchase_price_paise: 118000,
        selling_price_paise: 145000,
        opening_stock: 25,
        stock_by_location: { [locShop]: 12, [locGodown]: 18 },
        min_stock_alert: 10,
        hsn_code: '3506',
        gst_percent: 18,
        photos: [makeProductSvg('Fevicol SH 5kg', 'Strong Wood Adhesive', '#1d4ed8', '#0284c7')],
        show_in_catalogue: true,
        description: 'Trusted synthetic resin wood adhesive.',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'item-hinge-ss',
        name: 'Hettich Soft-Close SS Hinge (Pair)',
        sku: 'KI-HNG-SC',
        category_id: catHardware,
        unit: 'box',
        purchase_price_paise: 42000,
        selling_price_paise: 58000,
        opening_stock: 10,
        stock_by_location: { [locShop]: 6, [locGodown]: 2 },
        min_stock_alert: 12,
        hsn_code: '8302',
        gst_percent: 18,
        photos: [makeProductSvg('Soft-Close Hinge', 'SS 304 Modular Fitting', '#334155', '#64748b')],
        show_in_catalogue: true,
        description: 'Premium hydraulic soft-close cabinet hinges.',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'item-pvc-pipe',
        name: 'Supreme CPVC Pipe 1 Inch (3m)',
        sku: 'KT-PIP-1',
        category_id: catPipes,
        unit: 'piece',
        purchase_price_paise: 32000,
        selling_price_paise: 42500,
        opening_stock: 80,
        stock_by_location: { [locShop]: 22, [locGodown]: 45 },
        min_stock_alert: 25,
        hsn_code: '3917',
        gst_percent: 18,
        photos: [makeProductSvg('CPVC Pipe 1"', '3m Hot/Cold Water', '#7c2d12', '#ea580c')],
        show_in_catalogue: false,
        description: 'High-pressure CPVC plumbing pipes.',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    stockMovements: [
      { id: 'sm-1', item_id: 'item-ply-18', location_id: locShop, movement_type: 'opening', quantity: 22, reference_no: 'OPEN', note: 'Opening balance', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: 'sm-2', item_id: 'item-ply-18', location_id: locGodown, movement_type: 'opening', quantity: 42, reference_no: 'OPEN', note: 'Opening balance', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: 'sm-3', item_id: 'item-ply-18', location_id: locShop, movement_type: 'sale', quantity: -4, reference_no: formatBillNumber('KT', today, 1), note: 'Sold to Patel Builders', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: 'sm-4', item_id: 'item-fevicol', location_id: locGodown, movement_type: 'purchase', quantity: 12, reference_no: formatBillNumber('KP', daysAgo(1), 1), note: 'Purchased from Pidilite Dist.', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null }
    ],
    stockTransfers: [
      { id: 'st-1', transfer_no: 'TR/2026-27/0001', item_id: 'item-ply-18', from_location_id: locGodown, to_location_id: locShop, quantity: 6, date: daysAgo(2), note: 'Shop refill', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null }
    ],
    catalogueLinks: [
      { id: 'catl-1', token: 'kt-showcase-2026', title: 'Krishna Interior Highlights', show_prices: true, active: true, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null }
    ],
    parties: [
      {
        id: 'party-1', name: 'Patel Builders & Infra', party_type: 'customer', company_name: 'Patel Builders Pvt Ltd',
        mobile_1: '9825099881', mobile_2: '9825099882', witness_name: 'Dinesh Bhai', witness_mobile: '9825011223',
        gst_number: '24AABCP9988K1Z1', address: 'Vesu Main Road, Surat', created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'party-2', name: 'Shree Ganesh Interiors', party_type: 'customer', company_name: 'Ganesh Interiors',
        mobile_1: '9898077665', address: 'Adajan Patiya, Surat', witness_name: 'Ramesh Solanki', witness_mobile: '9898011220',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'party-3', name: 'Gujarat Plywood Distributors', party_type: 'supplier', company_name: 'Gujarat Plywood Co.',
        mobile_1: '9727055443', gst_number: '24AAACG5544M1Z9', address: 'Udhna Industrial Estate, Surat',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    sales: [
      {
        id: 'sale-1', bill_no: formatBillNumber('KT', today, 1), date: today,
        party_id: 'party-1', party_name: 'Patel Builders & Infra', party_mobile: '9825099881', party_address: 'Vesu Main Road, Surat',
        items: [sampleSaleLine1, sampleSaleLine2], ...sampleSaleTotals,
        payment_mode: 'split', cash_amount_paise: 500000, online_amount_paise: 700000, credit_amount_paise: Math.max(0, sampleSaleTotals.total_paise - 1200000),
        paid_paise: 1200000, balance_paise: Math.max(0, sampleSaleTotals.total_paise - 1200000),
        account_id: 'acc-upi-1', notes: 'Material delivered at Vesu site',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'sale-2', bill_no: formatBillNumber('KT', daysAgo(2), 2), date: daysAgo(2),
        party_id: 'party-2', party_name: 'Shree Ganesh Interiors', party_mobile: '9898077665', party_address: 'Adajan Patiya, Surat',
        items: [sale2Line], ...sale2Totals,
        payment_mode: 'online', cash_amount_paise: 0, online_amount_paise: sale2Totals.total_paise, credit_amount_paise: 0,
        paid_paise: sale2Totals.total_paise, balance_paise: 0,
        account_id: 'acc-upi-1', notes: 'Full UPI received',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    purchases: [
      {
        id: 'purch-1', bill_no: formatBillNumber('KP', daysAgo(1), 1), supplier_bill_no: 'GP/884', date: daysAgo(1),
        party_id: 'party-3', party_name: 'Gujarat Plywood Distributors',
        items: [purchLine], ...purchTotals,
        payment_mode: 'split', cash_amount_paise: 0, online_amount_paise: 1000000, credit_amount_paise: Math.max(0, purchTotals.total_paise - 1000000),
        paid_paise: 1000000, balance_paise: Math.max(0, purchTotals.total_paise - 1000000),
        account_id: 'acc-bank-1', notes: 'Stock unloaded at Godown #1',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    returns: [],
    bookings: [
      {
        id: 'book-1', booking_no: 'BK/2026-27/0001', party_id: 'party-2', party_name: 'Shree Ganesh Interiors',
        party_mobile: '9898077665', address: 'Flat 402, Riverfront Residency, Adajan, Surat',
        items: [bookingLine], total_paise: bookingTotals.total_paise, advance_paise: 1000000,
        balance_paise: Math.max(0, bookingTotals.total_paise - 1000000),
        booking_date: today, expected_delivery_date: daysAhead(3), status: 'booked',
        payment_mode: 'online', cash_advance_paise: 0, online_advance_paise: 1000000,
        notes: 'Deliver before 11 AM with edge banding tape',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    ledgerEntries: [
      {
        id: 'led-1', party_id: 'party-1', party_name: 'Patel Builders & Infra', company_name: 'Patel Builders Pvt Ltd',
        mobile_1: '9825099881', mobile_2: '9825099882', witness_name: 'Dinesh Bhai', witness_mobile: '9825011223',
        date: today, due_date: daysAhead(7), entry_type: 'credit',
        amount_paise: Math.max(0, sampleSaleTotals.total_paise - 1200000), paid_paise: 0,
        balance_paise: Math.max(0, sampleSaleTotals.total_paise - 1200000), status: 'pending',
        reference_type: 'sale', reference_id: 'sale-1', reference_no: formatBillNumber('KT', today, 1),
        notes: 'Balance from split-payment bill', payments: [],
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'led-2', party_id: 'party-2', party_name: 'Shree Ganesh Interiors', company_name: 'Ganesh Interiors',
        mobile_1: '9898077665', witness_name: 'Ramesh Solanki', witness_mobile: '9898011220',
        date: daysAgo(12), due_date: daysAgo(2), entry_type: 'credit',
        amount_paise: 1850000, paid_paise: 850000, balance_paise: 1000000, status: 'partial',
        reference_no: 'OLD/108', notes: 'Previous interior work material',
        payments: [
          {
            id: 'lp-1', ledger_entry_id: 'led-2', amount_paise: 850000, date: daysAgo(5),
            mode: 'upi', account_id: 'acc-upi-1', note: 'Part payment via GPay', created_at: now, created_by: ownerId
          }
        ],
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'led-3', party_id: 'party-3', party_name: 'Gujarat Plywood Distributors', company_name: 'Gujarat Plywood Co.',
        mobile_1: '9727055443', date: daysAgo(1), due_date: daysAhead(14), entry_type: 'debit',
        amount_paise: Math.max(0, purchTotals.total_paise - 1000000), paid_paise: 0,
        balance_paise: Math.max(0, purchTotals.total_paise - 1000000), status: 'pending',
        reference_type: 'purchase', reference_id: 'purch-1', reference_no: formatBillNumber('KP', daysAgo(1), 1),
        notes: 'Balance payable to supplier', payments: [],
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    employees: [
      { id: 'emp-1', name: 'Suresh Yadav', phone: '9825344556', role: 'Helper / Loading', pay_type: 'daily', wage_paise: 65000, joining_date: '2025-02-10', active: true, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: 'emp-2', name: 'Vikram Mistri', phone: '9825455667', role: 'Senior Carpenter', pay_type: 'daily', wage_paise: 110000, joining_date: '2024-06-01', active: true, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: 'emp-3', name: 'Raju Chauhan', phone: '9825566778', role: 'Delivery Driver', pay_type: 'monthly', wage_paise: 1800000, joining_date: '2025-08-15', active: true, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null }
    ],
    attendance: [
      { id: 'att-1', employee_id: 'emp-1', date: today, status: 'present', overtime_hours: 1, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: 'att-2', employee_id: 'emp-2', date: today, status: 'present', overtime_hours: 2, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: 'att-3', employee_id: 'emp-3', date: today, status: 'half_day', overtime_hours: 0, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null }
    ],
    advances: [
      { id: 'adv-1', employee_id: 'emp-2', employee_name: 'Vikram Mistri', date: daysAgo(6), amount_paise: 300000, remaining_paise: 300000, reason: 'Family medical expense', monthly_instalment_paise: 150000, mode: 'cash', settled: false, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null }
    ],
    payslips: [
      {
        id: 'pay-1', payslip_no: `PS/${thisMonth}/001`, employee_id: 'emp-1', employee_name: 'Suresh Yadav',
        employee_role: 'Helper / Loading', month: thisMonth, present_days: 22, half_days: 2, absent_days: 2,
        effective_days: 23, overtime_hours: 6, base_earned_paise: 1495000, overtime_paise: 48750,
        gross_paise: 1543750, advance_deducted_paise: 0, net_pay_paise: 1543750, paid: false,
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    cashCounterDays: [
      {
        id: 'cash-prev', date: daysAgo(1), opening_balance_paise: 1850000, cash_in_paise: 1200000, cash_out_paise: 450000,
        closing_balance_paise: 2600000, locked: true, locked_at: now, locked_by: ownerId, entries: [
          { id: 'ce-0', direction: 'in', amount_paise: 1200000, category: 'sale', description: 'Walk-in cash sales', created_at: now, created_by: ownerId },
          { id: 'ce-0b', direction: 'out', amount_paise: 450000, category: 'expense', description: 'Tempo freight & tea', created_at: now, created_by: ownerId }
        ], created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'cash-today', date: today, opening_balance_paise: 2600000, cash_in_paise: 500000, cash_out_paise: 30000,
        closing_balance_paise: 3070000, locked: false, entries: [
          { id: 'ce-1', direction: 'in', amount_paise: 500000, category: 'sale', description: `Cash part of ${formatBillNumber('KT', today, 1)}`, reference_no: formatBillNumber('KT', today, 1), created_at: now, created_by: ownerId },
          { id: 'ce-2', direction: 'out', amount_paise: 30000, category: 'expense', description: 'Shop electricity/misc', created_at: now, created_by: ownerId }
        ], created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    tempMoney: [
      {
        id: 'tm-1', person_name: 'Kishore Bhai (Neighbour Shop)', phone: '9825611223', amount_paise: 500000,
        returned_paise: 200000, balance_paise: 300000, date: daysAgo(4), expected_return_date: daysAhead(2),
        purpose: 'Urgent transport cash', status: 'partial',
        returns: [{ id: 'tmr-1', date: daysAgo(1), amount_paise: 200000, note: 'Returned part cash', created_at: now }],
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    accounts: [
      { id: 'acc-cash-1', name: 'Shop Cash Counter', account_type: 'cash', opening_balance_paise: 2600000, is_default: false, active: true, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: 'acc-upi-1', name: 'ICICI Shop UPI', account_type: 'upi', bank_name: 'ICICI Bank', upi_id: 'krishnatraders@okicici', opening_balance_paise: 8500000, is_default: true, active: true, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null },
      { id: 'acc-bank-1', name: 'HDFC Current A/C', account_type: 'bank', bank_name: 'HDFC Bank', account_number_last4: '4821', ifsc: 'HDFC0001234', opening_balance_paise: 24500000, is_default: false, active: true, created_at: now, created_by: ownerId, updated_at: now, deleted_at: null }
    ],
    upiTransactions: [
      {
        id: 'upi-1', account_id: 'acc-upi-1', date: today, direction: 'in', amount_paise: 700000,
        person_name: 'Patel Builders & Infra', description: `Online part of ${formatBillNumber('KT', today, 1)}`,
        utr_ref: '635412894421', source: 'sale', reference_no: formatBillNumber('KT', today, 1),
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'upi-2', account_id: 'acc-upi-1', date: today, direction: 'in', amount_paise: 1000000,
        person_name: 'Shree Ganesh Interiors', description: 'Advance booking BK/2026-27/0001',
        utr_ref: '635412998123', source: 'booking', reference_no: 'BK/2026-27/0001',
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'upi-3', account_id: 'acc-bank-1', date: daysAgo(1), direction: 'out', amount_paise: 1000000,
        person_name: 'Gujarat Plywood Distributors', description: `Purchase payment ${formatBillNumber('KP', daysAgo(1), 1)}`,
        utr_ref: 'NEFT8829103', source: 'purchase', reference_no: formatBillNumber('KP', daysAgo(1), 1),
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    paymentLinks: [],
    reminderTemplates: [
      {
        id: 'rt-ledger', type: 'ledger_due', enabled: true,
        templates: {
          en: 'Namaste {party}, friendly reminder from {shop}: payment of {amount} is due on {due_date}. Thank you!',
          hi: 'नमस्ते {party}, {shop} की ओर से विनम्र स्मरण: {amount} का भुगतान {due_date} तक देय है। धन्यवाद!',
          gu: 'નમસ્તે {party}, {shop} તરફથી વિનંતી: {amount} ની ચુકવણી {due_date} સુધી બાકી છે. આભાર!'
        }
      },
      {
        id: 'rt-booking', type: 'booking_delivery', enabled: true,
        templates: {
          en: 'Hello {party}, your order from {shop} is scheduled for delivery on {due_date}. Balance payable: {amount}.',
          hi: 'नमस्ते {party}, {shop} से आपका ऑर्डर {due_date} को डिलीवर होने वाला है। शेष राशि: {amount}।',
          gu: 'નમસ્તે {party}, {shop} તરફથી તમારો ઓર્ડર {due_date} ના રોજ ડિલિવર થવાનો છે. બાકી રકમ: {amount}.'
        }
      },
      {
        id: 'rt-stock', type: 'low_stock', enabled: true,
        templates: {
          en: 'Low Stock Alert at {shop}: {party} needs reordering soon.',
          hi: '{shop} कम स्टॉक अलर्ट: {party} का स्टॉक कम है, कृपया दोबारा मंगवाएं।',
          gu: '{shop} ઓછો સ્ટોક એલર્ટ: {party} નો સ્ટોક ઓછો છે, મંગાવવા વિનંતી.'
        }
      },
      {
        id: 'rt-salary', type: 'salary_day', enabled: true,
        templates: {
          en: 'Salary reminder for {shop}: Please review attendance and generate payslips for {due_date}.',
          hi: '{shop} वेतन रिमाइंडर: कृपया {due_date} की हाज़िरी जांचें और वेतन पर्ची बनाएं।',
          gu: '{shop} પગાર રિમાઇન્ડર: કૃપા કરીને {due_date} ની હાજરી તપાસો અને પગાર સ્લિપ બનાવો.'
        }
      },
      {
        id: 'rt-payment', type: 'pending_payment', enabled: true,
        templates: {
          en: 'Namaste {party}, please pay {amount} for {shop} using this link: {link}',
          hi: 'नमस्ते {party}, कृपया {shop} के लिए {amount} का भुगतान इस लिंक से करें: {link}',
          gu: 'નમસ્તે {party}, કૃપા કરીને {shop} માટે {amount} ની ચુકવણી આ લિંકથી કરો: {link}'
        }
      }
    ],
    reminders: [
      {
        id: 'rem-1', type: 'ledger_due', title: 'Overdue Payment – Shree Ganesh Interiors',
        message: '₹10,000 due from Shree Ganesh Interiors (was due 2 days ago).',
        due_date: daysAgo(2), party_name: 'Shree Ganesh Interiors', party_mobile: '9898077665',
        amount_paise: 1000000, reference_id: 'led-2', read: false,
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'rem-2', type: 'low_stock', title: 'Low Stock – Merino Matte Teak Laminate 1mm',
        message: 'Only 12 sheets left (min alert: 15).',
        due_date: today, party_name: 'Merino Matte Teak Laminate 1mm', read: false,
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      },
      {
        id: 'rem-3', type: 'booking_delivery', title: 'Upcoming Delivery – BK/2026-27/0001',
        message: '10 CenturyPly sheets to Shree Ganesh Interiors in 3 days.',
        due_date: daysAhead(3), party_name: 'Shree Ganesh Interiors', party_mobile: '9898077665',
        amount_paise: Math.max(0, bookingTotals.total_paise - 1000000), reference_id: 'book-1', read: false,
        created_at: now, created_by: ownerId, updated_at: now, deleted_at: null
      }
    ],
    dailyReports: [],
    gmailConnected: false,
    gmailEmails: [
      {
        id: 'gm-1', subject: 'Invoice #GP/884 – Gujarat Plywood Distributors', from: 'billing@gujaratplywood.in',
        date: daysAgo(1), snippet: 'Tax invoice attached for Fevicol SH 5kg x 12 buckets.',
        body_preview: 'Dear Krishna Traders, please find attached Invoice GP/884 for ₹16,709. Balance ₹6,709 payable in 14 days.',
        category: 'supplier', read: false
      },
      {
        id: 'gm-2', subject: 'Labour Wages Confirmation – November & December', from: 'contractor.surat@gmail.com',
        date: daysAgo(3), snippet: 'Summary of daily wage helpers and overtime hours for Krishna Interior site.',
        body_preview: 'Hi Ansh Bhai, please verify the wage sheet for Vikram Mistri (24 days + 6 hrs OT) and Suresh Yadav.',
        category: 'wages', read: true
      },
      {
        id: 'gm-3', subject: 'ICICI Bank UPI Settlement Alert – Krishna Traders', from: 'alerts@icicibank.com',
        date: today, snippet: '₹17,000 credited to your A/C ending 8842 via UPI.',
        body_preview: 'Dear Customer, ₹7,000 and ₹10,000 received via krishnatraders@okicici on today date.',
        category: 'bank', read: false
      }
    ],
    loginHistory: [
      { id: 'lh-1', user_id: ownerId, email: 'anshmistry10608@gmail.com', role: 'owner', timestamp: now, device: 'Web Browser', status: 'success' }
    ],
    auditLog: [
      { id: 'al-1', user_id: ownerId, user_email: 'anshmistry10608@gmail.com', action: 'create', module: 'sales', record_id: 'sale-1', record_label: formatBillNumber('KT', today, 1), timestamp: now }
    ],
    backups: [
      { id: 'bk-1', filename: `krishna_backup_${daysAgo(1)}.json`, created_at: new Date(Date.now() - 86400000).toISOString(), created_by: ownerId, size_bytes: 48200, record_count: 34, trigger: 'scheduled', status: 'success' }
    ],
    transports: [
      {
        id: 'trp-1',
        transport_no: 'TRP/2026-27/0001',
        date: daysAgo(1),
        direction: 'incoming',
        vehicle_number: 'GJ-05-BT-4821',
        transporter_name: 'Surat Express Roadways',
        driver_name: 'Mahesh Solanki',
        driver_mobile: '9825077112',
        party_name: 'Gujarat Plywood Distributors',
        lr_bilty_no: 'LR-88412',
        from_location: 'Ahmedabad',
        to_location: 'Godown #1, Surat',
        freight_charge_paise: 180000,
        status: 'received',
        items: [
          { id: 'ti-1', item_id: 'item-fevicol', item_name: 'Fevicol SH Synthetic Adhesive 5kg', quantity: 12, unit: 'bucket' }
        ],
        notes: 'Unloaded safely at Godown #1',
        created_at: now,
        created_by: ownerId,
        updated_at: now,
        deleted_at: null
      }
    ]
  };
}
