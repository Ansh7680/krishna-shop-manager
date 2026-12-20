import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ClipboardList, MessageCircle, Sparkles } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY, formatINR, todayIST } from '@/lib/format';
import { openWhatsApp } from '@/lib/whatsapp';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@/components/ui';

export const DailyReportsPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, generateDailyReport } = useAppStore();
  const [date, setDate] = useState(todayIST());

  const handleGenerate = () => {
    generateDailyReport(date);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.daily_reports')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Scheduled daily at {state.shopProfile.daily_report_time} IST • Note: Official WhatsApp API sends to individual numbers; use one-tap button for groups.</p>
        </div>
        <div className="flex items-center gap-2">
          <Input type="date" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} />
          <Button onClick={handleGenerate}>
            <Sparkles className="h-4 w-4" />
            Generate Report
          </Button>
        </div>
      </div>

      {state.dailyReports.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <ClipboardList className="h-10 w-10 text-blue-800 mx-auto" />
            <p className="text-sm text-slate-600">No daily reports generated yet. Click &quot;Generate Report&quot; to create today&apos;s summary.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {state.dailyReports.map((r) => (
            <Card key={r.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Daily Report – {formatDateDDMMYYYY(r.report_date)}</CardTitle>
                  <Badge variant="default" className="mt-1">{r.sent_mode === 'twilio' ? 'Auto Twilio' : 'One-Tap WhatsApp'}</Badge>
                </div>
                <Button
                  size="sm"
                  variant="emerald"
                  onClick={() => openWhatsApp(state.shopProfile.daily_report_whatsapp, r.summary_text)}
                >
                  <MessageCircle className="h-4 w-4" />
                  Send on WhatsApp
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5"><span className="text-slate-500">Sales</span><p className="text-sm font-extrabold">{formatINR(r.sales_paise)}</p></div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5"><span className="text-slate-500">Purchases</span><p className="text-sm font-extrabold">{formatINR(r.purchases_paise)}</p></div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5"><span className="text-slate-500">Cash Balance</span><p className="text-sm font-extrabold text-emerald-700">{formatINR(r.cash_balance_paise)}</p></div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5"><span className="text-slate-500">Receivable</span><p className="text-sm font-extrabold text-blue-900">{formatINR(r.receivable_paise)}</p></div>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg bg-slate-900 text-slate-100 p-3 text-xs font-mono">{r.summary_text}</pre>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
