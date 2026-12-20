import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { LanguageCode } from '@/types';

const LANGS: Array<{ code: LanguageCode; label: string; native: string }> = [
  { code: 'en', label: 'EN', native: 'English' },
  { code: 'hi', label: 'हिं', native: 'हिंदी' },
  { code: 'gu', label: 'ગુ', native: 'ગુજરાતી' }
];

export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { i18n } = useTranslation();
  const { setLanguage } = useAppStore();
  const active = (i18n.language || 'en').slice(0, 2) as LanguageCode;

  if (compact) {
    return (
      <div className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
        {LANGS.map((l) => (
          <button
            key={l.code}
            type="button"
            onClick={() => setLanguage(l.code)}
            className={`min-h-[32px] rounded-md px-2 text-xs font-bold transition-colors ${
              active === l.code ? 'bg-blue-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
            title={l.native}
          >
            {l.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Globe className="h-4 w-4 text-slate-500" />
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLanguage(l.code)}
          className={`min-h-[40px] rounded-lg border px-3 text-sm font-semibold transition-colors ${
            active === l.code
              ? 'border-blue-900 bg-blue-900 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {l.native}
        </button>
      ))}
    </div>
  );
};
