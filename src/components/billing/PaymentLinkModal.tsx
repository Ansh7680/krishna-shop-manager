import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Copy, CreditCard, Share2 } from 'lucide-react';
import { PaymentLinkRecord } from '@/types';
import { useAppStore } from '@/store/AppStoreContext';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/lib/format';
import { openWhatsApp } from '@/lib/whatsapp';
import { Badge, Button, Input, Label, Modal } from '@/components/ui';

export const PaymentLinkModal: React.FC<{
  open: boolean;
  onClose: () => void;
  target: {
    target_type: 'sale' | 'ledger' | 'booking';
    target_id: string;
    target_ref: string;
    party_name: string;
    party_mobile?: string;
    due_paise: number;
  } | null;
}> = ({ open, onClose, target }) => {
  const { t } = useTranslation();
  const { state, createPaymentLink, simulatePaymentWebhookPaid, notify } = useAppStore();
  const [amountRupees, setAmountRupees] = useState('');
  const [created, setCreated] = useState<PaymentLinkRecord | null>(null);

  React.useEffect(() => {
    if (target) {
      setAmountRupees(String(paiseToRupees(target.due_paise)));
      setCreated(null);
    }
  }, [target]);

  if (!target) return null;

  const liveRecord = created ? state.paymentLinks.find((l) => l.id === created.id) || created : null;

  const handleCreate = () => {
    const reqPaise = rupeesToPaise(amountRupees);
    if (reqPaise <= 0 || reqPaise > target.due_paise) {
      notify(`Enter an amount between ₹1 and ${formatINR(target.due_paise)}`, 'error');
      return;
    }
    const link = createPaymentLink({
      target_type: target.target_type,
      target_id: target.target_id,
      target_ref: target.target_ref,
      party_name: target.party_name,
      party_mobile: target.party_mobile,
      amount_paise: reqPaise
    });
    setCreated(link);
  };

  const handleCopy = () => {
    if (!liveRecord) return;
    navigator.clipboard.writeText(liveRecord.short_url);
    notify(t('app.copied'));
  };

  const handleWhatsApp = () => {
    if (!liveRecord) return;
    const msg = `Namaste ${target.party_name}, please pay ${formatINR(liveRecord.amount_paise)} for ${state.shopProfile.shop_name_primary} (${target.target_ref}) using this secure link: ${liveRecord.short_url}`;
    openWhatsApp(target.party_mobile, msg);
  };

  return (
    <Modal open={open} onClose={onClose} title={t('finance.paymentLinkTitle')} description={t('finance.partialAllowed')}>
      {!liveRecord ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            <p className="font-bold text-slate-900">{target.party_name}</p>
            <p className="text-xs text-slate-600">{target.target_ref} • Due: <strong>{formatINR(target.due_paise)}</strong></p>
            <p className="text-xs text-blue-800 mt-1 font-semibold">
              Provider: {state.shopProfile.payment_provider.toUpperCase()} (Sandbox Test Mode)
            </p>
          </div>

          <div>
            <Label>Amount to Request (₹)</Label>
            <Input
              type="number"
              min="1"
              max={paiseToRupees(target.due_paise)}
              step="0.01"
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
            />
          </div>

          <div className="flex gap-2">
            <Button className="flex-1" onClick={handleCreate}>
              <CreditCard className="h-4 w-4" />
              {t('finance.createPaymentLink')}
            </Button>
            <Button variant="outline" onClick={onClose}>
              {t('app.cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-900 uppercase">{liveRecord.provider} Link ({liveRecord.mode})</span>
              <Badge variant={liveRecord.status === 'paid' ? 'success' : 'warning'}>{liveRecord.status.toUpperCase()}</Badge>
            </div>
            <p className="text-lg font-extrabold text-slate-900 tabular-nums">{formatINR(liveRecord.amount_paise)}</p>
            <p className="text-xs font-mono bg-white border border-emerald-200 rounded px-2.5 py-2 break-all">{liveRecord.short_url}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleCopy}>
              <Copy className="h-4 w-4" />
              {t('app.copyLink')}
            </Button>
            <Button variant="emerald" onClick={handleWhatsApp}>
              <Share2 className="h-4 w-4" />
              {t('app.shareWhatsapp')}
            </Button>
          </div>

          {liveRecord.status !== 'paid' && (
            <div className="border-t border-slate-200 pt-3">
              <p className="text-xs text-slate-600 mb-2">
                In production, Razorpay/Cashfree calls the Supabase webhook automatically. For testing right now:
              </p>
              <Button variant="amber" className="w-full" onClick={() => simulatePaymentWebhookPaid(liveRecord.id)}>
                <CheckCircle2 className="h-4 w-4" />
                {t('finance.simulateWebhook')}
              </Button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};
