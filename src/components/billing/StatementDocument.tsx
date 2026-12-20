import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { LedgerEntry, ShopProfile } from '@/types';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { downloadElementAsPdf } from '@/lib/pdf';
import { Button } from '@/components/ui';

export const StatementDocument: React.FC<{
  partyName: string;
  entries: LedgerEntry[];
  shop: ShopProfile;
}> = ({ partyName, entries, shop }) => {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);

  const totalCredit = entries.filter((e) => e.entry_type === 'credit').reduce((s, e) => s + e.balance_paise, 0);
  const totalDebit = entries.filter((e) => e.entry_type === 'debit').reduce((s, e) => s + e.balance_paise, 0);

  return (
    <div className="space-y-3">
      <div className="flex justify-end no-print">
        <Button size="sm" onClick={() => ref.current && downloadElementAsPdf(ref.current, `statement_${partyName.replace(/\s+/g, '_')}.pdf`)}>
          <Download className="h-4 w-4" />
          {t('app.downloadPdf')}
        </Button>
      </div>
      <div ref={ref} className="bg-white border border-slate-300 rounded-xl p-6 space-y-4">
        <div className="border-b-2 border-blue-900 pb-3">
          <h2 className="text-xl font-extrabold text-blue-950">{shop.shop_name_primary} &amp; {shop.shop_name_secondary}</h2>
          <p className="text-xs text-slate-600">{shop.address} • {t('app.gst')}: {shop.gst_number}</p>
          <p className="text-sm font-bold text-slate-900 mt-2">Account Statement: {partyName}</p>
        </div>

        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-blue-950 text-white">
              <th className="border border-blue-950 p-2 text-left">Date</th>
              <th className="border border-blue-950 p-2 text-left">Ref</th>
              <th className="border border-blue-950 p-2 text-left">Type</th>
              <th className="border border-blue-950 p-2 text-right">Amount</th>
              <th className="border border-blue-950 p-2 text-right">Paid</th>
              <th className="border border-blue-950 p-2 text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="border border-slate-200 p-2">{formatDateDDMMYYYY(e.date)}</td>
                <td className="border border-slate-200 p-2">{e.reference_no || '-'}</td>
                <td className="border border-slate-200 p-2 uppercase">{e.entry_type === 'credit' ? 'Receivable' : 'Payable'}</td>
                <td className="border border-slate-200 p-2 text-right tabular-nums">{formatINR(e.amount_paise)}</td>
                <td className="border border-slate-200 p-2 text-right tabular-nums">{formatINR(e.paid_paise)}</td>
                <td className="border border-slate-200 p-2 text-right font-bold tabular-nums">{formatINR(e.balance_paise)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-between items-end pt-3 border-t border-slate-200">
          <div className="text-xs space-y-1">
            <p>Total Receivable: <strong className="text-emerald-700">{formatINR(totalCredit)}</strong></p>
            <p>Total Payable: <strong className="text-red-700">{formatINR(totalDebit)}</strong></p>
          </div>
          <div className="w-44 h-20 border-2 border-slate-800 rounded flex items-end justify-center pb-1">
            <span className="text-[10px] font-bold uppercase">{t('app.signatureStamp')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
