import React from 'react';
import { useParams } from 'react-router-dom';
import { Image as ImageIcon, Phone, ShieldAlert } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatINR } from '@/lib/format';
import { buildWhatsAppLink } from '@/lib/whatsapp';
import { Button, Card, CardContent } from '@/components/ui';

export const PublicCataloguePage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { state } = useAppStore();
  const link = state.catalogueLinks.find((l) => l.token === token && l.active);

  if (!link) {
    return (
      <div className="min-h-dvh bg-slate-50 flex items-center justify-center p-6">
        <Card className="max-w-md w-full text-center p-8 space-y-3">
          <ShieldAlert className="h-10 w-10 text-red-600 mx-auto" />
          <h1 className="text-xl font-extrabold text-slate-900">Catalogue Link Inactive</h1>
          <p className="text-sm text-slate-600">This public catalogue link has expired or been revoked by the shop owner.</p>
        </Card>
      </div>
    );
  }

  const publicItems = state.items.filter((it) => !it.deleted_at && it.show_in_catalogue);

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="bg-blue-950 text-white py-6 px-4 text-center shadow">
        <h1 className="text-2xl sm:text-3xl font-extrabold">{state.shopProfile.shop_name_primary}</h1>
        <h2 className="text-lg font-extrabold text-amber-300">{state.shopProfile.shop_name_secondary}</h2>
        <p className="text-xs text-blue-200 mt-1">{state.shopProfile.address}</p>
        <p className="text-xs font-semibold text-white mt-1 inline-flex items-center gap-1">
          <Phone className="h-3.5 w-3.5" />
          {state.shopProfile.phone}
        </p>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-4">
        <h3 className="text-lg font-extrabold text-slate-900">{link.title}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {publicItems.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <div className="aspect-[4/3] bg-slate-100">
                {item.photos[0] ? (
                  <img src={item.photos[0]} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-slate-400">
                    <ImageIcon className="h-8 w-8" />
                  </div>
                )}
              </div>
              <CardContent className="p-3 space-y-2">
                <p className="text-sm font-bold text-slate-900 line-clamp-2">{item.name}</p>
                {item.description && <p className="text-xs text-slate-500 line-clamp-2">{item.description}</p>}
                {link.show_prices && (
                  <p className="text-base font-extrabold text-blue-950 tabular-nums">
                    {formatINR(item.selling_price_paise)} <span className="text-xs font-normal text-slate-500">/ {item.unit}</span>
                  </p>
                )}
                <a
                  href={buildWhatsAppLink(state.shopProfile.phone, `Hello, I am interested in "${item.name}" from ${state.shopProfile.shop_name_primary}.`)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button size="sm" variant="emerald" className="w-full">Inquire on WhatsApp</Button>
                </a>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
};
