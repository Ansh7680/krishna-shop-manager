import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  CalendarClock,
  PackagePlus,
  Plus,
  QrCode,
  Receipt,
  RotateCcw,
  ShoppingCart,
  Trash2,
  Upload,
  UserPlus
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAppStore } from '@/store/AppStoreContext';
import { PaymentMode, Sale } from '@/types';
import {
  calculateBillLine,
  calculateBillTotals,
  formatINR,
  paiseToRupees,
  rupeesToPaise,
  todayIST
} from '@/lib/format';
import { compressImageFile } from '@/lib/image';
import { generateId } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Modal,
  Select,
  Textarea
} from '@/components/ui';
import { InvoiceDocument } from '@/components/billing/InvoiceDocument';
import { SearchableItemSelect } from '@/components/billing/SearchableItemSelect';
import { SearchablePartySelect } from '@/components/billing/SearchablePartySelect';

export type BillKind = 'sale' | 'purchase' | 'sale_return' | 'purchase_return' | 'booking';

const BILL_TABS: Array<{ id: BillKind; label: string; short: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'sale', label: 'Sale Bill', short: 'Sale', icon: Receipt },
  { id: 'purchase', label: 'Purchase Bill', short: 'Purchase', icon: ShoppingCart },
  { id: 'sale_return', label: 'Sale Return', short: 'Sale Ret.', icon: RotateCcw },
  { id: 'purchase_return', label: 'Purchase Return', short: 'Purch. Ret.', icon: RotateCcw },
  { id: 'booking', label: 'Advance Booking', short: 'Booking', icon: CalendarClock }
];

const UNITS = ['piece', 'sheet', 'bag', 'box', 'kg', 'litre', 'metre', 'bucket', 'set', 'sqft'];

interface DraftLine {
  id: string;
  item_id: string;
  location_id: string;
  quantity: string;
  rate: string;
  discount: string;
  gst_percent: string;
}

export const NewSalePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    state,
    createSale,
    updateSale,
    createPurchase,
    updatePurchase,
    createReturn,
    updateReturn,
    createBooking,
    updateBooking,
    addParty,
    updateParty,
    addItem,
    addQrCode,
    notify
  } = useAppStore();

  const items = state.items.filter((i) => !i.deleted_at);
  const locs = state.locations.filter((l) => !l.deleted_at);
  const allParties = state.parties.filter((p) => !p.deleted_at);
  const upiAccounts = state.accounts.filter((a) => !a.deleted_at && a.account_type !== 'cash');

  const initialType = (searchParams.get('type') as BillKind) || 'sale';
  const editId = searchParams.get('editId') || '';

  const [billKind, setBillKind] = useState<BillKind>(
    BILL_TABS.some((x) => x.id === initialType) ? initialType : 'sale'
  );
  const [date, setDate] = useState(todayIST());
  const [deliveryDate, setDeliveryDate] = useState(todayIST());
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [supplierBillNo, setSupplierBillNo] = useState('');
  const [originalBillId, setOriginalBillId] = useState('');
  const [returnReason, setReturnReason] = useState('Damaged / excess material');

  const [partyId, setPartyId] = useState(allParties[0]?.id || '');
  const [partyGst, setPartyGst] = useState(allParties[0]?.gst_number || '');
  const [shopNameUsed, setShopNameUsed] = useState(state.shopProfile.shop_name_primary);
  const [shopGstUsed, setShopGstUsed] = useState(state.shopProfile.gst_number || '');
  const savedQrs = state.shopProfile.qr_codes || [];
  const defaultQrId = savedQrs.find((q) => q.is_default)?.id || (state.shopProfile.upi_id ? '__auto_upi__' : savedQrs[0]?.id || '');
  const [selectedQrId, setSelectedQrId] = useState(defaultQrId);
  const [addQrOpen, setAddQrOpen] = useState(false);

  const selectFirm = (firm: 'primary' | 'secondary') => {
    if (firm === 'primary') {
      setShopNameUsed(state.shopProfile.shop_name_primary);
      setShopGstUsed(state.shopProfile.gst_number || '');
    } else {
      setShopNameUsed(state.shopProfile.shop_name_secondary);
      setShopGstUsed(state.shopProfile.gst_number_secondary || '');
    }
  };
  const [newQrLabel, setNewQrLabel] = useState('');
  const [newQrUpi, setNewQrUpi] = useState('');
  const [newQrImg, setNewQrImg] = useState('');
  const [extraDiscount, setExtraDiscount] = useState('0');
  const [weightCharge, setWeightCharge] = useState('0');
  const [wagesCharge, setWagesCharge] = useState('0');

  const [paymentMode, setPaymentMode] = useState<PaymentMode>('split');
  const [bookingMode, setBookingMode] = useState<'cash' | 'online' | 'split'>('split');
  const [cashAmount, setCashAmount] = useState('');
  const [onlineAmount, setOnlineAmount] = useState('');
  const [bookingAdvance, setBookingAdvance] = useState('');
  const [accountId, setAccountId] = useState(upiAccounts.find((a) => a.is_default)?.id || upiAccounts[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [previewDoc, setPreviewDoc] = useState<Sale | null>(null);

  // Quick Add Party modal
  const [quickPartyOpen, setQuickPartyOpen] = useState(false);
  const [qpName, setQpName] = useState('');
  const [qpMobile, setQpMobile] = useState('');
  const [qpGst, setQpGst] = useState('');
  const [qpAddress, setQpAddress] = useState('');

  // Quick Add Item modal (with photo upload)
  const [quickItemOpen, setQuickItemOpen] = useState(false);
  const [qiName, setQiName] = useState('');
  const [qiUnit, setQiUnit] = useState('piece');
  const [qiBuy, setQiBuy] = useState('');
  const [qiSell, setQiSell] = useState('');
  const [qiGst, setQiGst] = useState('18');
  const [qiStock, setQiStock] = useState('10');
  const [qiPhoto, setQiPhoto] = useState('');

  const makeBlankLine = (locId?: string): DraftLine => ({
    id: generateId('line'),
    item_id: '',
    location_id: locId || locs[0]?.id || '',
    quantity: '',
    rate: '',
    discount: '0',
    gst_percent: '18'
  });

  const [defaultLocId, setDefaultLocId] = useState(locs[0]?.id || '');
  const [activeLineId, setActiveLineId] = useState<string>('');
  const [lines, setLines] = useState<DraftLine[]>(() => {
    const firstLoc = locs[0]?.id || '';
    return Array.from({ length: 10 }, () => ({
      id: generateId('line'),
      item_id: '',
      location_id: firstLoc,
      quantity: '',
      rate: '',
      discount: '0',
      gst_percent: '18'
    }));
  });

  // Load record when editing (?type=...&editId=...)
  useEffect(() => {
    if (!editId) return;
    if (initialType === 'sale') {
      const s = state.sales.find((x) => x.id === editId);
      if (!s) return;
      setBillKind('sale');
      setDate(s.date);
      setPartyId(s.party_id);
      setPartyGst(s.party_gst || '');
      if (s.shop_name_used) setShopNameUsed(s.shop_name_used);
      if (s.shop_gst_used) setShopGstUsed(s.shop_gst_used);
      if (s.qr_code_id) setSelectedQrId(s.qr_code_id);
      else if (s.qr_upi_id === state.shopProfile.upi_id || (!s.qr_code_id && state.shopProfile.upi_id)) setSelectedQrId('__auto_upi__');
      setExtraDiscount(String(paiseToRupees(s.discount_paise)));
      setWeightCharge(String(paiseToRupees(s.weight_charge_paise || 0)));
      setWagesCharge(String(paiseToRupees(s.wages_charge_paise || 0)));
      setPaymentMode(s.payment_mode);
      setCashAmount(String(paiseToRupees(s.cash_amount_paise)));
      setOnlineAmount(String(paiseToRupees(s.online_amount_paise)));
      if (s.account_id) setAccountId(s.account_id);
      setNotes(s.notes || '');
      setLines(s.items.map((i) => ({
        id: i.id,
        item_id: i.item_id,
        location_id: i.location_id,
        quantity: String(i.quantity),
        rate: String(paiseToRupees(i.rate_paise)),
        discount: String(paiseToRupees(i.discount_paise)),
        gst_percent: String(i.gst_percent)
      })));
    } else if (initialType === 'purchase') {
      const p = state.purchases.find((x) => x.id === editId);
      if (!p) return;
      setBillKind('purchase');
      setDate(p.date);
      setSupplierBillNo(p.supplier_bill_no || '');
      setPartyId(p.party_id);
      setPartyGst(p.party_gst || '');
      if (p.shop_name_used) setShopNameUsed(p.shop_name_used);
      if (p.shop_gst_used) setShopGstUsed(p.shop_gst_used);
      if (p.qr_code_id) setSelectedQrId(p.qr_code_id);
      setExtraDiscount(String(paiseToRupees(p.discount_paise)));
      setWeightCharge(String(paiseToRupees(p.weight_charge_paise || 0)));
      setWagesCharge(String(paiseToRupees(p.wages_charge_paise || 0)));
      setPaymentMode(p.payment_mode);
      setCashAmount(String(paiseToRupees(p.cash_amount_paise)));
      setOnlineAmount(String(paiseToRupees(p.online_amount_paise)));
      if (p.account_id) setAccountId(p.account_id);
      setNotes(p.notes || '');
      setLines(p.items.map((i) => ({
        id: i.id,
        item_id: i.item_id,
        location_id: i.location_id,
        quantity: String(i.quantity),
        rate: String(paiseToRupees(i.rate_paise)),
        discount: String(paiseToRupees(i.discount_paise)),
        gst_percent: String(i.gst_percent)
      })));
    } else if (initialType === 'sale_return' || initialType === 'purchase_return') {
      const r = state.returns.find((x) => x.id === editId);
      if (!r) return;
      setBillKind(r.return_type);
      setDate(r.date);
      setPartyId(r.party_id);
      setPartyGst(r.party_gst || '');
      if (r.shop_name_used) setShopNameUsed(r.shop_name_used);
      if (r.shop_gst_used) setShopGstUsed(r.shop_gst_used);
      setOriginalBillId(r.original_bill_id || '');
      setReturnReason(r.reason || '');
      setExtraDiscount(String(paiseToRupees(r.discount_paise || 0)));
      setWeightCharge(String(paiseToRupees(r.weight_charge_paise || 0)));
      setWagesCharge(String(paiseToRupees(r.wages_charge_paise || 0)));
      setLines(r.items.map((i) => ({
        id: i.id,
        item_id: i.item_id,
        location_id: i.location_id,
        quantity: String(i.quantity),
        rate: String(paiseToRupees(i.rate_paise)),
        discount: String(paiseToRupees(i.discount_paise)),
        gst_percent: String(i.gst_percent)
      })));
    } else if (initialType === 'booking') {
      const b = state.bookings.find((x) => x.id === editId);
      if (!b) return;
      setBillKind('booking');
      setDate(b.booking_date);
      setDeliveryDate(b.expected_delivery_date);
      setDeliveryAddress(b.address);
      setPartyId(b.party_id);
      setPartyGst(b.party_gst || '');
      if (b.shop_name_used) setShopNameUsed(b.shop_name_used);
      if (b.shop_gst_used) setShopGstUsed(b.shop_gst_used);
      if (b.qr_code_id) setSelectedQrId(b.qr_code_id);
      setExtraDiscount(String(paiseToRupees(b.discount_paise || 0)));
      setWeightCharge(String(paiseToRupees(b.weight_charge_paise || 0)));
      setWagesCharge(String(paiseToRupees(b.wages_charge_paise || 0)));
      setBookingMode(b.payment_mode);
      setBookingAdvance(String(paiseToRupees(b.advance_paise)));
      setCashAmount(String(paiseToRupees(b.cash_advance_paise)));
      setOnlineAmount(String(paiseToRupees(b.online_advance_paise)));
      setNotes(b.notes || '');
      setLines(b.items.map((i) => ({
        id: i.id,
        item_id: i.item_id,
        location_id: i.location_id,
        quantity: String(i.quantity),
        rate: String(paiseToRupees(i.rate_paise)),
        discount: String(paiseToRupees(i.discount_paise)),
        gst_percent: String(i.gst_percent)
      })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, initialType]);

  // Sync GST & address when party changes (if not editing initial load)
  const handlePartyChange = (newId: string) => {
    setPartyId(newId);
    const p = allParties.find((x) => x.id === newId);
    if (p) {
      setPartyGst(p.gst_number || '');
      if (billKind === 'booking' && p.address) setDeliveryAddress(p.address);
    }
  };

  // Switch tab also defaults item rate to buy vs sell rate
  const handleTabSwitch = (kind: BillKind) => {
    if (editId) return; // lock type when editing an existing record
    setBillKind(kind);
    setOriginalBillId('');
    const useBuyRate = kind === 'purchase' || kind === 'purchase_return';
    setLines((prev) =>
      prev.map((l) => {
        const it = items.find((i) => i.id === l.item_id);
        if (!it) return l;
        return {
          ...l,
          rate: String((useBuyRate ? it.purchase_price_paise : it.selling_price_paise) / 100)
        };
      })
    );
  };

  // Load items from original bill when selected on return
  const handleOriginalBillSelect = (bid: string) => {
    setOriginalBillId(bid);
    if (!bid) return;
    const orig =
      billKind === 'sale_return'
        ? state.sales.find((s) => s.id === bid)
        : state.purchases.find((p) => p.id === bid);
    if (!orig) return;
    setPartyId(orig.party_id);
    setPartyGst(orig.party_gst || '');
    if (orig.shop_name_used) setShopNameUsed(orig.shop_name_used);
    if (orig.shop_gst_used) setShopGstUsed(orig.shop_gst_used);
    setLines(
      orig.items.map((i) => ({
        id: generateId('line'),
        item_id: i.item_id,
        location_id: i.location_id,
        quantity: String(i.quantity),
        rate: String(paiseToRupees(i.rate_paise)),
        discount: String(paiseToRupees(i.discount_paise)),
        gst_percent: String(i.gst_percent)
      }))
    );
  };

  const computedLineMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateBillLine>>();
    lines.forEach((l) => {
      if (!l.item_id) return;
      const item = items.find((i) => i.id === l.item_id);
      if (!item) return;
      map.set(
        l.id,
        calculateBillLine({
          id: l.id,
          item_id: item.id,
          item_name: item.name,
          hsn_code: item.hsn_code,
          unit: item.unit,
          location_id: l.location_id || defaultLocId || locs[0]?.id || '',
          quantity: Math.max(0, Number(l.quantity) || 0),
          rate_paise: rupeesToPaise(l.rate),
          discount_paise: rupeesToPaise(l.discount),
          gst_percent: billKind === 'sale' ? 0 : (Number(l.gst_percent) || 0)
        })
      );
    });
    return map;
  }, [lines, items, locs, defaultLocId, billKind]);

  const computedLines = useMemo(() => Array.from(computedLineMap.values()), [computedLineMap]);
  const totalQty = useMemo(() => computedLines.reduce((s, c) => s + c.quantity, 0), [computedLines]);
  const selectedPartyObj = useMemo(() => allParties.find((p) => p.id === partyId) || null, [allParties, partyId]);
  const selectedPartyBalance = useMemo(() => {
    if (!selectedPartyObj) return 0;
    return state.ledgerEntries
      .filter((l) => !l.deleted_at && l.party_id === selectedPartyObj.id)
      .reduce((s, l) => s + (l.entry_type === 'credit' ? l.balance_paise : -l.balance_paise), 0);
  }, [selectedPartyObj, state.ledgerEntries]);
  const activeRowItem = useMemo(() => {
    const ln = lines.find((l) => l.id === activeLineId) || lines.find((l) => Boolean(l.item_id));
    return ln ? items.find((i) => i.id === ln.item_id) || null : null;
  }, [lines, activeLineId, items]);
  const dayLabel = useMemo(() => {
    const dt = new Date(`${date}T12:00:00+05:30`);
    return Number.isNaN(dt.getTime()) ? '' : dt.toLocaleDateString('en-IN', { weekday: 'short' });
  }, [date]);

  const totals = useMemo(
    () =>
      calculateBillTotals(
        computedLines,
        rupeesToPaise(extraDiscount),
        rupeesToPaise(weightCharge),
        rupeesToPaise(wagesCharge)
      ),
    [computedLines, extraDiscount, weightCharge, wagesCharge]
  );

  // Payment breakdown calculation
  const cashPaise =
    billKind === 'booking'
      ? bookingMode === 'cash'
        ? rupeesToPaise(bookingAdvance)
        : bookingMode === 'split'
        ? rupeesToPaise(cashAmount)
        : 0
      : paymentMode === 'cash'
      ? totals.total_paise
      : paymentMode === 'split'
      ? rupeesToPaise(cashAmount)
      : 0;

  const onlinePaise =
    billKind === 'booking'
      ? bookingMode === 'online'
        ? rupeesToPaise(bookingAdvance)
        : bookingMode === 'split'
        ? rupeesToPaise(onlineAmount)
        : 0
      : paymentMode === 'online'
      ? totals.total_paise
      : paymentMode === 'split'
      ? rupeesToPaise(onlineAmount)
      : 0;

  const paidPaise = Math.min(totals.total_paise, cashPaise + onlinePaise);
  const balancePaise = Math.max(0, totals.total_paise - paidPaise);
  const effectivePaymentMode = billKind === 'booking' ? bookingMode : paymentMode;
  const isCashOnly =
    (billKind === 'sale' || billKind === 'purchase' || billKind === 'booking') &&
    effectivePaymentMode === 'cash';
  const qrPayablePaise =
    effectivePaymentMode === 'split' && onlinePaise > 0
      ? onlinePaise
      : balancePaise > 0
      ? balancePaise
      : totals.total_paise;

  const updateLine = (id: string, patch: Partial<DraftLine>) => {
    const useBuyRate = billKind === 'purchase' || billKind === 'purchase_return';
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        if (patch.item_id === '') {
          return { ...l, item_id: '', quantity: '', rate: '', discount: '0', gst_percent: '18' };
        }
        if (patch.item_id) {
          const it = items.find((i) => i.id === patch.item_id);
          return {
            ...l,
            ...patch,
            quantity: l.quantity && Number(l.quantity) > 0 ? l.quantity : '1',
            rate: it ? String((useBuyRate ? it.purchase_price_paise : it.selling_price_paise) / 100) : l.rate,
            gst_percent: it ? String(it.gst_percent) : l.gst_percent
          };
        }
        return { ...l, ...patch };
      })
    );
  };

  const addRows = (count = 5) => {
    setLines((prev) => [...prev, ...Array.from({ length: count }, () => makeBlankLine(defaultLocId))]);
  };

  const handleQuickAddParty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qpName.trim() || !qpMobile.trim()) return;
    const isSupplier = billKind === 'purchase' || billKind === 'purchase_return';
    const p = addParty({
      name: qpName.trim(),
      party_type: isSupplier ? 'supplier' : 'customer',
      mobile_1: qpMobile.trim(),
      gst_number: qpGst.trim() || undefined,
      address: qpAddress.trim() || undefined
    });
    setPartyId(p.id);
    setPartyGst(p.gst_number || '');
    if (p.address && billKind === 'booking') setDeliveryAddress(p.address);
    setQpName(''); setQpMobile(''); setQpGst(''); setQpAddress('');
    setQuickPartyOpen(false);
  };

  const handleQuickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file);
      setQiPhoto(url);
    } catch {
      notify('Invalid image file', 'error');
    }
  };

  const handleQuickAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qiName.trim()) return;
    const created = addItem({
      name: qiName.trim(),
      sku: `KT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      category_id: state.categories[0]?.id || '',
      unit: qiUnit,
      purchase_price_paise: rupeesToPaise(qiBuy),
      selling_price_paise: rupeesToPaise(qiSell || qiBuy),
      opening_stock: Number(qiStock) || 0,
      min_stock_alert: 5,
      hsn_code: '',
      gst_percent: Number(qiGst) || 0,
      photos: qiPhoto ? [qiPhoto] : [],
      show_in_catalogue: true,
      initial_location_id: locs[0]?.id || ''
    });
    const useBuyRate = billKind === 'purchase' || billKind === 'purchase_return';
    const newLine: DraftLine = {
      id: generateId('line'),
      item_id: created.id,
      location_id: defaultLocId || locs[0]?.id || '',
      quantity: '1',
      rate: String((useBuyRate ? created.purchase_price_paise : created.selling_price_paise) / 100),
      discount: '0',
      gst_percent: String(created.gst_percent)
    };
    setLines((prev) => {
      const emptyIdx = prev.findIndex((l) => !l.item_id);
      if (emptyIdx >= 0) {
        const next = [...prev];
        next[emptyIdx] = newLine;
        return next;
      }
      return [...prev, newLine];
    });
    setQiName(''); setQiBuy(''); setQiSell(''); setQiStock('10'); setQiPhoto('');
    setQuickItemOpen(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (computedLines.length === 0 || totals.total_paise <= 0) {
      notify('Add at least one valid item line.', 'error');
      return;
    }
    const party = state.parties.find((p) => p.id === partyId);
    if (!party) {
      notify('Select or add a customer/supplier.', 'error');
      return;
    }
    if (partyGst.trim() && partyGst.trim() !== (party.gst_number || '')) {
      updateParty(party.id, { gst_number: partyGst.trim() });
    }

    const extraDiscPaise = rupeesToPaise(extraDiscount);
    const weightPaise = rupeesToPaise(weightCharge);
    const wagesPaise = rupeesToPaise(wagesCharge);
    const activeQr = selectedQrId === '__none__' || selectedQrId === '__auto_upi__'
      ? undefined
      : savedQrs.find((q) => q.id === selectedQrId);
    const qrFields = isCashOnly || selectedQrId === '__none__'
      ? { qr_code_id: undefined, qr_label: undefined, qr_upi_id: undefined, qr_image_url: undefined }
      : {
          qr_code_id: activeQr?.id,
          qr_label: activeQr?.label || `${shopNameUsed} UPI`,
          qr_upi_id: activeQr?.upi_id || state.shopProfile.upi_id || undefined,
          qr_image_url: activeQr?.image_url
        };

    if (billKind === 'sale') {
      if (paymentMode === 'split' && cashPaise + onlinePaise > totals.total_paise) {
        notify('Cash + Online cannot exceed the bill total.', 'error');
        return;
      }
      if (editId) {
        updateSale(editId, {
          date,
          party_id: party.id,
          party_name: party.name,
          party_mobile: party.mobile_1,
          party_address: party.address,
          party_gst: partyGst.trim() || undefined,
          shop_name_used: shopNameUsed,
          shop_gst_used: shopGstUsed || undefined,
          ...qrFields,
          items: computedLines,
          discount_paise: extraDiscPaise,
          weight_charge_paise: weightPaise,
          wages_charge_paise: wagesPaise,
          payment_mode: paymentMode,
          cash_amount_paise: cashPaise,
          online_amount_paise: onlinePaise,
          account_id: accountId,
          notes
        });
        navigate('/sales');
        return;
      }
      const sale = createSale({
        date,
        party_id: party.id,
        party_name: party.name,
        party_mobile: party.mobile_1,
        party_address: party.address,
        party_gst: partyGst.trim() || undefined,
        shop_name_used: shopNameUsed,
        shop_gst_used: shopGstUsed || undefined,
        ...qrFields,
        items: computedLines,
        extra_discount_paise: extraDiscPaise,
        weight_charge_paise: weightPaise,
        wages_charge_paise: wagesPaise,
        payment_mode: paymentMode,
        cash_amount_paise: cashPaise,
        online_amount_paise: onlinePaise,
        account_id: accountId,
        notes
      });
      setPreviewDoc(sale);
    } else if (billKind === 'purchase') {
      if (paymentMode === 'split' && cashPaise + onlinePaise > totals.total_paise) {
        notify('Cash + Online cannot exceed the bill total.', 'error');
        return;
      }
      if (editId) {
        updatePurchase(editId, {
          date,
          supplier_bill_no: supplierBillNo,
          party_id: party.id,
          party_name: party.name,
          party_mobile: party.mobile_1,
          party_gst: partyGst.trim() || undefined,
          shop_name_used: shopNameUsed,
          shop_gst_used: shopGstUsed || undefined,
          ...qrFields,
          items: computedLines,
          discount_paise: extraDiscPaise,
          weight_charge_paise: weightPaise,
          wages_charge_paise: wagesPaise,
          payment_mode: paymentMode,
          cash_amount_paise: cashPaise,
          online_amount_paise: onlinePaise,
          account_id: accountId,
          notes
        });
        navigate('/purchases');
        return;
      }
      createPurchase({
        date,
        supplier_bill_no: supplierBillNo,
        party_id: party.id,
        party_name: party.name,
        party_mobile: party.mobile_1,
        party_gst: partyGst.trim() || undefined,
        shop_name_used: shopNameUsed,
        shop_gst_used: shopGstUsed || undefined,
        ...qrFields,
        items: computedLines,
        extra_discount_paise: extraDiscPaise,
        weight_charge_paise: weightPaise,
        wages_charge_paise: wagesPaise,
        payment_mode: paymentMode,
        cash_amount_paise: cashPaise,
        online_amount_paise: onlinePaise,
        account_id: accountId,
        notes
      });
      navigate('/purchases');
    } else if (billKind === 'sale_return' || billKind === 'purchase_return') {
      if (editId) {
        updateReturn(editId, {
          date,
          party_id: party.id,
          party_name: party.name,
          party_mobile: party.mobile_1,
          party_gst: partyGst.trim() || undefined,
          shop_name_used: shopNameUsed,
          shop_gst_used: shopGstUsed || undefined,
          items: computedLines,
          discount_paise: extraDiscPaise,
          weight_charge_paise: weightPaise,
          wages_charge_paise: wagesPaise,
          reason: returnReason
        });
        navigate('/returns');
        return;
      }
      createReturn({
        return_type: billKind,
        original_bill_id: originalBillId || undefined,
        party_id: party.id,
        party_name: party.name,
        party_mobile: party.mobile_1,
        party_gst: partyGst.trim() || undefined,
        shop_name_used: shopNameUsed,
        shop_gst_used: shopGstUsed || undefined,
        date,
        items: computedLines,
        extra_discount_paise: extraDiscPaise,
        weight_charge_paise: weightPaise,
        wages_charge_paise: wagesPaise,
        reason: returnReason || 'Return'
      });
      navigate('/returns');
    } else if (billKind === 'booking') {
      const totalAdv = bookingMode === 'split' ? cashPaise + onlinePaise : rupeesToPaise(bookingAdvance);
      if (totalAdv > totals.total_paise) {
        notify('Advance cannot exceed the booking total.', 'error');
        return;
      }
      if (editId) {
        updateBooking(editId, {
          party_id: party.id,
          party_name: party.name,
          party_mobile: party.mobile_1,
          party_gst: partyGst.trim() || undefined,
          shop_name_used: shopNameUsed,
          shop_gst_used: shopGstUsed || undefined,
          ...qrFields,
          address: deliveryAddress || party.address || '',
          items: computedLines,
          discount_paise: extraDiscPaise,
          weight_charge_paise: weightPaise,
          wages_charge_paise: wagesPaise,
          advance_paise: totalAdv,
          payment_mode: bookingMode,
          cash_advance_paise: cashPaise,
          online_advance_paise: onlinePaise,
          booking_date: date,
          expected_delivery_date: deliveryDate,
          account_id: accountId,
          notes
        });
        navigate('/bookings');
        return;
      }
      createBooking({
        party_id: party.id,
        party_name: party.name,
        party_mobile: party.mobile_1,
        party_gst: partyGst.trim() || undefined,
        shop_name_used: shopNameUsed,
        shop_gst_used: shopGstUsed || undefined,
        ...qrFields,
        address: deliveryAddress || party.address || 'Surat',
        items: computedLines,
        extra_discount_paise: extraDiscPaise,
        weight_charge_paise: weightPaise,
        wages_charge_paise: wagesPaise,
        advance_paise: totalAdv,
        payment_mode: bookingMode,
        cash_advance_paise: cashPaise,
        online_advance_paise: onlinePaise,
        booking_date: date,
        expected_delivery_date: deliveryDate,
        account_id: accountId,
        notes
      });
      navigate('/bookings');
    }
  };

  if (previewDoc) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 no-print">
          <h1 className="text-xl font-extrabold text-emerald-700">Bill {previewDoc.bill_no} Saved!</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setPreviewDoc(null)}>Create Another Bill</Button>
            <Button onClick={() => navigate('/sales')}>All Sales</Button>
          </div>
        </div>
        <InvoiceDocument sale={previewDoc} shop={state.shopProfile} />
      </div>
    );
  }

  const returnOrigBills =
    billKind === 'sale_return'
      ? state.sales.filter((s) => !s.deleted_at)
      : state.purchases.filter((p) => !p.deleted_at);

  const isSupplierFlow = billKind === 'purchase' || billKind === 'purchase_return';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {editId ? t('billing.editBill') : t('nav.new_sale')}
            </h1>
            {editId && <Badge variant="warning">EDITING</Badge>}
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            5-in-1 multi-item bill builder: Sale, Purchase, Sale Return, Purchase Return &amp; Advance Booking
          </p>
        </div>
      </div>

      {/* 5-Option Bill Type Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {BILL_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = billKind === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={Boolean(editId) && !active}
              onClick={() => handleTabSwitch(tab.id)}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 min-h-[52px] rounded-xl border px-2 py-2 text-xs sm:text-sm font-bold transition-all disabled:opacity-40 ${
                active
                  ? 'border-blue-900 bg-blue-900 text-white shadow-md'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-blue-50 hover:border-blue-300'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{tab.short}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Bill Header Firm & Saved GST Selector */}
        <Card className="border-2 border-blue-200 bg-gradient-to-r from-blue-50/80 via-white to-amber-50/60">
          <CardContent className="p-3 sm:p-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-blue-950">
                <Building2 className="h-4 w-4 text-blue-900" />
                Select Bill Header Firm &amp; Saved GST
              </div>
              <span className="text-[11px] font-semibold text-slate-600">
                Both GST numbers are saved once in Shop Profile
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => selectFirm('primary')}
                className={`flex flex-col items-start rounded-xl border-2 px-3.5 py-2.5 text-left transition-all ${
                  shopNameUsed === state.shopProfile.shop_name_primary
                    ? 'border-blue-900 bg-blue-900 text-white shadow-md'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-blue-400 hover:bg-blue-50'
                }`}
              >
                <span className="text-sm font-extrabold tracking-wide">{state.shopProfile.shop_name_primary}</span>
                <span className={`text-[11px] font-mono mt-0.5 ${
                  shopNameUsed === state.shopProfile.shop_name_primary ? 'text-blue-100' : 'text-slate-600'
                }`}>
                  GST 1: {state.shopProfile.gst_number || 'Not set (add in Shop Profile)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => selectFirm('secondary')}
                className={`flex flex-col items-start rounded-xl border-2 px-3.5 py-2.5 text-left transition-all ${
                  shopNameUsed === state.shopProfile.shop_name_secondary
                    ? 'border-amber-600 bg-amber-600 text-white shadow-md'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-amber-400 hover:bg-amber-50'
                }`}
              >
                <span className="text-sm font-extrabold tracking-wide">{state.shopProfile.shop_name_secondary}</span>
                <span className={`text-[11px] font-mono mt-0.5 ${
                  shopNameUsed === state.shopProfile.shop_name_secondary ? 'text-amber-50' : 'text-slate-600'
                }`}>
                  GST 2: {state.shopProfile.gst_number_secondary || 'Not set (add in Shop Profile)'}
                </span>
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Party + GST + Dates */}
        <Card>
          <CardHeader>
            <CardTitle>{isSupplierFlow ? t('billing.supplier') : t('billing.customer')}, GST &amp; Details</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <Label>{isSupplierFlow ? t('billing.supplier') : t('billing.customer')} *</Label>
              <div className="flex gap-2">
                <SearchablePartySelect
                  parties={allParties}
                  value={partyId}
                  placeholder={`Search ${isSupplierFlow ? 'supplier' : 'customer'} by name, mobile or GST...`}
                  addNewLabel={`+ Add New ${isSupplierFlow ? 'Supplier' : 'Customer'}`}
                  onSelect={(newId) => handlePartyChange(newId)}
                  onRequestNewParty={() => setQuickPartyOpen(true)}
                />
                <Button type="button" variant="outline" onClick={() => setQuickPartyOpen(true)}>
                  <UserPlus className="h-4 w-4" />
                  <span className="hidden sm:inline">New</span>
                </Button>
              </div>
            </div>

            <div className="sm:col-span-3">
              <Label>{t('billing.partyGst')}</Label>
              <Input
                value={partyGst}
                onChange={(e) => setPartyGst(e.target.value.toUpperCase())}
                placeholder="e.g. 24ABCPK1234F1Z5"
              />
            </div>

            <div className="sm:col-span-3">
              <Label>{billKind === 'booking' ? t('billing.bookingDate') : t('app.date')}</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>

            {billKind === 'purchase' && (
              <div className="sm:col-span-4">
                <Label>Supplier Bill No</Label>
                <Input value={supplierBillNo} onChange={(e) => setSupplierBillNo(e.target.value)} placeholder="e.g. GP/901" />
              </div>
            )}

            {(billKind === 'sale_return' || billKind === 'purchase_return') && (
              <>
                <div className="sm:col-span-6">
                  <Label>{t('billing.originalBill')} (optional – loads items)</Label>
                  <Select value={originalBillId} onChange={(e) => handleOriginalBillSelect(e.target.value)}>
                    <option value="">-- Direct Multi-Item Return --</option>
                    {returnOrigBills.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bill_no} – {b.party_name} ({formatINR(b.total_paise)})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-6">
                  <Label>{t('billing.reason')}</Label>
                  <Input value={returnReason} onChange={(e) => setReturnReason(e.target.value)} required />
                </div>
              </>
            )}

            {billKind === 'booking' && (
              <>
                <div className="sm:col-span-4">
                  <Label>{t('billing.expectedDelivery')}</Label>
                  <Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} required />
                </div>
                <div className="sm:col-span-8">
                  <Label>{t('billing.deliveryAddress')} *</Label>
                  <Input
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Site / house delivery address"
                    required
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Busy / Tally-Style Voucher Header + Full-Width Multi-Item Table */}
        <Card className="overflow-hidden border-2 border-blue-200 bg-sky-50/40">
          {/* Voucher Header Strip */}
          <div className="bg-gradient-to-r from-sky-100 via-blue-50 to-sky-100 border-b border-blue-200 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span><strong className="text-slate-600">Firm:</strong> <span className={`font-extrabold ${shopNameUsed === state.shopProfile.shop_name_secondary ? 'text-amber-700' : 'text-blue-950'}`}>{shopNameUsed}</span></span>
              <span><strong className="text-slate-600">Series:</strong> <span className="font-extrabold text-blue-950">Main</span></span>
              <span>
                <strong className="text-slate-600">Date:</strong>{' '}
                <span className="font-extrabold text-blue-950">{date.split('-').reverse().join('-')}</span>
                {dayLabel && <span className="ml-1 text-blue-800 font-semibold">({dayLabel})</span>}
              </span>
              <span>
                <strong className="text-slate-600">Type:</strong>{' '}
                <span className="font-extrabold text-blue-950">{BILL_TABS.find((x) => x.id === billKind)?.label}</span>
              </span>
              <span>
                <strong className="text-slate-600">Party:</strong>{' '}
                <span className="font-extrabold text-slate-900">{selectedPartyObj?.name || 'Select'}</span>
                <span className="ml-1.5 text-[11px] font-semibold text-blue-900">
                  (Cur. Bal: {formatINR(Math.abs(selectedPartyBalance))} {selectedPartyBalance >= 0 ? 'Dr' : 'Cr'})
                </span>
                {partyGst && (
                  <span className="ml-1.5 text-[11px] font-mono font-bold text-emerald-800">(GSTIN: {partyGst})</span>
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-600">Mat. Centre:</span>
                <Select
                  className="min-h-[34px] h-[34px] py-0 text-xs w-32 bg-white"
                  value={defaultLocId}
                  onChange={(e) => {
                    const nextLoc = e.target.value;
                    setDefaultLocId(nextLoc);
                    setLines((prev) => prev.map((l) => (!l.item_id ? { ...l, location_id: nextLoc } : l)));
                  }}
                >
                  {locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </Select>
              </div>
              <Button type="button" size="sm" variant="outline" className="min-h-[34px] bg-white" onClick={() => setQuickItemOpen(true)}>
                <PackagePlus className="h-3.5 w-3.5" />
                {t('billing.addNewItem')}
              </Button>
              <Button type="button" size="sm" variant="amber" className="min-h-[34px]" onClick={() => addRows(5)}>
                <Plus className="h-3.5 w-3.5" />
                +5 Rows
              </Button>
            </div>
          </div>

          {/* Wide Spreadsheet Voucher Grid */}
          <div className="overflow-x-auto bg-white">
            <table className="w-full min-w-[920px] border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-800 font-bold text-[11px] sm:text-xs">
                  <th className="border-r border-slate-300 px-2 py-2 text-center w-11">S.N.</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-left min-w-[340px] w-[42%]">
                    Item (Type to Search)
                  </th>
                  <th className="border-r border-slate-300 px-2 py-2 text-left w-28">Location</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-right w-24">Qty.</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-center w-16">Unit</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-right w-28">Price (Rs.)</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-right w-24">Disc (Rs.)</th>
                  {billKind !== 'sale' && <th className="border-r border-slate-300 px-2 py-2 text-right w-16">GST %</th>}
                  <th className="border-r border-slate-300 px-2 py-2 text-right w-32">Amount (Rs.)</th>
                  <th className="px-1 py-2 text-center w-9"></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, idx) => {
                  const calc = computedLineMap.get(line.id);
                  const it = items.find((i) => i.id === line.item_id);
                  const isActiveRow = activeLineId === line.id;
                  const useBuyRate = billKind === 'purchase' || billKind === 'purchase_return';

                  return (
                    <tr
                      key={line.id}
                      className={`border-b border-slate-300 transition-colors ${
                        isActiveRow ? 'bg-blue-50/50' : idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'
                      }`}
                    >
                      <td className="border-r border-slate-300 px-1.5 py-0 text-center font-bold text-slate-700 bg-slate-50/70">
                        {idx + 1}
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <SearchableItemSelect
                          items={items}
                          value={line.item_id}
                          useBuyRate={useBuyRate}
                          placeholder={idx === 0 ? 'Search item name / SKU / HSN...' : 'Search item...'}
                          onFocusRow={() => setActiveLineId(line.id)}
                          onSelect={(newItemId) => updateLine(line.id, { item_id: newItemId })}
                          onClear={() => updateLine(line.id, { item_id: '' })}
                          onRequestNewItem={() => setQuickItemOpen(true)}
                        />
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <select
                          value={line.location_id || defaultLocId}
                          onFocus={() => setActiveLineId(line.id)}
                          onChange={(e) => updateLine(line.id, { location_id: e.target.value })}
                          className="w-full h-9 bg-transparent px-1.5 text-xs text-slate-700 focus:outline-none focus:bg-blue-50"
                        >
                          {locs.map((l) => (
                            <option key={l.id} value={l.id}>{l.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.quantity}
                          onFocus={() => setActiveLineId(line.id)}
                          onChange={(e) => updateLine(line.id, { quantity: e.target.value })}
                          placeholder={it ? '1' : ''}
                          className="w-full h-9 bg-transparent px-2 text-right font-bold text-blue-950 tabular-nums focus:outline-none focus:bg-slate-900 focus:text-white"
                        />
                      </td>
                      <td className="border-r border-slate-300 px-1.5 py-0 text-center text-xs font-semibold text-blue-900 uppercase">
                        {it?.unit || ''}
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <input
                          type="number"
                          step="0.01"
                          value={line.rate}
                          onFocus={() => setActiveLineId(line.id)}
                          onChange={(e) => updateLine(line.id, { rate: e.target.value })}
                          className="w-full h-9 bg-transparent px-2 text-right font-bold text-slate-900 tabular-nums focus:outline-none focus:bg-slate-900 focus:text-white"
                        />
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <input
                          type="number"
                          step="0.01"
                          value={line.item_id ? line.discount : ''}
                          onFocus={() => setActiveLineId(line.id)}
                          onChange={(e) => updateLine(line.id, { discount: e.target.value })}
                          className="w-full h-9 bg-transparent px-2 text-right text-xs text-slate-700 tabular-nums focus:outline-none focus:bg-blue-50"
                        />
                      </td>
                      {billKind !== 'sale' && (
                        <td className="border-r border-slate-300 p-0">
                          <input
                            type="number"
                            value={line.item_id ? line.gst_percent : ''}
                            onFocus={() => setActiveLineId(line.id)}
                            onChange={(e) => updateLine(line.id, { gst_percent: e.target.value })}
                            className="w-full h-9 bg-transparent px-1.5 text-right text-xs text-slate-700 tabular-nums focus:outline-none focus:bg-blue-50"
                          />
                        </td>
                      )}
                      <td className="border-r border-slate-300 px-2 py-0 text-right font-extrabold text-blue-950 tabular-nums">
                        {calc ? formatINR(calc.line_total_paise, true).replace('₹', '') : ''}
                      </td>
                      <td className="p-0 text-center">
                        {(line.item_id || lines.length > 10) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (lines.length > 1) {
                                setLines((prev) => prev.filter((x) => x.id !== line.id));
                              } else {
                                updateLine(line.id, { item_id: '' });
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-600"
                            title="Clear / Remove row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-sky-100/80 border-t-2 border-blue-300 font-extrabold text-xs sm:text-sm">
                  <td colSpan={3} className="px-3 py-2 text-blue-950">
                    {activeRowItem ? (
                      <span>
                        Cur. Stock ({activeRowItem.name}):{' '}
                        {locs.map((l) => `${l.name}: ${activeRowItem.stock_by_location[l.id] || 0}`).join(' | ')}{' '}
                        ({Object.values(activeRowItem.stock_by_location).reduce((a, b) => a + b, 0)} {activeRowItem.unit})
                      </span>
                    ) : (
                      <span className="text-slate-600 font-semibold">
                        Click any row&apos;s Item box to search &amp; add items ({computedLines.length} filled)
                      </span>
                    )}
                  </td>
                  <td className="border-l border-blue-200 px-2 py-2 text-right tabular-nums text-blue-950">
                    {totalQty.toFixed(2)}
                  </td>
                  <td colSpan={billKind === 'sale' ? 3 : 4} className="px-2 py-2 text-right text-xs text-slate-600">
                    {billKind === 'sale' ? 'Items Total:' : 'Items Total (incl. GST):'}
                  </td>
                  <td className="border-l border-blue-200 px-2 py-2 text-right tabular-nums text-blue-950 text-sm sm:text-base">
                    {formatINR(totals.subtotal_paise + totals.gst_total_paise, true)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        {/* Payment & Summary (with Weight Charge & Wages Charge) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>
                {billKind === 'booking'
                  ? 'Advance Payment (Cash / Online / Split)'
                  : billKind === 'sale_return' || billKind === 'purchase_return'
                  ? 'Return Adjustment Notes'
                  : t('billing.paymentMode')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(billKind === 'sale' || billKind === 'purchase') && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['cash', 'online', 'split', 'credit'] as PaymentMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMode(m)}
                        className={`min-h-[48px] rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                          paymentMode === m
                            ? 'border-blue-900 bg-blue-900 text-white shadow'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {t(`billing.${m}`)}
                      </button>
                    ))}
                  </div>
                  {paymentMode === 'split' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                      <div>
                        <Label>{t('billing.cashAmount')} (₹)</Label>
                        <Input type="number" step="0.01" value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} placeholder="e.g. 2000" />
                      </div>
                      <div>
                        <Label>{t('billing.onlineAmount')} (₹)</Label>
                        <Input type="number" step="0.01" value={onlineAmount} onChange={(e) => setOnlineAmount(e.target.value)} placeholder="e.g. 3000" />
                      </div>
                      <p className="sm:col-span-2 text-xs text-slate-700">
                        Remaining <strong className="text-red-700">{formatINR(balancePaise)}</strong> posts to the party ledger.
                      </p>
                    </div>
                  )}
                  {(paymentMode === 'online' || paymentMode === 'split') && (
                    <div>
                      <Label>UPI / Bank Account</Label>
                      <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                        {upiAccounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} {a.upi_id ? `(${a.upi_id})` : ''}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}
                </>
              )}

              {billKind === 'booking' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {(['cash', 'online', 'split'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setBookingMode(m)}
                        className={`min-h-[48px] rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                          bookingMode === m
                            ? 'border-blue-900 bg-blue-900 text-white shadow'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {t(`billing.${m}`)}
                      </button>
                    ))}
                  </div>
                  {bookingMode === 'split' ? (
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                      <div>
                        <Label>Cash Advance (₹)</Label>
                        <Input type="number" step="0.01" value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} />
                      </div>
                      <div>
                        <Label>Online Advance (₹)</Label>
                        <Input type="number" step="0.01" value={onlineAmount} onChange={(e) => setOnlineAmount(e.target.value)} />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Label>{t('billing.advanceReceived')} (₹)</Label>
                      <Input type="number" step="0.01" value={bookingAdvance} onChange={(e) => setBookingAdvance(e.target.value)} />
                    </div>
                  )}
                  {(bookingMode === 'online' || bookingMode === 'split') && (
                    <div>
                      <Label>UPI / Bank Account</Label>
                      <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                        {upiAccounts.map((a) => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                      </Select>
                    </div>
                  )}
                </>
              )}

              <div>
                <Label>{t('app.notes')}</Label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery note, vehicle no, remarks..." />
              </div>

              {/* Auto Amount-Locked Payment QR Code (auto-hidden when Cash is selected) */}
              {isCashOnly ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-900 flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>Cash mode selected — payment QR code is automatically removed from this bill.</span>
                </div>
              ) : (
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="mb-0 flex items-center gap-1.5 text-blue-950">
                      <QrCode className="h-4 w-4" /> Auto Payment QR Code (Amount Locked)
                    </Label>
                    <Button type="button" size="sm" variant="outline" onClick={() => setAddQrOpen(true)}>
                      <Plus className="h-3.5 w-3.5" /> Add QR
                    </Button>
                  </div>
                  <Select value={selectedQrId} onChange={(e) => setSelectedQrId(e.target.value)}>
                    {state.shopProfile.upi_id && (
                      <option value="__auto_upi__">Auto QR – Shop UPI ({state.shopProfile.upi_id})</option>
                    )}
                    {savedQrs.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.label} {q.upi_id ? `(${q.upi_id})` : '(Image QR)'}
                      </option>
                    ))}
                    <option value="__none__">No QR Code on Bill</option>
                  </Select>
                  {(() => {
                    if (selectedQrId === '__none__') return null;
                    const activeQr = selectedQrId === '__auto_upi__' ? undefined : savedQrs.find((q) => q.id === selectedQrId);
                    const upiId = activeQr?.upi_id || state.shopProfile.upi_id || '';
                    const imgUrl = activeQr?.image_url || '';
                    const qrAmount = Math.max(0, qrPayablePaise);
                    if (!upiId && !imgUrl) {
                      return (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                          Save your UPI ID once in <strong>Shop Profile</strong> (or click <strong>+ Add QR</strong>) to auto-generate a payment QR with exact bill amount on every bill.
                        </p>
                      );
                    }
                    return (
                      <div className="flex items-center gap-3 bg-white border border-blue-200 rounded-lg p-2.5">
                        {imgUrl ? (
                          <img src={imgUrl} alt={activeQr?.label || 'Payment QR'} className="h-20 w-20 object-contain border border-slate-100 rounded" />
                        ) : (
                          <QRCodeSVG
                            value={`upi://pay?pa=${upiId}&pn=${encodeURIComponent(shopNameUsed)}&am=${(qrAmount / 100).toFixed(2)}&cu=INR`}
                            size={80}
                          />
                        )}
                        <div className="text-xs space-y-0.5">
                          <p className="font-bold text-slate-900">{activeQr?.label || `${shopNameUsed} Auto UPI QR`}</p>
                          {upiId && <p className="font-mono text-slate-600">{upiId}</p>}
                          <p className="font-extrabold text-blue-900">
                            {effectivePaymentMode === 'split' && onlinePaise > 0
                              ? `Online share: ${formatINR(qrAmount)}`
                              : `Auto-generated for ${formatINR(qrAmount)}`}
                          </p>
                          <p className="text-[10px] text-slate-500">Customer scans &amp; pays exact amount directly</p>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader><CardTitle>Bill Summary</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">{t('billing.subtotal')}</span>
                <span className="font-semibold tabular-nums">{formatINR(totals.subtotal_paise)}</span>
              </div>
              {(billKind !== 'sale' || totals.gst_total_paise > 0) && (
                <div className="flex justify-between">
                  <span className="text-slate-600">{t('billing.gst')}</span>
                  <span className="font-semibold tabular-nums">{formatINR(totals.gst_total_paise)}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-700 font-medium">{t('billing.weightCharge')} (₹)</span>
                <Input className="w-28 min-h-[38px] text-right" type="number" step="0.01" value={weightCharge} onChange={(e) => setWeightCharge(e.target.value)} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-700 font-medium">{t('billing.wagesCharge')} (₹)</span>
                <Input className="w-28 min-h-[38px] text-right" type="number" step="0.01" value={wagesCharge} onChange={(e) => setWagesCharge(e.target.value)} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">{t('billing.extraDiscount')} (₹)</span>
                <Input className="w-28 min-h-[38px] text-right" type="number" step="0.01" value={extraDiscount} onChange={(e) => setExtraDiscount(e.target.value)} />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t('billing.roundOff')}</span>
                <span className="tabular-nums">{formatINR(totals.round_off_paise, true)}</span>
              </div>
              <div className="flex justify-between border-t-2 border-blue-900 pt-2 text-lg font-extrabold text-blue-950">
                <span>{t('billing.grandTotal')}</span>
                <span className="tabular-nums">{formatINR(totals.total_paise)}</span>
              </div>
              {billKind !== 'sale_return' && billKind !== 'purchase_return' && (
                <div className="rounded-lg bg-slate-100 p-2.5 text-xs space-y-1">
                  <div className="flex justify-between"><span>Paid / Advance:</span><strong className="text-emerald-700 tabular-nums">{formatINR(paidPaise)}</strong></div>
                  <div className="flex justify-between"><span>Balance:</span><strong className="text-red-700 tabular-nums">{formatINR(balancePaise)}</strong></div>
                </div>
              )}
              <Button type="submit" size="lg" className="w-full mt-2">
                <Receipt className="h-5 w-5" />
                {editId ? `Update ${BILL_TABS.find((x) => x.id === billKind)?.short}` : `Save ${BILL_TABS.find((x) => x.id === billKind)?.label}`}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>

      {/* Quick Add Customer / Supplier Modal */}
      <Modal open={quickPartyOpen} onClose={() => setQuickPartyOpen(false)} title={`Add New ${isSupplierFlow ? 'Supplier' : 'Customer'}`}>
        <form onSubmit={handleQuickAddParty} className="space-y-3">
          <div><Label>Name *</Label><Input value={qpName} onChange={(e) => setQpName(e.target.value)} required /></div>
          <div><Label>Mobile *</Label><Input value={qpMobile} onChange={(e) => setQpMobile(e.target.value)} required /></div>
          <div><Label>{t('billing.partyGst')}</Label><Input value={qpGst} onChange={(e) => setQpGst(e.target.value.toUpperCase())} placeholder="Optional" /></div>
          <div><Label>Address</Label><Input value={qpAddress} onChange={(e) => setQpAddress(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setQuickPartyOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Quick Add QR Code Modal */}
      <Modal open={addQrOpen} onClose={() => setAddQrOpen(false)} title="Add Payment QR Code">
        <div className="space-y-3">
          <div><Label>QR Label *</Label><Input value={newQrLabel} onChange={(e) => setNewQrLabel(e.target.value)} placeholder="e.g. PhonePe Shop QR" /></div>
          <div><Label>UPI ID (optional if uploading QR image)</Label><Input value={newQrUpi} onChange={(e) => setNewQrUpi(e.target.value)} placeholder="krishnatraders@ybl" /></div>
          <div>
            <Label>Upload QR Code Image (optional)</Label>
            <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-xs font-semibold hover:bg-slate-100">
              <Upload className="h-4 w-4" /> {newQrImg ? 'QR Image Ready ✓' : 'Choose QR Image'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try { setNewQrImg(await compressImageFile(f, 600, 0.85)); } catch { notify('Invalid QR image', 'error'); }
                }}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddQrOpen(false)}>{t('app.cancel')}</Button>
            <Button
              onClick={() => {
                if (!newQrLabel.trim() || (!newQrUpi.trim() && !newQrImg)) {
                  notify('Enter a label and UPI ID or QR image.', 'error');
                  return;
                }
                const created = addQrCode({ label: newQrLabel.trim(), upi_id: newQrUpi.trim() || undefined, image_url: newQrImg || undefined });
                setSelectedQrId(created.id);
                setNewQrLabel(''); setNewQrUpi(''); setNewQrImg('');
                setAddQrOpen(false);
              }}
            >
              Save &amp; Select QR
            </Button>
          </div>
        </div>
      </Modal>

      {/* Quick Add Item Modal (with Photo Upload) */}
      <Modal open={quickItemOpen} onClose={() => setQuickItemOpen(false)} title={t('inventory.addItem')}>
        <form onSubmit={handleQuickAddItem} className="space-y-3">
          <div><Label>{t('inventory.itemName')} *</Label><Input value={qiName} onChange={(e) => setQiName(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t('inventory.unit')}</Label><Select value={qiUnit} onChange={(e) => setQiUnit(e.target.value)}>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</Select></div>
            <div><Label>{t('inventory.gstPercent')}</Label><Input type="number" value={qiGst} onChange={(e) => setQiGst(e.target.value)} /></div>
            <div><Label>Purchase Rate (₹) *</Label><Input type="number" step="0.01" value={qiBuy} onChange={(e) => setQiBuy(e.target.value)} required /></div>
            <div><Label>Selling Rate (₹) *</Label><Input type="number" step="0.01" value={qiSell} onChange={(e) => setQiSell(e.target.value)} required /></div>
            <div><Label>Opening Stock</Label><Input type="number" value={qiStock} onChange={(e) => setQiStock(e.target.value)} /></div>
          </div>
          <div>
            <Label>Item Photo</Label>
            <div className="flex items-center gap-3">
              {qiPhoto && <img src={qiPhoto} alt="item" className="h-14 w-14 rounded-lg object-cover border border-slate-200" />}
              <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-3 text-xs font-semibold hover:bg-slate-100">
                <Upload className="h-4 w-4" /> Upload Photo
                <input type="file" accept="image/*" className="hidden" onChange={handleQuickPhoto} />
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setQuickItemOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
