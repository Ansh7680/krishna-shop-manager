import React from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui';

export const SettingsPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, isOwner, isSupabaseLive, resetDemoData } = useAppStore();

  return (
    <div className="space-y-4 max-w-2xl">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.settings')}</h1>

      <Card>
        <CardHeader><CardTitle>Language / भाषा / ભાષા</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <LanguageSwitcher />
          <p className="text-xs text-slate-500">Your chosen language is saved to your profile and applied automatically at next login.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Account Summary</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-1">
          <p>Name: <strong>{currentUser?.full_name}</strong></p>
          <p>Email: <strong>{currentUser?.email}</strong></p>
          <p>Role: <strong className="uppercase">{currentUser?.role}</strong></p>
          <p>Backend Mode: <strong>{isSupabaseLive ? 'Supabase Cloud' : 'Local Demo Mode'}</strong></p>
        </CardContent>
      </Card>

      {isOwner && !isSupabaseLive && (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader><CardTitle>Demo Data</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-slate-600">Reset local demo records back to fresh sample data for Krishna Traders &amp; Krishna Interior.</p>
            <Button variant="amber" onClick={resetDemoData}>
              <RotateCcw className="h-4 w-4" />
              {t('app.resetDemo')}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
