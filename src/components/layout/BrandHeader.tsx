import React from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, ShieldCheck } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';

export const BrandHeader: React.FC = () => {
  const { t } = useTranslation();
  const { state, isSupabaseLive } = useAppStore();
  const { shopProfile } = state;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-900 p-5 sm:p-7 text-white shadow-lg">
      <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-amber-400/15 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-12 left-10 h-36 w-36 rounded-full bg-blue-400/15 blur-2xl" />

      <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5 sm:gap-5">
          {shopProfile.logo_url ? (
            <img
              src={shopProfile.logo_url}
              alt="Shop Logo"
              className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-xl border-2 border-amber-400/60 bg-white object-cover shadow"
            />
          ) : (
            <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-xl border-2 border-amber-400/70 bg-white/10 text-amber-300 shadow">
              <Building2 className="h-7 w-7 sm:h-8 sm:w-8" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.08] text-white">
              {shopProfile.shop_name_primary}
            </h1>
            <h2 className="mt-0.5 text-xl sm:text-3xl font-extrabold tracking-tight leading-[1.1] text-amber-300">
              {shopProfile.shop_name_secondary}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm font-semibold text-blue-100">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-0.5 border border-white/15">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                {t('app.gst')} 1: {shopProfile.gst_number || 'Not Set'}
              </span>
              {shopProfile.gst_number_secondary && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-400/20 px-2.5 py-0.5 border border-amber-300/30 text-amber-100">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                  {t('app.gst')} 2: {shopProfile.gst_number_secondary}
                </span>
              )}
              <span>{shopProfile.phone}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end shrink-0">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold border ${
              isSupabaseLive
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                : 'bg-amber-400/20 border-amber-300/40 text-amber-100'
            }`}
          >
            {isSupabaseLive ? t('app.liveBadge') : t('app.demoBadge')}
          </span>
        </div>
      </div>
    </div>
  );
};
