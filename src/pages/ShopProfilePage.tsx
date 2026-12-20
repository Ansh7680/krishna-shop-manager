import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Save, Upload } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { compressImageFile } from '@/lib/image';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select, Textarea } from '@/components/ui';

export const ShopProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner, updateShopProfile, notify } = useAppStore();
  const [form, setForm] = useState(state.shopProfile);

  if (!isOwner) {
    return <Card><CardContent className="p-8 text-center text-sm font-semibold text-red-700">Owner access only.</CardContent></Card>;
  }

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 400, 0.85);
      setForm((prev) => ({ ...prev, logo_url: dataUrl }));
    } catch {
      notify('Invalid logo image', 'error');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateShopProfile(form);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.shop_profile')}</h1>
        <p className="text-xs sm:text-sm text-slate-500">Used on Dashboard branding, every A4 / 80mm thermal bill PDF, UPI QR &amp; footer</p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <Card>
          <CardHeader><CardTitle>Branding &amp; Contact</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div><Label>Primary Shop Name *</Label><Input value={form.shop_name_primary} onChange={(e) => setForm({ ...form, shop_name_primary: e.target.value })} required /></div>
            <div><Label>Secondary Shop Name *</Label><Input value={form.shop_name_secondary} onChange={(e) => setForm({ ...form, shop_name_secondary: e.target.value })} required /></div>
            <div><Label>GST Number</Label><Input value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} /></div>
            <div><Label>Shop Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><Label>Shop Email ID (shown in footer)</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
            <div><Label>UPI ID (QR printed only if set)</Label><Input value={form.upi_id} onChange={(e) => setForm({ ...form, upi_id: e.target.value })} placeholder="yourshop@okicici" /></div>
            <div><Label>Owner Name (Owner-only by default)</Label><Input value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} required /></div>
            <div><Label>Owner Mobile Number</Label><Input value={form.owner_mobile} onChange={(e) => setForm({ ...form, owner_mobile: e.target.value })} required /></div>
            <div className="sm:col-span-2"><Label>Shop Address</Label><Textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            <div className="sm:col-span-2">
              <Label>Shop Logo</Label>
              <div className="flex items-center gap-4">
                {form.logo_url && <img src={form.logo_url} alt="logo" className="h-16 w-16 rounded-xl object-cover border border-slate-200" />}
                <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">
                  <Upload className="h-4 w-4" /> Upload Logo
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogo} />
                </label>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Bill Terms, Payment &amp; Automation</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2"><Label>Bill Terms &amp; Conditions</Label><Textarea value={form.bill_terms} onChange={(e) => setForm({ ...form, bill_terms: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Extra Bill Instructions</Label><Input value={form.extra_instructions} onChange={(e) => setForm({ ...form, extra_instructions: e.target.value })} /></div>
            <div><Label>Bill Number Prefix</Label><Input value={form.bill_prefix} onChange={(e) => setForm({ ...form, bill_prefix: e.target.value.toUpperCase() })} /></div>
            <div>
              <Label>Online Payment Provider</Label>
              <Select value={form.payment_provider} onChange={(e) => setForm({ ...form, payment_provider: e.target.value as any })}>
                <option value="razorpay">Razorpay (Primary)</option>
                <option value="cashfree">Cashfree (Adapter)</option>
              </Select>
            </div>
            <div><Label>Daily Report Time (IST)</Label><Input type="time" value={form.daily_report_time} onChange={(e) => setForm({ ...form, daily_report_time: e.target.value })} /></div>
            <div><Label>Daily Report WhatsApp Number</Label><Input value={form.daily_report_whatsapp} onChange={(e) => setForm({ ...form, daily_report_whatsapp: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Gmail Filter Keywords</Label><Input value={form.gmail_filter_keywords} onChange={(e) => setForm({ ...form, gmail_filter_keywords: e.target.value })} /></div>
            <div><Label>Idle Session Timeout (minutes)</Label><Input type="number" min="5" max="240" value={form.session_timeout_minutes} onChange={(e) => setForm({ ...form, session_timeout_minutes: Number(e.target.value) || 30 })} /></div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg"><Save className="h-4 w-4" /> Save Shop Profile</Button>
        </div>
      </form>
    </div>
  );
};
