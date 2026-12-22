import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, KeyRound, Lock, LogIn, ShieldCheck, UserCheck, UserPlus } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { Badge, Button, Card, CardContent, Input, Label } from '@/components/ui';

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    state,
    currentUser,
    loginWithCredentials,
    registerUserRequest,
    loginWithGoogle,
    bootstrapOwnerPassword,
    loginAsUser,
    isSupabaseLive
  } = useAppStore();

  const [mode, setMode] = useState<'login' | 'signup' | 'bootstrap'>('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('anshmistry10608@gmail.com');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  // Owner-only gate for Quick Demo Login (Switch Roles)
  const [ownerSwitchUnlocked, setOwnerSwitchUnlocked] = useState(
    () => currentUser?.role === 'owner'
  );
  const [showUnlockPrompt, setShowUnlockPrompt] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');

  const phoneOtpEnabled = import.meta.env.VITE_ENABLE_PHONE_OTP === 'true';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const res = registerUserRequest({ full_name: fullName, email, phone, password });
        if (!res.ok) {
          setError(res.error || 'Could not submit request');
          return;
        }
        setInfo('One-time access request sent! The Owner has received an approval notification. Once approved once, you can always log in directly.');
        setFullName(''); setPhone(''); setPassword('');
        setMode('login');
        return;
      }
      const res =
        mode === 'login'
          ? await loginWithCredentials(email, password)
          : await bootstrapOwnerPassword(email, password);
      if (!res.ok) {
        setError(res.error || 'Login failed');
        return;
      }
      navigate('/');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockOwnerSwitch = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const owners = state.profiles.filter((p) => p.role === 'owner' && p.active);
    const valid =
      unlockPassword === state.ownerPasswordHash ||
      owners.some((o) => o.password && o.password === unlockPassword);
    if (!valid) {
      setError('Only Owner password can unlock Quick Demo Role Switcher.');
      return;
    }
    setOwnerSwitchUnlocked(true);
    setShowUnlockPrompt(false);
    setUnlockPassword('');
  };

  return (
    <div className="min-h-dvh bg-gradient-to-br from-blue-950 via-blue-900 to-slate-900 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        {/* Language selector */}
        <div className="flex justify-center">
          <div className="rounded-xl bg-white/95 p-1 shadow">
            <LanguageSwitcher compact />
          </div>
        </div>

        {/* Brand Card */}
        <div className="text-center text-white space-y-1">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-amber-400 bg-white/10 text-amber-300 shadow-lg">
            <Building2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{state.shopProfile.shop_name_primary}</h1>
          <h2 className="text-lg sm:text-xl font-extrabold text-amber-300">{state.shopProfile.shop_name_secondary}</h2>
          <p className="text-xs text-blue-200 font-medium">{t('auth.signInSubtitle')}</p>
        </div>

        <Card className="shadow-2xl border-0">
          <CardContent className="p-5 sm:p-6 space-y-4">
            {/* Two primary options: Login & Sign In (Sign Up / Request Access) */}
            <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 gap-1">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setInfo(''); }}
                className={`rounded-md py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 ${
                  mode === 'login' ? 'bg-blue-900 text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                Login
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setEmail(''); setPassword(''); setError(''); setInfo(''); }}
                className={`rounded-md py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 ${
                  mode === 'signup' ? 'bg-blue-900 text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Sign In / Request
              </button>
            </div>

            {mode === 'signup' && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950 flex gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-blue-800" />
                <span>Create your login request here. The <strong>Owner</strong> will approve access and set/confirm your password in Users &amp; Access.</span>
              </div>
            )}

            {mode === 'bootstrap' && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                <span>{t('auth.ownerBootstrapDesc')}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'signup' && (
                <>
                  <div>
                    <Label>Full Name *</Label>
                    <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" required />
                  </div>
                  <div>
                    <Label>Mobile Number</Label>
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" />
                  </div>
                </>
              )}

              <div>
                <Label>{t('auth.email')} *</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
              <div>
                <Label>{t('auth.password')} *</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Choose a password (Owner can edit later)' : mode === 'bootstrap' ? 'Set new strong password (min 6 chars)' : 'Enter your password'}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
              </div>

              {info && <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">{info}</p>}
              {error && <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">{error}</p>}

              <Button type="submit" className="w-full" size="lg" disabled={busy}>
                {mode === 'login' ? <LogIn className="h-4 w-4" /> : mode === 'signup' ? <UserPlus className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
                {mode === 'login' ? 'Login' : mode === 'signup' ? 'Submit Sign In Request' : 'Set Owner Password & Enter'}
              </Button>
            </form>

            <div className="text-center">
              <button
                type="button"
                onClick={() => { setMode(mode === 'bootstrap' ? 'login' : 'bootstrap'); setEmail('anshmistry10608@gmail.com'); setError(''); }}
                className="text-[11px] font-semibold text-blue-800 hover:underline"
              >
                {mode === 'bootstrap' ? 'Back to Login' : 'First-time Owner Password Setup'}
              </button>
            </div>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200" /></div>
              <div className="relative flex justify-center text-[11px] uppercase font-semibold text-slate-400">
                <span className="bg-white px-2">OR</span>
              </div>
            </div>

            <Button variant="outline" className="w-full" onClick={() => loginWithGoogle().then(() => navigate('/'))}>
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.74 12.27c0-.85-.07-1.68-.22-2.48H12v4.69h6.58a5.63 5.63 0 0 1-2.44 3.69v3.06h3.95c2.31-2.13 3.65-5.26 3.65-8.96Z" />
                <path fill="#34A853" d="M12 24c3.3 0 6.07-1.09 8.09-2.96l-3.95-3.06c-1.1.73-2.5 1.17-4.14 1.17-3.18 0-5.88-2.15-6.84-5.04H1.07v3.16A12 12 0 0 0 12 24Z" />
                <path fill="#FBBC05" d="M5.16 14.11a7.2 7.2 0 0 1 0-4.22V6.73H1.07a12 12 0 0 0 0 10.54l4.09-3.16Z" />
                <path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.06 1.19 15.3 0 12 0A12 12 0 0 0 1.07 6.73l4.09 3.16c.96-2.89 3.66-5.14 6.84-5.14Z" />
              </svg>
              {t('auth.googleSignIn')}
            </Button>

            {phoneOtpEnabled && (
              <p className="text-[11px] text-center text-slate-500">Phone OTP enabled (requires Supabase SMS provider).</p>
            )}

            {/* Quick Demo Login (Switch Roles) – VISIBLE TO OWNER ONLY */}
            {!isSupabaseLive && (
              <div className="border-t border-slate-200 pt-3 space-y-2">
                {ownerSwitchUnlocked ? (
                  <>
                    <p className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 text-blue-800" />
                      {t('auth.quickDemoAccounts')} (Owner Only)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {state.profiles.filter((p) => p.active).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => { loginAsUser(p.id); navigate(p.role === 'staff' ? '/inventory' : '/'); }}
                          className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 p-2 text-left transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-900 truncate">{p.full_name}</span>
                            <Badge variant={p.role === 'owner' ? 'default' : p.role === 'staff' ? 'warning' : 'neutral'}>
                              {p.role}
                            </Badge>
                          </div>
                          <p className="text-[10px] text-slate-500 truncate mt-0.5">{p.email}</p>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    {!showUnlockPrompt ? (
                      <button
                        type="button"
                        onClick={() => setShowUnlockPrompt(true)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:border-slate-400"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Owner Only: Quick Switch Roles
                      </button>
                    ) : (
                      <form onSubmit={handleUnlockOwnerSwitch} className="flex gap-2">
                        <Input
                          type="password"
                          className="min-h-[38px] text-xs"
                          placeholder="Enter Owner password to view roles"
                          value={unlockPassword}
                          onChange={(e) => setUnlockPassword(e.target.value)}
                          required
                        />
                        <Button type="submit" size="sm">Unlock</Button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
