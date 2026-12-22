import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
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
  formatBillNumber,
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
  const [series, setSeries] = useState('Main');
  const [voucherGstType, setVoucherGstType] = useState('L/GST-18%');
  const [defaultMatCentre, setDefaultMatCentre] = useState(locs[0]?.id || '');
  const [activeRowIdx, setActiveRowIdx] = useState<number>(0);
  const [shopGstUsed, setShopGstUsed] = useState(state.shopProfile.gst_number || '');
  const savedQrs = state.shopProfile.qr_codes || [];
  const [selectedQrId, setSelectedQrId] = useState(savedQrs.find((q) => q.is_default)?.id || savedQrs[0]?.id || '');
  const [addQrOpen, setAddQrOpen] = useState(false);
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

  const makeBlankLine = (locId = defaultMatCentre || locs[0]?.id || ''): DraftLine => ({
    id: generateId('line'),
    item_id: '',
    location_id: locId,
    quantity: '',
    rate: '',
    discount: '0',
    gst_percent: '18'
  });

  const makePaddedLines = (existing: DraftLine[], minRows = 10): DraftLine[] => {
    const out = [...existing];
    while (out.length < minRows) {
      out.push(makeBlankLine());
    }
    return out;
  };

  const defaultItem = items[0];
  const [lines, setLines] = useState<DraftLine[]>(() =>
    makePaddedLines(
      defaultItem
        ? [
            {
              id: generateId('line'),
              item_id: defaultItem.id,
              location_id: locs[0]?.id || '',
              quantity: '1',
              rate: String(defaultItem.selling_price_paise / 100),
              discount: '0',
              gst_percent: String(defaultItem.gst_percent ?? 18)
            }
          ]
        : [],
      10
    )
  );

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
      setExtraDiscount(String(paiseToRupees(s.discount_paise)));
      setWeightCharge(String(paiseToRupees(s.weight_charge_paise || 0)));
      setWagesCharge(String(paiseToRupees(s.wages_charge_paise || 0)));
      setPaymentMode(s.payment_mode);
      setCashAmount(String(paiseToRupees(s.cash_amount_paise)));
      setOnlineAmount(String(paiseToRupees(s.online_amount_paise)));
      if (s.account_id) setAccountId(s.account_id);
      setNotes(s.notes || '');
      setLines(makePaddedLines(s.items.map((i) => ({
        id: i.id,
        item_id: i.item_id,
        location_id: i.location_id,
        quantity: String(i.quantity),
        rate: String(paiseToRupees(i.rate_paise)),
        discount: String(paiseToRupees(i.discount_paise)),
        gst_percent: String(i.gst_percent)
      })), 10));
    } else if (initialType === 'purchase') {
      const p = state.purchases.find((x) => x.id === editId);
      if (!p) return;
      setBillKind('purchase');
      setDate(p.date);
      setSupplierBillNo(p.supplier_bill_no || '');
      setPartyId(p.party_id);
      setPartyGst(p.party_gst || '');
      setExtraDiscount(String(paiseToRupees(p.discount_paise)));
      setWeightCharge(String(paiseToRupees(p.weight_charge_paise || 0)));
      setWagesCharge(String(paiseToRupees(p.wages_charge_paise || 0)));
      setPaymentMode(p.payment_mode);
      setCashAmount(String(paiseToRupees(p.cash_amount_paise)));
      setOnlineAmount(String(paiseToRupees(p.online_amount_paise)));
      if (p.account_id) setAccountId(p.account_id);
      setNotes(p.notes || '');
      setLines(makePaddedLines(p.items.map((i) => ({
        id: i.id,
        item_id: i.item_id,
        location_id: i.location_id,
        quantity: String(i.quantity),
        rate: String(paiseToRupees(i.rate_paise)),
        discount: String(paiseToRupees(i.discount_paise)),
        gst_percent: String(i.gst_percent)
      })), 10));
    } else if (initialType === 'sale_return' || initialType === 'purchase_return') {
      const r = state.returns.find((x) => x.id === editId);
      if (!r) return;
      setBillKind(r.return_type);
      setDate(r.date);
      setPartyId(r.party_id);
      setPartyGst(r.party_gst || '');
      setOriginalBillId(r.original_bill_id || '');
      setReturnReason(r.reason || '');
      setExtraDiscount(String(paiseToRupees(r.discount_paise || 0)));
      setWeightCharge(String(paiseToRupees(r.weight_charge_paise || 0)));
      setWagesCharge(String(paiseToRupees(r.wages_charge_paise || 0)));
      setLines(makePaddedLines(r.items.map((i) => ({
        id: i.id,
        item_id: i.item_id,
        location_id: i.location_id,
        quantity: String(i.quantity),
        rate: String(paiseToRupees(i.rate_paise)),
        discount: String(paiseToRupees(i.discount_paise)),
        gst_percent: String(i.gst_percent)
      })), 10));
    } else if (initialType === 'booking') {
      const b = state.bookings.find((x) => x.id === editId);
      if (!b) return;
      setBillKind('booking');
      setDate(b.booking_date);
      setDeliveryDate(b.expected_delivery_date);
      setDeliveryAddress(b.address);
      setPartyId(b.party_id);
      setPartyGst(b.party_gst || '');
      setExtraDiscount(String(paiseToRupees(b.discount_paise || 0)));
      setWeightCharge(String(paiseToRupees(b.weight_charge_paise || 0)));
      setWagesCharge(String(paiseToRupees(b.wages_charge_paise || 0)));
      setBookingMode(b.payment_mode);
      setBookingAdvance(String(paiseToRupees(b.advance_paise)));
      setCashAmount(String(paiseToRupees(b.cash_advance_paise)));
      setOnlineAmount(String(paiseToRupees(b.online_advance_paise)));
      setNotes(b.notes || '');
      setLines(makePaddedLines(b.items.map((i) => ({
        id: i.id,
        item_id: i.item_id,
        location_id: i.location_id,
        quantity: String(i.quantity),
        rate: String(paiseToRupees(i.rate_paise)),
        discount: String(paiseToRupees(i.discount_paise)),
        gst_percent: String(i.gst_percent)
      })), 10));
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
    setLines(
      makePaddedLines(
        orig.items.map((i) => ({
          id: generateId('line'),
          item_id: i.item_id,
          location_id: i.location_id,
          quantity: String(i.quantity),
          rate: String(paiseToRupees(i.rate_paise)),
          discount: String(paiseToRupees(i.discount_paise)),
          gst_percent: String(i.gst_percent)
        })),
        10
      )
    );
  };

  const lineCalcById = useMemo(() => {
    const map: Record<string, ReturnType<typeof calculateBillLine>> = {};
    lines.forEach((l) => {
      const item = items.find((i) => i.id === l.item_id);
      if (!item) return;
      const qtyNum = Number(l.quantity) || 0;
      if (qtyNum <= 0) return;
      map[l.id] = calculateBillLine({
        id: l.id,
        item_id: item.id,
        item_name: item.name,
        hsn_code: item.hsn_code,
        unit: item.unit,
        location_id: l.location_id || defaultMatCentre || locs[0]?.id || '',
        quantity: qtyNum,
        rate_paise: rupeesToPaise(l.rate),
        discount_paise: rupeesToPaise(l.discount),
        gst_percent: Number(l.gst_percent) || 0
      });
    });
    return map;
  }, [lines, items, locs, defaultMatCentre]);

  const computedLines = useMemo(() => {
    return lines
      .map((l) => lineCalcById[l.id])
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [lines, lineCalcById]);

  const totalQtySum = useMemo(
    () => computedLines.reduce((s, c) => s + c.quantity, 0),
    [computedLines]
  );

  const selectedParty = allParties.find((p) => p.id === partyId);
  const selectedPartyBalancePaise = useMemo(() => {
    if (!selectedParty) return 0;
    return state.ledgerEntries
      .filter((l) => !l.deleted_at && l.party_id === selectedParty.id)
      .reduce((sum, l) => sum + (l.entry_type === 'credit' ? l.balance_paise : -l.balance_paise), 0);
  }, [state.ledgerEntries, selectedParty]);

  const dateWeekday = useMemo(() => {
    const d = new Date(`${date}T12:00:00+05:30`);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Asia/Kolkata' });
  }, [date]);

  const voucherNoPreview = useMemo(() => {
    if (editId) {
      if (billKind === 'sale') return state.sales.find((x) => x.id === editId)?.bill_no || 'EDIT';
      if (billKind === 'purchase') return state.purchases.find((x) => x.id === editId)?.bill_no || 'EDIT';
      if (billKind === 'booking') return state.bookings.find((x) => x.id === editId)?.booking_no || 'EDIT';
      return state.returns.find((x) => x.id === editId)?.note_no || 'EDIT';
    }
    const prefix =
      billKind === 'sale'
        ? state.shopProfile.bill_prefix || 'KT'
        : billKind === 'purchase'
        ? 'KP'
        : billKind === 'sale_return'
        ? 'CN'
        : billKind === 'purchase_return'
        ? 'DN'
        : 'BK';
    const count =
      billKind === 'sale'
        ? state.sales.length + 1
        : billKind === 'purchase'
        ? state.purchases.length + 1
        : billKind === 'booking'
        ? state.bookings.length + 1
        : state.returns.length + 1;
    return formatBillNumber(prefix, date, count);
  }, [billKind, date, editId, state.bookings, state.purchases, state.returns, state.sales, state.shopProfile.bill_prefix]);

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

  const updateLine = (id: string, patch: Partial<DraftLine>) => {
    const useBuyRate = billKind === 'purchase' || billKind === 'purchase_return';
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        if (patch.item_id !== undefined) {
          if (!patch.item_id) {
            return { ...l, item_id: '', quantity: '', rate: '', discount: '0' };
          }
          const it = items.find((i) => i.id === patch.item_id);
          return {
            ...l,
            ...patch,
            location_id: l.location_id || defaultMatCentre || locs[0]?.id || '',
            quantity: l.quantity || '1',
            rate: it ? String((useBuyRate ? it.purchase_price_paise : it.selling_price_paise) / 100) : l.rate,
            gst_percent: it ? String(it.gst_percent) : l.gst_percent
          };
        }
        return { ...l, ...patch };
      })
    );
  };

  const addLine = () => {
    setLines((prev) => [...prev, makeBlankLine(defaultMatCentre || locs[0]?.id || '')]);
  };

  const handleMatCentreChange = (locId: string) => {
    setDefaultMatCentre(locId);
    setLines((prev) => prev.map((l) => ({ ...l, location_id: l.item_id ? l.location_id || locId : locId })));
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
    setLines((prev) => {
      const nextLine: DraftLine = {
        id: generateId('line'),
        item_id: created.id,
        location_id: defaultMatCentre || locs[0]?.id || '',
        quantity: '1',
        rate: String((useBuyRate ? created.purchase_price_paise : created.selling_price_paise) / 100),
        discount: '0',
        gst_percent: String(created.gst_percent)
      };
      const emptyIdx = prev.findIndex((l) => !l.item_id);
      if (emptyIdx >= 0) {
        const copy = [...prev];
        copy[emptyIdx] = nextLine;
        return copy;
      }
      return [...prev, nextLine];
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
    const activeQr = (state.shopProfile.qr_codes || []).find((q) => q.id === selectedQrId);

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
          shop_gst_used: shopGstUsed || undefined,
          qr_code_id: activeQr?.id,
          qr_label: activeQr?.label,
          qr_upi_id: activeQr?.upi_id,
          qr_image_url: activeQr?.image_url,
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
        shop_gst_used: shopGstUsed || undefined,
        qr_code_id: activeQr?.id,
        qr_label: activeQr?.label,
        qr_upi_id: activeQr?.upi_id,
        qr_image_url: activeQr?.image_url,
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
        {/* Classic BUSY/Tally-style Voucher Header & Spreadsheet Table */}
        <div className="rounded-xl border-2 border-slate-400 bg-[#e6f5fa] shadow-md overflow-hidden">
          {/* Top red/maroon Voucher Ribbon matching reference */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#c86655] px-4 py-1.5 text-white">
            <span className="text-xs sm:text-sm font-extrabold tracking-wide uppercase">
              {editId ? 'Modify' : 'Create'} {BILL_TABS.find((x) => x.id === billKind)?.label} Voucher
            </span>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <span>{state.shopProfile.shop_name_primary}</span>
              <span>•</span>
              <span>{voucherNoPreview}</span>
            </div>
          </div>

          {/* Voucher Meta Grid (Series / Date / Vch No. / Sale-Purchase Type) */}
          <div className="px-3 py-3 sm:px-5 sm:py-3.5 space-y-2.5 border-b border-slate-300 text-xs sm:text-sm">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
              <div className="md:col-span-2 flex items-center gap-2">
                <span className="text-slate-600 font-semibold w-14 shrink-0">Series</span>
                <select
                  value={series}
                  onChange={(e) => setSeries(e.target.value)}
                  className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  <option value="Main">Main</option>
                  <option value="GST">GST</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>

              <div className="md:col-span-4 flex items-center gap-2">
                <span className="text-slate-600 font-semibold w-12 shrink-0">Date</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
                {dateWeekday && <span className="text-blue-900 font-bold text-xs shrink-0">({dateWeekday})</span>}
              </div>

              <div className="md:col-span-3 flex items-center gap-2">
                <span className="text-slate-600 font-semibold shrink-0">Vch No.</span>
                <span className="h-9 flex-1 inline-flex items-center rounded border border-slate-300 bg-white/80 px-2.5 font-extrabold text-blue-950 truncate">
                  {voucherNoPreview}
                </span>
              </div>

              <div className="md:col-span-3 flex items-center gap-2">
                <span className="text-slate-600 font-semibold shrink-0">Type</span>
                <select
                  value={voucherGstType}
                  onChange={(e) => setVoucherGstType(e.target.value)}
                  className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  <option value="L/GST-18%">L/GST-18%</option>
                  <option value="L/GST-12%">L/GST-12%</option>
                  <option value="L/GST-5%">L/GST-5%</option>
                  <option value="I/GST-18%">I/GST-18%</option>
                  <option value="I/GST-12%">I/GST-12%</option>
                  <option value="Exempt">Exempt / Cash</option>
                </select>
              </div>
            </div>

            {/* Row 2: Party (with inline Cur. Bal. & GSTIN) + Mat. Centre */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start">
              <div className="md:col-span-6 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 font-semibold w-14 shrink-0">Party</span>
                  <select
                    value={partyId}
                    onChange={(e) => handlePartyChange(e.target.value)}
                    className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-extrabold text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-blue-700"
                  >
                    {allParties.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.mobile_1})
                      </option>
                    ))}
                  </select>
                  <Button type="button" size="sm" variant="outline" className="min-h-[36px] px-2.5" onClick={() => setQuickPartyOpen(true)}>
                    <UserPlus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">New</span>
                  </Button>
                </div>
                <div className="pl-16 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-bold text-blue-900">
                  <span>
                    ( Cur. Bal. : {formatINR(Math.abs(selectedPartyBalancePaise))}{' '}
                    {selectedPartyBalancePaise >= 0 ? 'Dr' : 'Cr'} )
                  </span>
                  <span className="inline-flex items-center gap-1">
                    ( GSTIN/UIN :
                    <input
                      type="text"
                      value={partyGst}
                      onChange={(e) => setPartyGst(e.target.value.toUpperCase())}
                      placeholder="Add GST No."
                      className="w-36 bg-transparent border-b border-blue-400 px-1 text-[11px] font-mono font-bold text-blue-950 focus:outline-none focus:border-blue-900"
                    />
                    )
                  </span>
                </div>
              </div>

              <div className="md:col-span-3 flex items-center gap-2">
                <span className="text-slate-600 font-semibold shrink-0">Mat. Centre</span>
                <select
                  value={defaultMatCentre}
                  onChange={(e) => handleMatCentreChange(e.target.value)}
                  className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {locs.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex items-center gap-2">
                <span className="text-slate-600 font-semibold shrink-0">
                  {billKind === 'purchase' ? 'Sup. Bill' : billKind === 'booking' ? 'Delivery' : 'Shop GST'}
                </span>
                {billKind === 'purchase' ? (
                  <input
                    value={supplierBillNo}
                    onChange={(e) => setSupplierBillNo(e.target.value)}
                    placeholder="e.g. GP/901"
                    className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                ) : billKind === 'booking' ? (
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    required
                    className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                ) : (
                  <select
                    value={shopGstUsed}
                    onChange={(e) => setShopGstUsed(e.target.value)}
                    className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-mono text-[11px] font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                  >
                    <option value={state.shopProfile.gst_number}>{state.shopProfile.gst_number || 'GST 1'}</option>
                    {state.shopProfile.gst_number_secondary && (
                      <option value={state.shopProfile.gst_number_secondary}>{state.shopProfile.gst_number_secondary}</option>
                    )}
                  </select>
                )}
              </div>
            </div>

            {/* Extra row for Return / Booking */}
            {(billKind === 'sale_return' || billKind === 'purchase_return') && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-1">
                <div className="md:col-span-6 flex items-center gap-2">
                  <span className="text-slate-600 font-semibold w-14 shrink-0">Orig. Bill</span>
                  <select
                    value={originalBillId}
                    onChange={(e) => handleOriginalBillSelect(e.target.value)}
                    className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-bold text-slate-900"
                  >
                    <option value="">-- Direct Multi-Item Return --</option>
                    {returnOrigBills.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bill_no} – {b.party_name} ({formatINR(b.total_paise)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-6 flex items-center gap-2">
                  <span className="text-slate-600 font-semibold shrink-0">Reason</span>
                  <input
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    required
                    className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-semibold text-slate-900"
                  />
                </div>
              </div>
            )}

            {billKind === 'booking' && (
              <div className="flex items-center gap-2 pt-1">
                <span className="text-slate-600 font-semibold w-14 shrink-0">Address</span>
                <input
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Full site / delivery address"
                  required
                  className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 font-semibold text-slate-900"
                />
              </div>
            )}

            {/* Row 3: Narration */}
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-semibold w-14 shrink-0">Narration</span>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Type narration / remarks / vehicle no..."
                className="h-8 flex-1 rounded border border-slate-300 bg-white px-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          </div>

          {/* Crisp Voucher Item Entry Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#d7eef7] px-3 py-1.5 border-b border-slate-400">
            <span className="text-[11px] font-bold text-slate-700">
              Click any row to add/edit items • {computedLines.length} filled row(s)
            </span>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" className="min-h-[32px] text-xs bg-white" onClick={() => setQuickItemOpen(true)}>
                <PackagePlus className="h-3.5 w-3.5" />
                + New Item
              </Button>
              <Button type="button" size="sm" variant="amber" className="min-h-[32px] text-xs" onClick={addLine}>
                <Plus className="h-3.5 w-3.5" />
                Add Row
              </Button>
            </div>
          </div>

          {/* Spreadsheet-style Multi-Item Voucher Table */}
          <div className="overflow-x-auto bg-white">
            <table className="w-full min-w-[780px] border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-100 text-slate-900 border-b-2 border-slate-400">
                  <th className="border-r border-slate-300 px-2 py-2 text-center w-12 font-extrabold">S.N.</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-left font-extrabold">Item</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-center w-28 font-extrabold">Mat. Centre</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-right w-24 font-extrabold">Qty.</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-left w-20 font-extrabold">Unit</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-right w-20 font-extrabold">GST %</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-right w-24 font-extrabold">Disc (₹)</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-right w-28 font-extrabold">Price (Rs.)</th>
                  <th className="border-r border-slate-300 px-2 py-2 text-right w-32 font-extrabold">Amount (Rs.)</th>
                  <th className="px-1.5 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, idx) => {
                  const selectedIt = items.find((i) => i.id === line.item_id);
                  const calc = lineCalcById[line.id];
                  const isActiveRow = activeRowIdx === idx;
                  return (
                    <tr
                      key={line.id}
                      onFocus={() => setActiveRowIdx(idx)}
                      onClick={() => setActiveRowIdx(idx)}
                      className={`border-b border-slate-300 h-9 transition-colors ${
                        isActiveRow ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="border-r border-slate-300 px-2 text-center font-bold text-slate-700 bg-slate-50/70">
                        {idx + 1}
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <select
                          value={line.item_id}
                          onChange={(e) => updateLine(line.id, { item_id: e.target.value })}
                          className="w-full h-9 px-2 bg-transparent font-bold text-blue-950 focus:bg-blue-50 focus:outline-none"
                        >
                          <option value="">-- Select Item --</option>
                          {items.map((it) => {
                            const stk = Object.values(it.stock_by_location).reduce((a, b) => a + b, 0);
                            return (
                              <option key={it.id} value={it.id}>
                                {it.name} (Stk: {stk} {it.unit})
                              </option>
                            );
                          })}
                        </select>
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <select
                          value={line.location_id || defaultMatCentre}
                          onChange={(e) => updateLine(line.id, { location_id: e.target.value })}
                          className="w-full h-9 px-1.5 bg-transparent text-xs font-semibold text-slate-700 focus:bg-blue-50 focus:outline-none"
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
                          onChange={(e) => updateLine(line.id, { quantity: e.target.value })}
                          placeholder={line.item_id ? '1.00' : ''}
                          className="w-full h-9 px-2 text-right font-extrabold text-blue-950 tabular-nums bg-transparent focus:bg-slate-900 focus:text-white focus:outline-none"
                        />
                      </td>
                      <td className="border-r border-slate-300 px-2 font-bold text-blue-900 uppercase text-xs whitespace-nowrap">
                        {selectedIt ? selectedIt.unit : ''}
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <input
                          type="number"
                          min="0"
                          max="28"
                          value={line.item_id ? line.gst_percent : ''}
                          disabled={!line.item_id}
                          onChange={(e) => updateLine(line.id, { gst_percent: e.target.value })}
                          className="w-full h-9 px-2 text-right text-xs font-semibold text-slate-700 tabular-nums bg-transparent focus:bg-slate-900 focus:text-white focus:outline-none disabled:opacity-40"
                        />
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.item_id ? line.discount : ''}
                          disabled={!line.item_id}
                          onChange={(e) => updateLine(line.id, { discount: e.target.value })}
                          className="w-full h-9 px-2 text-right text-xs font-semibold text-slate-700 tabular-nums bg-transparent focus:bg-slate-900 focus:text-white focus:outline-none disabled:opacity-40"
                        />
                      </td>
                      <td className="border-r border-slate-300 p-0">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.rate}
                          onChange={(e) => updateLine(line.id, { rate: e.target.value })}
                          placeholder={line.item_id ? '0.00' : ''}
                          className="w-full h-9 px-2 text-right font-extrabold text-slate-900 tabular-nums bg-transparent focus:bg-slate-900 focus:text-white focus:outline-none"
                        />
                      </td>
                      <td className="border-r border-slate-300 px-2 text-right font-extrabold text-blue-900 tabular-nums whitespace-nowrap">
                        {calc ? (calc.line_total_paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''}
                      </td>
                      <td className="px-1 text-center">
                        {line.item_id && (
                          <button
                            type="button"
                            onClick={() => updateLine(line.id, { item_id: '' })}
                            className="p-1 text-red-500 hover:bg-red-50 rounded"
                            title="Clear row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Live Stock & Column Totals Footer Bar (matching screenshot bottom strip) */}
          {(() => {
            const focusedLine = lines[activeRowIdx];
            const focusedItem = focusedLine ? items.find((i) => i.id === focusedLine.item_id) : undefined;
            const focusedStock = focusedItem
              ? Object.values(focusedItem.stock_by_location).reduce((a, b) => a + b, 0)
              : null;
            return (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#e6f5fa] border-t-2 border-slate-400 px-4 py-2 text-xs sm:text-sm font-extrabold">
                <span className="text-blue-900">
                  {focusedItem
                    ? `( Cur. Stock : ${focusedStock!.toFixed(2)} ${focusedItem.unit.toUpperCase()} )`
                    : '( Select any item row to view live stock )'}
                </span>
                <div className="flex items-center gap-6 tabular-nums">
                  <span className="text-slate-800">
                    Total Qty: <strong className="text-blue-950">{totalQtySum.toFixed(2)}</strong>
                  </span>
                  <span className="text-slate-800">
                    Items Total:{' '}
                    <strong className="text-blue-950 text-base">
                      {((totals.subtotal_paise + totals.gst_total_paise) / 100).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })()}
        </div>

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

              {/* Shop GST selector when 2nd GST exists */}
              {state.shopProfile.gst_number_secondary && (
                <div>
                  <Label>Shop GST Number on Bill</Label>
                  <Select value={shopGstUsed} onChange={(e) => setShopGstUsed(e.target.value)}>
                    <option value={state.shopProfile.gst_number}>GST 1: {state.shopProfile.gst_number}</option>
                    <option value={state.shopProfile.gst_number_secondary}>GST 2: {state.shopProfile.gst_number_secondary}</option>
                  </Select>
                </div>
              )}

              {/* Select / Add QR Code for Scanning */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="mb-0 flex items-center gap-1.5 text-blue-950">
                    <QrCode className="h-4 w-4" /> Select / Add Payment QR Code
                  </Label>
                  <Button type="button" size="sm" variant="outline" onClick={() => setAddQrOpen(true)}>
                    <Plus className="h-3.5 w-3.5" /> Add QR
                  </Button>
                </div>
                <Select value={selectedQrId} onChange={(e) => setSelectedQrId(e.target.value)}>
                  <option value="">No QR Code on Bill</option>
                  {savedQrs.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.label} {q.upi_id ? `(${q.upi_id})` : '(Image QR)'}
                    </option>
                  ))}
                </Select>
                {(() => {
                  const activeQr = savedQrs.find((q) => q.id === selectedQrId);
                  if (!activeQr) return null;
                  return (
                    <div className="flex items-center gap-3 bg-white border border-blue-200 rounded-lg p-2.5">
                      {activeQr.image_url ? (
                        <img src={activeQr.image_url} alt={activeQr.label} className="h-16 w-16 object-contain border border-slate-100 rounded" />
                      ) : activeQr.upi_id ? (
                        <QRCodeSVG value={`upi://pay?pa=${activeQr.upi_id}&pn=${encodeURIComponent(state.shopProfile.shop_name_primary)}&am=${(Math.max(0, balancePaise > 0 ? balancePaise : totals.total_paise) / 100).toFixed(2)}&cu=INR`} size={64} />
                      ) : null}
                      <div className="text-xs">
                        <p className="font-bold text-slate-900">{activeQr.label}</p>
                        {activeQr.upi_id && <p className="text-slate-600">{activeQr.upi_id}</p>}
                        <p className="font-bold text-blue-900">Scan to pay {formatINR(balancePaise > 0 ? balancePaise : totals.total_paise)}</p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader><CardTitle>Bill Summary</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">{t('billing.subtotal')}</span>
                <span className="font-semibold tabular-nums">{formatINR(totals.subtotal_paise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t('billing.gst')}</span>
                <span className="font-semibold tabular-nums">{formatINR(totals.gst_total_paise)}</span>
              </div>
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
