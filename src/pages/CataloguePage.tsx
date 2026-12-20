import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, ExternalLink, Image as ImageIcon, Link2, Share2 } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatINR } from '@/lib/format';
import { openWhatsApp } from '@/lib/whatsapp';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Switch } from '@/components/ui';

export const CataloguePage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner, hasPermission, canViewItem, generateCatalogueLink, toggleCatalogueLink, notify } = useAppStore();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showPricesNew, setShowPricesNew] = useState(true);

  const items = state.items.filter((it) => !it.deleted_at && canViewItem(it));
  const activeLink = state.catalogueLinks.find((l) => l.active);
  const publicUrl = activeLink ? `${window.location.origin}/catalogue/${activeLink.token}` : '';

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleShareSelected = () => {
    const chosen = items.filter((i) => selectedIds.includes(i.id));
    if (chosen.length === 0) return;
    const lines = [
      `*${state.shopProfile.shop_name_primary} & ${state.shopProfile.shop_name_secondary}*`,
      `Selected Catalogue Items:`,
      '',
      ...chosen.map((it, idx) => `${idx + 1}. ${it.name} – ${formatINR(it.selling_price_paise)}/${it.unit}`),
      '',
      activeLink ? `View full catalogue: ${publicUrl}` : '',
      `Contact: ${state.shopProfile.phone}`
    ].filter(Boolean);
    openWhatsApp(undefined, lines.join('\n'));
  };

  const canManage = isOwner || hasPermission('inventory', 'edit');

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.catalogue')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Photo grid catalogue with shareable public link &amp; WhatsApp picker</p>
        </div>
        {selectedIds.length > 0 && (
          <Button variant="emerald" onClick={handleShareSelected}>
            <Share2 className="h-4 w-4" />
            {t('inventory.shareSelected')} ({selectedIds.length})
          </Button>
        )}
      </div>

      {/* Public Link Control Card */}
      {canManage && (
        <Card className="border-blue-200 bg-blue-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-blue-950">
              <Link2 className="h-5 w-5" />
              {t('inventory.publicCatalogueLink')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeLink ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <code className="flex-1 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs break-all font-semibold">
                    {publicUrl}
                  </code>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(publicUrl); notify(t('app.copied')); }}>
                      <Copy className="h-3.5 w-3.5" />
                      {t('app.copyLink')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => window.open(`/catalogue/${activeLink.token}`, '_blank')}>
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => toggleCatalogueLink(activeLink.id, { active: false })}>
                      {t('inventory.revokeLink')}
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                  <span>{activeLink.show_prices ? t('inventory.showPrices') : t('inventory.hidePrices')}</span>
                  <Switch
                    checked={activeLink.show_prices}
                    onCheckedChange={(v) => toggleCatalogueLink(activeLink.id, { show_prices: v })}
                  />
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                  <span>{showPricesNew ? t('inventory.showPrices') : t('inventory.hidePrices')}</span>
                  <Switch checked={showPricesNew} onCheckedChange={setShowPricesNew} />
                </div>
                <Button onClick={() => generateCatalogueLink('Krishna Traders Catalogue', showPricesNew)}>
                  <Link2 className="h-4 w-4" />
                  {t('inventory.generateLink')}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Photo Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {items.map((item) => {
          const isSelected = selectedIds.includes(item.id);
          const totalStock = Object.values(item.stock_by_location).reduce((a, b) => a + b, 0);
          return (
            <Card
              key={item.id}
              onClick={() => toggleSelect(item.id)}
              className={`cursor-pointer overflow-hidden transition-all ${
                isSelected ? 'ring-2 ring-emerald-600 border-emerald-600' : 'hover:shadow-md'
              }`}
            >
              <div className="relative aspect-[4/3] bg-slate-100">
                {item.photos[0] ? (
                  <img src={item.photos[0]} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-slate-400">
                    <ImageIcon className="h-8 w-8" />
                  </div>
                )}
                {isSelected && (
                  <div className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                    <Check className="h-4 w-4" />
                  </div>
                )}
                {!item.show_in_catalogue && (
                  <span className="absolute bottom-2 left-2 rounded bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                    Hidden from public
                  </span>
                )}
              </div>
              <CardContent className="p-3 space-y-1">
                <p className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-tight">{item.name}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-extrabold text-blue-950 tabular-nums">{formatINR(item.selling_price_paise)}</span>
                  <Badge variant={totalStock > 0 ? 'success' : 'danger'}>{totalStock} {item.unit}</Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
