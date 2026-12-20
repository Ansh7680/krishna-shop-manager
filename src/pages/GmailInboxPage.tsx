import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mail, Search, ShieldCheck, Unplug } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY } from '@/lib/format';
import { Badge, Button, Card, CardContent, Input } from '@/components/ui';

export const GmailInboxPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner, setGmailConnected } = useAppStore();
  const [search, setSearch] = useState('');

  if (!isOwner) {
    return (
      <Card><CardContent className="p-8 text-center text-sm font-semibold text-red-700">Owner access only.</CardContent></Card>
    );
  }

  const emails = state.gmailEmails.filter(
    (e) =>
      !search.trim() ||
      e.subject.toLowerCase().includes(search.toLowerCase()) ||
      e.from.toLowerCase().includes(search.toLowerCase()) ||
      e.body_preview.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.gmail')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Owner only • Read-only OAuth scope (<code>gmail.readonly</code>), tokens encrypted server-side</p>
        </div>
        {state.gmailConnected && (
          <Button variant="outline" size="sm" onClick={() => setGmailConnected(false)}>
            <Unplug className="h-4 w-4" /> Disconnect Gmail
          </Button>
        )}
      </div>

      {!state.gmailConnected ? (
        <Card className="border-blue-200 bg-blue-50/40">
          <CardContent className="p-8 text-center max-w-lg mx-auto space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-900 text-white">
              <Mail className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900">Connect Owner Gmail (Read-Only)</h2>
            <p className="text-sm text-slate-600">
              View Krishna Traders invoices, bank alerts, and labour wage emails right inside the Shop Manager. Tokens never touch the browser.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setGmailConnected(true)}>
                <ShieldCheck className="h-4 w-4" />
                Connect Gmail (Demo Preview)
              </Button>
              <Button variant="outline" onClick={() => setGmailConnected(false)}>Not Now</Button>
            </div>
            <p className="text-[11px] text-slate-500">
              Filter keywords: {state.shopProfile.gmail_filter_keywords}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input className="pl-9" placeholder="Search subject, sender, or wage emails..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {emails.map((mail) => (
            <Card key={mail.id}>
              <CardContent className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{mail.subject}</span>
                    <Badge variant={mail.category === 'wages' ? 'warning' : 'default'}>{mail.category}</Badge>
                  </div>
                  <span className="text-xs text-slate-500">{formatDateDDMMYYYY(mail.date)}</span>
                </div>
                <p className="text-xs font-semibold text-blue-800">{mail.from}</p>
                <p className="text-xs text-slate-600">{mail.body_preview}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
