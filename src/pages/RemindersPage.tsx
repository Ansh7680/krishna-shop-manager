import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Bell, CheckCheck, MessageCircle, ShieldCheck, UserCheck } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { LanguageCode } from '@/types';
import { formatDateDDMMYYYY, formatINR } from '@/lib/format';
import { openWhatsApp, renderTemplate } from '@/lib/whatsapp';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Switch, Textarea } from '@/components/ui';

export const RemindersPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { state, isOwner, markReminderRead, markAllRemindersRead, updateReminderTemplate, updateShopProfile, updateProfile, removeUser } = useAppStore();
  const [tplLang, setTplLang] = useState<LanguageCode>((i18n.language || 'en').slice(0, 2) as LanguageCode);
  const pendingRequests = isOwner ? state.profiles.filter((p) => p.pending_approval && !p.active) : [];

  const handleSendWhatsApp = (r: (typeof state.reminders)[number]) => {
    const tpl = state.reminderTemplates.find((x) => x.type === r.type)?.templates[tplLang] || r.message;
    const msg = renderTemplate(tpl, {
      party: r.party_name || '',
      shop: state.shopProfile.shop_name_primary,
      amount: r.amount_paise ? formatINR(r.amount_paise) : '',
      due_date: formatDateDDMMYYYY(r.due_date),
      link: ''
    });
    openWhatsApp(r.party_mobile, msg);
    markReminderRead(r.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.reminders')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Automated alerts for dues, deliveries, low stock &amp; salary day</p>
        </div>
        <Button size="sm" variant="outline" onClick={markAllRemindersRead}>
          <CheckCheck className="h-4 w-4" />
          Mark All Read
        </Button>
      </div>

      {/* Mode Banner */}
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-2.5 text-xs text-amber-950">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-bold">
              Delivery Mode: {state.shopProfile.reminder_mode === 'twilio' ? 'Mode 1 – Automatic (Twilio)' : 'Mode 2 – In-app + One-tap WhatsApp (Default)'}
            </p>
            <p className="mt-0.5">
              Twilio API keys are not set yet. Running safely in Mode 2 (no paid API required). Add `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` in Supabase secrets to enable automatic SMS/WhatsApp.
            </p>
          </div>
        </div>
        {isOwner && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => updateShopProfile({ reminder_mode: state.shopProfile.reminder_mode === 'manual' ? 'twilio' : 'manual' })}
          >
            Toggle Mode
          </Button>
        )}
      </div>

      {/* Owner-Only Pending Access Approval Notifications */}
      {isOwner && pendingRequests.length > 0 && (
        <Card className="border-2 border-amber-400 bg-amber-50/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-950">
              <UserCheck className="h-5 w-5 text-amber-600" />
              Access Approval Requests ({pendingRequests.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingRequests.map((req) => (
              <div key={req.id} className="rounded-xl border border-amber-200 bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{req.full_name} ({req.email})</p>
                  <p className="text-xs text-slate-500">One-time access request • Phone: {req.phone || '-'}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="emerald"
                    onClick={() => {
                      updateProfile(req.id, { active: true, pending_approval: false });
                      state.reminders.filter((r) => r.reference_id === req.id && !r.read).forEach((r) => markReminderRead(r.id));
                    }}
                  >
                    <ShieldCheck className="h-4 w-4" /> Approve Once
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      removeUser(req.id);
                      state.reminders.filter((r) => r.reference_id === req.id && !r.read).forEach((r) => markReminderRead(r.id));
                    }}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Today's Reminders */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Bell className="h-5 w-5 text-blue-800" /> {t('dashboard.todayReminders')}</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {state.reminders.filter((r) => !r.deleted_at).map((r) => (
            <div key={r.id} className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${r.read ? 'bg-slate-50 border-slate-200' : 'bg-blue-50/50 border-blue-200'}`}>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{r.title}</span>
                  <Badge variant={r.read ? 'neutral' : 'warning'}>{r.type.replace('_', ' ')}</Badge>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{r.message} • Due {formatDateDDMMYYYY(r.due_date)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="emerald" onClick={() => handleSendWhatsApp(r)}>
                  <MessageCircle className="h-4 w-4" />
                  {t('app.shareWhatsapp')}
                </Button>
                {!r.read && (
                  <Button size="sm" variant="ghost" onClick={() => markReminderRead(r.id)}>Read</Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Editable Per-Language Templates (Owner Only) */}
      {isOwner && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Message Templates (per language)</CardTitle>
            <div className="flex gap-1">
              {(['en', 'hi', 'gu'] as LanguageCode[]).map((l) => (
                <Button key={l} size="sm" variant={tplLang === l ? 'default' : 'outline'} onClick={() => setTplLang(l)}>
                  {l.toUpperCase()}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-slate-500">Available variables: <code>{'{party}'}</code>, <code>{'{amount}'}</code>, <code>{'{due_date}'}</code>, <code>{'{shop}'}</code>, <code>{'{link}'}</code></p>
            {state.reminderTemplates.map((rt) => (
              <div key={rt.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold uppercase text-slate-900">{rt.type.replace('_', ' ')}</span>
                  <Switch checked={rt.enabled} onCheckedChange={(v) => updateReminderTemplate(rt.id, { enabled: v })} />
                </div>
                <Textarea
                  value={rt.templates[tplLang]}
                  onChange={(e) =>
                    updateReminderTemplate(rt.id, { templates: { ...rt.templates, [tplLang]: e.target.value } })
                  }
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
