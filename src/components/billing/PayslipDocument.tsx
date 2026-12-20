import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Printer, Share2 } from 'lucide-react';
import { Payslip, ShopProfile } from '@/types';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { downloadElementAsPdf } from '@/lib/pdf';
import { openWhatsApp } from '@/lib/whatsapp';
import { Button } from '@/components/ui';

export const PayslipDocument: React.FC<{ payslip: Payslip; shop: ShopProfile; employeePhone?: string }> = ({
  payslip,
  shop,
  employeePhone
}) => {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const handleDownload = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      await downloadElementAsPdf(ref.current, `${payslip.payslip_no.replace(/\//g, '-')}.pdf`, { format: 'a4' });
    } finally {
      setBusy(false);
    }
  };

  const handleWhatsApp = () => {
    const msg = [
      `*${shop.shop_name_primary} – ${t('wages.payslips')}*`,
      `No: ${payslip.payslip_no} | Month: ${payslip.month}`,
      `Employee: ${payslip.employee_name}`,
      `Working Days: ${payslip.effective_days} | OT: ${payslip.overtime_hours} hrs`,
      `Gross Earned: ${formatINR(payslip.gross_paise)}`,
      `Advance Deducted: ${formatINR(payslip.advance_deducted_paise)}`,
      `*Net Pay: ${formatINR(payslip.net_pay_paise)}*`,
      payslip.paid ? `Status: PAID (${payslip.paid_mode?.toUpperCase()})` : 'Status: Pending'
    ].join('\n');
    openWhatsApp(employeePhone, msg);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2 no-print">
        <Button size="sm" variant="outline" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          {t('app.print')}
        </Button>
        <Button size="sm" onClick={handleDownload} disabled={busy}>
          <Download className="h-4 w-4" />
          {busy ? t('app.loading') : t('app.downloadPdf')}
        </Button>
        <Button size="sm" variant="emerald" onClick={handleWhatsApp}>
          <Share2 className="h-4 w-4" />
          {t('app.shareWhatsapp')}
        </Button>
      </div>

      <div ref={ref} className="bg-white border border-slate-300 rounded-xl p-6 text-slate-900 space-y-4">
        <div className="border-b-2 border-blue-900 pb-3 flex justify-between items-start">
          <div>
            <h2 className="text-xl font-extrabold text-blue-950">{shop.shop_name_primary}</h2>
            <p className="text-sm font-bold text-amber-600">{shop.shop_name_secondary}</p>
            <p className="text-xs text-slate-600">{shop.address}</p>
          </div>
          <div className="text-right">
            <span className="inline-block rounded bg-blue-900 px-2.5 py-1 text-xs font-bold text-white uppercase">
              {t('wages.payslips')}
            </span>
            <p className="text-xs font-bold mt-1">{payslip.payslip_no}</p>
            <p className="text-xs text-slate-600">Month: {payslip.month}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm bg-slate-50 rounded-lg p-3 border border-slate-200">
          <div><span className="text-slate-500">Name:</span> <strong>{payslip.employee_name}</strong></div>
          <div><span className="text-slate-500">Role:</span> <strong>{payslip.employee_role}</strong></div>
          <div><span className="text-slate-500">{t('wages.workingDays')}:</span> <strong>{payslip.effective_days}</strong> ({payslip.present_days}P / {payslip.half_days}H / {payslip.absent_days}A)</div>
          <div><span className="text-slate-500">{t('wages.overtime')}:</span> <strong>{payslip.overtime_hours} hrs</strong></div>
        </div>

        <table className="w-full text-sm border-collapse">
          <tbody>
            <tr>
              <td className="border border-slate-200 p-2.5">{t('wages.wagesEarned')}</td>
              <td className="border border-slate-200 p-2.5 text-right font-semibold tabular-nums">{formatINR(payslip.base_earned_paise)}</td>
            </tr>
            <tr>
              <td className="border border-slate-200 p-2.5">{t('wages.overtimePay')}</td>
              <td className="border border-slate-200 p-2.5 text-right font-semibold tabular-nums">{formatINR(payslip.overtime_paise)}</td>
            </tr>
            <tr className="bg-slate-50 font-bold">
              <td className="border border-slate-200 p-2.5">Gross Pay</td>
              <td className="border border-slate-200 p-2.5 text-right tabular-nums">{formatINR(payslip.gross_paise)}</td>
            </tr>
            <tr className="text-red-700">
              <td className="border border-slate-200 p-2.5">{t('wages.advanceDeducted')}</td>
              <td className="border border-slate-200 p-2.5 text-right font-semibold tabular-nums">-{formatINR(payslip.advance_deducted_paise)}</td>
            </tr>
            <tr className="bg-blue-950 text-white text-base font-extrabold">
              <td className="border border-blue-950 p-3">{t('wages.netPay')}</td>
              <td className="border border-blue-950 p-3 text-right tabular-nums">{formatINR(payslip.net_pay_paise)}</td>
            </tr>
          </tbody>
        </table>

        <div className="flex items-end justify-between pt-4 border-t border-slate-200">
          <div className="text-xs text-slate-600">
            Status: <strong className={payslip.paid ? 'text-emerald-700' : 'text-amber-700'}>
              {payslip.paid ? `PAID on ${formatDateDDMMYYYY(payslip.paid_date)} (${payslip.paid_mode?.toUpperCase()})` : 'UNPAID'}
            </strong>
          </div>
          <div className="w-48 h-20 border-2 border-slate-800 rounded flex items-end justify-center pb-1">
            <span className="text-[10px] font-bold uppercase text-slate-700">{t('app.signatureStamp')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
