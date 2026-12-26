import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard, Eye, Pencil, PlusCircle, Receipt, Search, Trash2 } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { Sale } from '@/types';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { Badge, Button, Card, CardContent, EmptyState, Input, Modal } from '@/components/ui';
import { InvoiceDocument } from '@/components/billing/InvoiceDocument';
import { PaymentLinkModal } from '@/components/billing/PaymentLinkModal';
import { DeleteConfirmModal } from '@/components/billing/DeleteConfirmModal';

export const SalesPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state, isOwner, hasPermission, softDelete } = useAppStore();
  const [search, setSearch] = useState('');
  const [firmFilter, setFirmFilter] = useState<'all' | 'primary' | 'secondary'>('all');
  const [viewSale, setViewSale] = useState<Sale | null>(null);
  const [paySale, setPaySale] = useState<Sale | null>(null);
  const [deleteSale, setDeleteSale] = useState<Sale | null>(null);

  const primaryName = state.shopProfile.shop_name_primary;
  const secondaryName = state.shopProfile.shop_name_secondary;
  const sales = state.sales
    .filter((s) => !s.deleted_at)
    .filter((s) => {
      const firm = s.shop_name_used || primaryName;
      if (firmFilter === 'primary') return firm === primaryName;
      if (firmFilter === 'secondary') return firm === secondaryName;
      return true;
    })
    .filter((s) => !search.trim() || s.bill_no.toLowerCase().includes(search.toLowerCase()) || s.party_name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.sales')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">{sales.length} invoices</p>
        </div>
        {hasPermission('sales', 'add') && (
          <Button onClick={() => navigate('/sales/new')}>
            <PlusCircle className="h-4 w-4" />
            {t('nav.new_sale')}
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input className="pl-9" placeholder="Search bill no or customer..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          <Button size="sm" variant={firmFilter === 'all' ? 'default' : 'outline'} onClick={() => setFirmFilter('all')}>All Firms</Button>
          <Button size="sm" variant={firmFilter === 'primary' ? 'default' : 'outline'} onClick={() => setFirmFilter('primary')}>{primaryName}</Button>
          <Button size="sm" variant={firmFilter === 'secondary' ? 'amber' : 'outline'} onClick={() => setFirmFilter('secondary')}>{secondaryName}</Button>
        </div>
      </div>

      {sales.length === 0 ? (
        <EmptyState icon={<Receipt className="h-6 w-6" />} title={t('app.noRecords')} />
      ) : (
        <div className="space-y-2.5">
          {sales.map((s) => (
            <Card key={s.id}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-blue-950">{s.bill_no}</span>
                    <Badge variant={(s.shop_name_used || primaryName) === secondaryName ? 'warning' : 'default'}>
                      {s.shop_name_used || primaryName}
                    </Badge>
                    <Badge variant={s.balance_paise === 0 ? 'success' : 'warning'}>
                      {s.balance_paise === 0 ? 'PAID' : `DUE ${formatINR(s.balance_paise)}`}
                    </Badge>
                    <Badge variant="neutral">{s.payment_mode.toUpperCase()}</Badge>
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-1">{s.party_name}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateDDMMYYYY(s.date)} • {s.items.length} item(s) • Cash {formatINR(s.cash_amount_paise)} • Online {formatINR(s.online_amount_paise)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="text-right mr-2">
                    <p className="text-[10px] text-slate-500 uppercase font-semibold">Total</p>
                    <p className="text-base font-extrabold text-slate-900 tabular-nums">{formatINR(s.total_paise)}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setViewSale(s)}>
                    <Eye className="h-4 w-4" />
                    Bill / PDF
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => navigate(`/sales/new?type=sale&editId=${s.id}`)}>
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                  {s.balance_paise > 0 && (
                    <Button size="sm" variant="amber" onClick={() => setPaySale(s)}>
                      <CreditCard className="h-4 w-4" />
                      Request Pay
                    </Button>
                  )}
                  {isOwner && (
                    <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setDeleteSale(s)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal open={Boolean(viewSale)} onClose={() => setViewSale(null)} title={viewSale?.bill_no || 'Invoice'} maxWidth="max-w-4xl">
        {viewSale && <InvoiceDocument sale={viewSale} shop={state.shopProfile} />}
      </Modal>

      <PaymentLinkModal
        open={Boolean(paySale)}
        onClose={() => setPaySale(null)}
        target={paySale ? {
          target_type: 'sale',
          target_id: paySale.id,
          target_ref: paySale.bill_no,
          party_name: paySale.party_name,
          party_mobile: paySale.party_mobile,
          due_paise: paySale.balance_paise
        } : null}
      />

      <DeleteConfirmModal
        open={Boolean(deleteSale)}
        onClose={() => setDeleteSale(null)}
        title={deleteSale?.bill_no || ''}
        onConfirm={() => { if (deleteSale) softDelete('sales', deleteSale.id, deleteSale.bill_no); }}
      />
    </div>
  );
};
