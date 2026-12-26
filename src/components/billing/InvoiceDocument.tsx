import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { Download, Printer, Share2 } from 'lucide-react';
import { Sale, ShopProfile } from '@/types';
import { buildUpiUrl, formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { downloadElementAsPdf } from '@/lib/pdf';
import { openWhatsApp } from '@/lib/whatsapp';
import { Button } from '@/components/ui';

export const InvoiceDocument: React.FC<{ sale: Sale; shop: ShopProfile }> = ({ sale, shop }) => {
  const { t } = useTranslation();
  const [format, setFormat] = useState<'a4' | 'thermal80'>('a4');
  const [downloading, setDownloading] = useState(false);
  const docRef = useRef<HTMLDivElement>(null);

  const headerPrimary = sale.shop_name_used || shop.shop_name_primary;
  const headerShowSecondary = !sale.shop_name_used;
  const isCashOnly = sale.payment_mode === 'cash';
  const qrAmountPaise =
    sale.balance_paise > 0
      ? sale.balance_paise
      : sale.payment_mode === 'split' && sale.online_amount_paise > 0
      ? sale.online_amount_paise
      : sale.total_paise;
  const activeUpiId = isCashOnly ? '' : (sale.qr_upi_id || shop.upi_id);
  const activeQrImage = isCashOnly ? '' : (sale.qr_image_url || '');
  const upiUrl = activeUpiId
    ? buildUpiUrl({
        upiId: activeUpiId,
        shopName: headerPrimary,
        amountPaise: qrAmountPaise,
        billNo: sale.bill_no
      })
    : '';

  const handleDownloadPdf = async () => {
    if (!docRef.current) return;
    setDownloading(true);
    try {
      await downloadElementAsPdf(docRef.current, `${sale.bill_no.replace(/\//g, '-')}_${format}`, { format });
    } finally {
      setDownloading(false);
    }
  };

  const handleShareWhatsApp = () => {
    const lines = [
      `*${sale.shop_name_used || `${shop.shop_name_primary} & ${shop.shop_name_secondary}`}*`,
      `${t('billing.billNo')}: ${sale.bill_no}`,
      `${t('app.date')}: ${formatDateDDMMYYYY(sale.date)}`,
      `${t('billing.party')}: ${sale.party_name}`,
      `Total: ${formatINR(sale.total_paise)}`,
      `Paid: ${formatINR(sale.paid_paise)}`,
      `Balance Due: ${formatINR(sale.balance_paise)}`,
      activeUpiId && sale.balance_paise > 0 ? `UPI ID: ${activeUpiId}` : '',
      t('billing.thankYou')
    ]
      .filter(Boolean)
      .join('\n');
    openWhatsApp(sale.party_mobile, lines);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => setFormat('a4')}
            className={`min-h-[38px] rounded-md px-3 text-xs font-bold ${format === 'a4' ? 'bg-blue-900 text-white' : 'text-slate-700'}`}
          >
            {t('billing.formatA4')}
          </button>
          <button
            type="button"
            onClick={() => setFormat('thermal80')}
            className={`min-h-[38px] rounded-md px-3 text-xs font-bold ${format === 'thermal80' ? 'bg-blue-900 text-white' : 'text-slate-700'}`}
          >
            {t('billing.formatThermal')}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            {t('app.print')}
          </Button>
          <Button size="sm" onClick={handleDownloadPdf} disabled={downloading}>
            <Download className="h-4 w-4" />
            {downloading ? t('app.loading') : t('app.downloadPdf')}
          </Button>
          <Button size="sm" variant="emerald" onClick={handleShareWhatsApp}>
            <Share2 className="h-4 w-4" />
            {t('app.shareWhatsapp')}
          </Button>
        </div>
      </div>

      {/* Printable Surface */}
      <div className="overflow-x-auto bg-slate-100 p-2 sm:p-4 rounded-xl">
        <div
          ref={docRef}
          className={`print-container mx-auto bg-white text-slate-900 border border-slate-300 shadow-sm ${
            format === 'thermal80' ? 'thermal-print w-[310px] p-3 text-[11px]' : 'w-full max-w-[780px] p-6 sm:p-8 text-xs sm:text-sm'
          }`}
        >
          {/* Shop Header */}
          <div className={`border-b-2 border-blue-900 pb-3 mb-3 ${format === 'thermal80' ? 'text-center' : 'flex items-start justify-between gap-4'}`}>
            <div className={format === 'thermal80' ? '' : 'flex items-start gap-3'}>
              {shop.logo_url && format === 'a4' && (
                <img src={shop.logo_url} alt="Logo" className="h-14 w-14 rounded-lg object-cover border border-slate-200" />
              )}
              <div>
                <h1 className={`font-extrabold tracking-tight text-blue-950 ${format === 'thermal80' ? 'text-base' : 'text-xl sm:text-2xl'}`}>
                  {headerPrimary}
                </h1>
                {headerShowSecondary && (
                  <h2 className={`font-extrabold text-amber-600 ${format === 'thermal80' ? 'text-sm' : 'text-base sm:text-lg'}`}>
                    {shop.shop_name_secondary}
                  </h2>
                )}
                <p className="text-[11px] text-slate-600 mt-1">{shop.address}</p>
                <p className="text-[11px] font-semibold text-slate-800">
                  Ph: {shop.phone} {shop.email ? `• ${shop.email}` : ''}
                </p>
                {(sale.shop_gst_used || shop.gst_number) && (
                  <p className="text-[11px] font-bold text-slate-900 mt-0.5">
                    {t('app.gst')}: {sale.shop_gst_used || shop.gst_number}
                    {!sale.shop_gst_used && shop.gst_number_secondary ? ` | ${shop.gst_number_secondary}` : ''}
                  </p>
                )}
              </div>
            </div>
            {format === 'a4' && (
              <div className="text-right shrink-0">
                <span className="inline-block rounded bg-blue-900 px-3 py-1 text-xs font-extrabold text-white tracking-wider">
                  {t('billing.taxInvoice')}
                </span>
                <p className="mt-2 text-xs font-bold text-slate-900">{t('billing.billNo')}: {sale.bill_no}</p>
                <p className="text-xs text-slate-700">{t('app.date')}: {formatDateDDMMYYYY(sale.date)}</p>
              </div>
            )}
          </div>

          {format === 'thermal80' && (
            <div className="border-b border-dashed border-slate-400 pb-2 mb-2 text-[11px]">
              <p className="font-bold text-center uppercase">{t('billing.taxInvoice')}</p>
              <div className="flex justify-between mt-1">
                <span>{t('billing.billNo')}: <strong>{sale.bill_no}</strong></span>
                <span>{formatDateDDMMYYYY(sale.date)}</span>
              </div>
            </div>
          )}

          {/* Customer Block */}
          <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
            <p className="text-[10px] font-bold uppercase text-slate-500">{t('billing.customer')}</p>
            <p className="font-bold text-slate-900">{sale.party_name}</p>
            {sale.party_mobile && <p className="text-[11px] text-slate-700">Mob: {sale.party_mobile}</p>}
            {sale.party_gst && <p className="text-[11px] font-semibold text-blue-900">{t('app.gst')}: {sale.party_gst}</p>}
            {sale.party_address && <p className="text-[11px] text-slate-700">{sale.party_address}</p>}
          </div>

          {/* Items Table */}
          <table className="w-full border-collapse mb-3">
            <thead>
              <tr className="bg-blue-950 text-white text-[10px] sm:text-[11px]">
                <th className="border border-blue-950 px-1.5 py-1.5 text-left">#</th>
                <th className="border border-blue-950 px-1.5 py-1.5 text-left">{t('billing.item')}</th>
                {format === 'a4' && <th className="border border-blue-950 px-1.5 py-1.5 text-center">HSN</th>}
                <th className="border border-blue-950 px-1.5 py-1.5 text-right">{t('billing.qty')}</th>
                <th className="border border-blue-950 px-1.5 py-1.5 text-right">{t('billing.rate')}</th>
                <th className="border border-blue-950 px-1.5 py-1.5 text-right">{t('billing.lineTotal')}</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((line, idx) => (
                <tr key={line.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                  <td className="border border-slate-200 px-1.5 py-1.5 align-top">{idx + 1}</td>
                  <td className="border border-slate-200 px-1.5 py-1.5 align-top font-semibold">
                    {line.item_name}
                    {line.discount_paise > 0 && (
                      <div className="text-[10px] text-emerald-700 font-normal">Disc: -{formatINR(line.discount_paise)}</div>
                    )}
                  </td>
                  {format === 'a4' && <td className="border border-slate-200 px-1.5 py-1.5 text-center">{line.hsn_code || '-'}</td>}
                  <td className="border border-slate-200 px-1.5 py-1.5 text-right tabular-nums whitespace-nowrap">
                    {line.quantity} {format === 'a4' ? line.unit : ''}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 text-right tabular-nums whitespace-nowrap">
                    {formatINR(line.rate_paise)}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 text-right font-bold tabular-nums whitespace-nowrap">
                    {formatINR(line.line_total_paise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals + Payment Split */}
          <div className={`gap-4 ${format === 'thermal80' ? 'space-y-3' : 'grid grid-cols-12'}`}>
            <div className={format === 'thermal80' ? '' : 'col-span-7 space-y-2'}>
              {/* Payment Breakdown */}
              <div className="rounded-lg border border-slate-200 p-2.5 text-[11px] space-y-1">
                <p className="font-bold text-slate-900 uppercase">
                  {t('billing.paymentMode')}: {sale.payment_mode.toUpperCase()}
                </p>
                {sale.cash_amount_paise > 0 && (
                  <div className="flex justify-between">
                    <span>{t('billing.cashAmount')}:</span>
                    <span className="font-bold tabular-nums">{formatINR(sale.cash_amount_paise)}</span>
                  </div>
                )}
                {sale.online_amount_paise > 0 && (
                  <div className="flex justify-between">
                    <span>{t('billing.onlineAmount')}:</span>
                    <span className="font-bold tabular-nums">{formatINR(sale.online_amount_paise)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-1">
                  <span>{t('app.paid')}:</span>
                  <span className="font-bold text-emerald-700 tabular-nums">{formatINR(sale.paid_paise)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold">{t('billing.creditAmount')}:</span>
                  <span className={`font-extrabold tabular-nums ${sale.balance_paise > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                    {formatINR(sale.balance_paise)}
                  </span>
                </div>
              </div>

              {/* Selected Payment QR Code (hidden automatically for Cash bills) */}
              {!isCashOnly && (activeQrImage || (activeUpiId && upiUrl)) && (
                <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50/50 p-2.5">
                  <div className="bg-white p-1.5 rounded border border-slate-200 shrink-0">
                    {activeQrImage ? (
                      <img src={activeQrImage} alt="Payment QR" className={format === 'thermal80' ? 'h-[76px] w-[76px] object-contain' : 'h-[92px] w-[92px] object-contain'} />
                    ) : (
                      <QRCodeSVG value={upiUrl} size={format === 'thermal80' ? 76 : 92} level="M" />
                    )}
                  </div>
                  <div className="text-[11px] min-w-0">
                    <p className="font-bold text-blue-950">{sale.qr_label || t('app.scanToPay')}</p>
                    {activeUpiId && <p className="font-semibold text-slate-700 break-all">{activeUpiId}</p>}
                    <p className="font-extrabold text-slate-900 mt-0.5 tabular-nums">{formatINR(qrAmountPaise)}</p>
                  </div>
                </div>
              )}
            </div>

            <div className={format === 'thermal80' ? '' : 'col-span-5'}>
              <div className="rounded-lg border border-slate-300 p-2.5 space-y-1 text-[11px] sm:text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">{t('billing.subtotal')}:</span>
                  <span className="tabular-nums font-semibold">{formatINR(sale.subtotal_paise)}</span>
                </div>
                {sale.gst_total_paise > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('billing.gst')}:</span>
                    <span className="tabular-nums font-semibold">{formatINR(sale.gst_total_paise)}</span>
                  </div>
                )}
                {(sale.weight_charge_paise || 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('billing.weightCharge')}:</span>
                    <span className="tabular-nums font-semibold">+{formatINR(sale.weight_charge_paise || 0)}</span>
                  </div>
                )}
                {(sale.wages_charge_paise || 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('billing.wagesCharge')}:</span>
                    <span className="tabular-nums font-semibold">+{formatINR(sale.wages_charge_paise || 0)}</span>
                  </div>
                )}
                {sale.discount_paise > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{t('billing.extraDiscount')}:</span>
                    <span className="tabular-nums font-semibold">-{formatINR(sale.discount_paise)}</span>
                  </div>
                )}
                {sale.round_off_paise !== 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('billing.roundOff')}:</span>
                    <span className="tabular-nums">{formatINR(sale.round_off_paise, true)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t-2 border-blue-900 pt-1.5 text-sm sm:text-base font-extrabold text-blue-950">
                  <span>{t('billing.grandTotal')}:</span>
                  <span className="tabular-nums">{formatINR(sale.total_paise)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Terms & Signature Box */}
          <div className={`mt-4 border-t border-slate-300 pt-3 gap-4 ${format === 'thermal80' ? 'space-y-3' : 'flex items-end justify-between'}`}>
            <div className="text-[10px] sm:text-[11px] text-slate-600 whitespace-pre-line flex-1">
              {shop.bill_terms && (
                <>
                  <p className="font-bold text-slate-900 mb-0.5">{t('billing.terms')}:</p>
                  <p>{shop.bill_terms}</p>
                </>
              )}
              {shop.extra_instructions && (
                <p className="mt-1.5 italic text-slate-700">{shop.extra_instructions}</p>
              )}
              {sale.notes && <p className="mt-1 font-semibold text-slate-800">Note: {sale.notes}</p>}
            </div>

            {/* Required EMPTY bordered Signature & Stamp box for hand signing/stamping */}
            <div className={`${format === 'thermal80' ? 'w-full' : 'w-[220px] shrink-0'}`}>
              <div className="h-24 w-full rounded border-2 border-slate-800 bg-white flex flex-col justify-end items-center pb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  {t('app.signatureStamp')}
                </span>
              </div>
            </div>
          </div>

          <p className="mt-3 text-center text-[10px] font-semibold text-slate-500">
            {t('billing.thankYou')}
          </p>
        </div>
      </div>
    </div>
  );
};
