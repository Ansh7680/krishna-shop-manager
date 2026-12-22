import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Crown, Eye, EyeOff, KeyRound, Plus, Shield, Trash2, UserCheck } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { ALL_MODULES, ModuleKey, PermissionAction, Profile, UserRole } from '@/types';
import { buildPermissions } from '@/store/seedData';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select, Switch } from '@/components/ui';

const ACTIONS: PermissionAction[] = ['none', 'view', 'add', 'edit', 'delete'];

export const UsersPermissionsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state, isOwner, updateProfile, createUser, removeUser, loginAsUser, notify } = useAppStore();
  const [selectedId, setSelectedId] = useState(state.profiles.find((p) => p.role !== 'owner')?.id || state.profiles[0]?.id || '');
  const [addOpen, setAddOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('staff');

  const [editPassword, setEditPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  if (!isOwner) {
    return <Card><CardContent className="p-8 text-center text-sm font-semibold text-red-700">Owner access only.</CardContent></Card>;
  }

  const ownersCount = state.profiles.filter((p) => p.role === 'owner' && p.active).length;
  const maxOwners = 3; // Primary owner + 2 additional owners
  const pendingUsers = state.profiles.filter((p) => p.pending_approval && !p.active);
  const selected: Profile | undefined = state.profiles.find((p) => p.id === selectedId);
  const items = state.items.filter((i) => !i.deleted_at);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (newRole === 'owner' && ownersCount >= maxOwners) {
      notify('Maximum 3 Owners allowed (1 primary + 2 additional Owners).', 'error');
      return;
    }
    if (newPassword.length < 4) {
      notify('Password must be at least 4 characters.', 'error');
      return;
    }
    createUser({
      full_name: newName.trim(),
      email: newEmail.trim().toLowerCase(),
      phone: newPhone.trim(),
      password: newPassword,
      role: newRole,
      language: 'en',
      active: true,
      can_view_owner_contact: newRole === 'owner',
      permissions: buildPermissions(newRole),
      allowed_item_ids: newRole === 'staff' ? [] : null,
      allowed_category_ids: null,
      session_timeout_minutes: 30
    });
    setNewName(''); setNewEmail(''); setNewPhone(''); setNewPassword(''); setNewRole('staff');
    setAddOpen(false);
  };

  const handleSavePassword = () => {
    if (!selected || editPassword.length < 4) {
      notify('Enter a password with at least 4 characters.', 'error');
      return;
    }
    updateProfile(selected.id, { password: editPassword });
    setEditPassword('');
  };

  const handlePromoteToOwner = (user: Profile) => {
    if (user.role === 'owner') return;
    if (ownersCount >= maxOwners) {
      notify('Maximum 3 Owners allowed (1 primary + 2 additional Owners).', 'error');
      return;
    }
    updateProfile(user.id, {
      role: 'owner',
      active: true,
      pending_approval: false,
      can_view_owner_contact: true,
      permissions: buildPermissions('owner'),
      allowed_item_ids: null
    });
    notify(`${user.full_name} is now an Owner!`);
  };

  const setModulePerm = (mod: ModuleKey, action: PermissionAction) => {
    if (!selected || selected.role === 'owner') return;
    updateProfile(selected.id, { permissions: { ...selected.permissions, [mod]: action } });
  };

  const toggleItemAccess = (itemId: string) => {
    if (!selected || selected.role === 'owner') return;
    const current = selected.allowed_item_ids ?? items.map((i) => i.id);
    const next = current.includes(itemId) ? current.filter((x) => x !== itemId) : [...current, itemId];
    updateProfile(selected.id, { allowed_item_ids: next });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.users')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Create passwords, approve sign-ins &amp; assign up to <strong>3 Owners</strong> (currently {ownersCount}/{maxOwners})
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add User / Owner</Button>
      </div>

      {/* Pending Sign-Up / Access Requests */}
      {pendingUsers.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/70">
          <CardHeader><CardTitle className="text-amber-950">Pending Sign-In Requests ({pendingUsers.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {pendingUsers.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white p-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{p.full_name} ({p.email})</p>
                  <p className="text-xs text-slate-500">Phone: {p.phone || '-'} • Password set: <code>{p.password || '(none)'}</code></p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="emerald"
                    onClick={() => { updateProfile(p.id, { active: true, pending_approval: false }); setSelectedId(p.id); }}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve Access
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => removeUser(p.id)}>Reject</Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Owner-only Quick Role Switcher */}
      <Card className="border-blue-200 bg-blue-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2 text-blue-950">
            <UserCheck className="h-4 w-4" />
            QUICK DEMO LOGIN (SWITCH ROLES) – Owner Only View
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {state.profiles.filter((p) => p.active).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => { loginAsUser(p.id); navigate(p.role === 'staff' ? '/inventory' : '/'); }}
              className="rounded-lg border border-blue-200 bg-white hover:bg-blue-100 p-2.5 text-left transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-900 truncate">{p.full_name}</span>
                <Badge variant={p.role === 'owner' ? 'default' : p.role === 'staff' ? 'warning' : 'neutral'}>{p.role}</Badge>
              </div>
              <p className="text-[10px] text-slate-500 truncate mt-0.5">{p.email}</p>
            </button>
          ))}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-4">
          <CardHeader><CardTitle>Team Members ({state.profiles.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {state.profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setSelectedId(p.id); setEditPassword(''); setShowPwd(false); }}
                className={`w-full rounded-xl border p-3 text-left transition-all ${
                  selectedId === p.id ? 'border-blue-900 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900 truncate flex items-center gap-1">
                    {p.role === 'owner' && <Crown className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                    {p.full_name}
                  </span>
                  <Badge variant={p.pending_approval ? 'warning' : p.role === 'owner' ? 'default' : p.active ? 'success' : 'danger'}>
                    {p.pending_approval ? 'pending' : p.active ? p.role : 'inactive'}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 truncate">{p.email}</p>
              </button>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          {selected ? (
            <>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-blue-800" /> {selected.full_name} ({selected.role.toUpperCase()})</CardTitle>
                  <p className="text-xs text-slate-500">{selected.email}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selected.role !== 'owner' && ownersCount < maxOwners && (
                    <Button size="sm" variant="amber" onClick={() => handlePromoteToOwner(selected)}>
                      <Crown className="h-4 w-4" /> Make Owner ({ownersCount}/{maxOwners})
                    </Button>
                  )}
                  {selected.role !== 'owner' && (
                    <Button size="sm" variant="destructive" onClick={() => removeUser(selected.id)}>
                      <Trash2 className="h-4 w-4" /> Deactivate
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Owner Password Manager */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <KeyRound className="h-4 w-4 text-blue-800" />
                    Login Password Management (Owner Only)
                  </p>
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <span>Current Password:</span>
                    <code className="rounded bg-white border border-slate-200 px-2 py-0.5 font-mono">
                      {showPwd ? (selected.password || '(not set)') : '••••••••'}
                    </code>
                    <button type="button" onClick={() => setShowPwd(!showPwd)} className="text-blue-800 hover:underline inline-flex items-center gap-1">
                      {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {showPwd ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      type="text"
                      className="min-h-[40px]"
                      placeholder="Set / change password for this user"
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                    />
                    <Button size="sm" onClick={handleSavePassword}>Save Password</Button>
                  </div>
                </div>

                {selected.role === 'owner' ? (
                  <p className="text-sm text-slate-600 bg-blue-50 border border-blue-200 rounded-lg p-3">
                    Owner has full access to every module, record, financial report, Gmail, backup and deletion.
                  </p>
                ) : (
                  <>
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">Allow seeing Owner Name &amp; Mobile in footer</p>
                        <p className="text-xs text-slate-500">Hidden from non-owners by default</p>
                      </div>
                      <Switch
                        checked={selected.can_view_owner_contact}
                        onCheckedChange={(v) => updateProfile(selected.id, { can_view_owner_contact: v })}
                      />
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-left">
                            <th className="p-2">Module</th>
                            <th className="p-2 text-right">Access Level</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {ALL_MODULES.map((mod) => (
                            <tr key={mod}>
                              <td className="p-2 font-semibold capitalize">{mod.replace(/_/g, ' ')}</td>
                              <td className="p-2 text-right">
                                <div className="inline-flex rounded-md border border-slate-200 overflow-hidden">
                                  {ACTIONS.map((act) => (
                                    <button
                                      key={act}
                                      type="button"
                                      onClick={() => setModulePerm(mod, act)}
                                      className={`px-2 py-1 text-[10px] font-bold uppercase ${
                                        selected.permissions[mod] === act
                                          ? 'bg-blue-900 text-white'
                                          : 'bg-white text-slate-600 hover:bg-slate-100'
                                      }`}
                                    >
                                      {act}
                                    </button>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Item-level access control */}
                    <div className="border-t border-slate-200 pt-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-slate-900">Item-Level Stock Access (<code>user_item_access</code>)</h4>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateProfile(selected.id, { allowed_item_ids: selected.allowed_item_ids === null ? [] : null })}
                        >
                          {selected.allowed_item_ids === null ? 'Restrict Items' : 'Allow All Items'}
                        </Button>
                      </div>
                      {selected.allowed_item_ids !== null ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {items.map((it) => {
                            const checked = selected.allowed_item_ids?.includes(it.id) || false;
                            return (
                              <label key={it.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-xs font-semibold cursor-pointer hover:bg-slate-50">
                                <input type="checkbox" checked={checked} onChange={() => toggleItemAccess(it.id)} className="h-4 w-4 accent-blue-900" />
                                <span className="truncate">{it.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">Currently allowed to view all stock items.</p>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </>
          ) : null}
        </Card>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Team User or Owner">
        <form onSubmit={handleCreate} className="space-y-3">
          <div><Label>Full Name *</Label><Input value={newName} onChange={(e) => setNewName(e.target.value)} required /></div>
          <div><Label>Email *</Label><Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required /></div>
          <div><Label>Phone</Label><Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} /></div>
          <div><Label>Create Login Password *</Label><Input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Min 4 characters" required /></div>
          <div>
            <Label>Role</Label>
            <Select value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)}>
              <option value="staff">Staff (Inventory add-stock only)</option>
              <option value="manager">Manager</option>
              <option value="accountant">Accountant</option>
              <option value="owner" disabled={ownersCount >= maxOwners}>
                Owner (Full Access – {ownersCount}/{maxOwners} used)
              </option>
            </Select>
          </div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setAddOpen(false)}>{t('app.cancel')}</Button><Button type="submit">{t('app.save')}</Button></div>
        </form>
      </Modal>
    </div>
  );
};
