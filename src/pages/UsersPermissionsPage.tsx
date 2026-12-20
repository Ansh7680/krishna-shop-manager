import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Shield, Trash2 } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { ALL_MODULES, ModuleKey, PermissionAction, Profile, UserRole } from '@/types';
import { buildPermissions } from '@/store/seedData';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select, Switch } from '@/components/ui';

const ACTIONS: PermissionAction[] = ['none', 'view', 'add', 'edit', 'delete'];

export const UsersPermissionsPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner, updateProfile, createUser, removeUser } = useAppStore();
  const [selectedId, setSelectedId] = useState(state.profiles.find((p) => p.role !== 'owner')?.id || state.profiles[0]?.id || '');
  const [addOpen, setAddOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('staff');

  if (!isOwner) {
    return <Card><CardContent className="p-8 text-center text-sm font-semibold text-red-700">Owner access only.</CardContent></Card>;
  }

  const selected: Profile | undefined = state.profiles.find((p) => p.id === selectedId);
  const items = state.items.filter((i) => !i.deleted_at);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createUser({
      full_name: newName,
      email: newEmail,
      phone: newPhone,
      role: newRole,
      language: 'en',
      active: true,
      can_view_owner_contact: false,
      permissions: buildPermissions(newRole === 'owner' ? 'owner' : newRole),
      allowed_item_ids: newRole === 'staff' ? [] : null,
      allowed_category_ids: null,
      session_timeout_minutes: 30
    });
    setNewName(''); setNewEmail(''); setNewPhone(''); setAddOpen(false);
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
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('nav.users')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Per-user permission matrix &amp; item-level access (enforced by Postgres RLS)</p>
        </div>
        <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add User</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-4">
          <CardHeader><CardTitle>Team Members</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {state.profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`w-full rounded-xl border p-3 text-left transition-all ${
                  selectedId === p.id ? 'border-blue-900 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900 truncate">{p.full_name}</span>
                  <Badge variant={p.role === 'owner' ? 'default' : p.active ? 'success' : 'danger'}>
                    {p.active ? p.role : 'inactive'}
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
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-blue-800" /> {selected.full_name} ({selected.role.toUpperCase()})</CardTitle>
                  <p className="text-xs text-slate-500">{selected.email}</p>
                </div>
                {selected.role !== 'owner' && (
                  <Button size="sm" variant="destructive" onClick={() => removeUser(selected.id)}>
                    <Trash2 className="h-4 w-4" /> Deactivate
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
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

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Team User">
        <form onSubmit={handleCreate} className="space-y-3">
          <div><Label>Full Name *</Label><Input value={newName} onChange={(e) => setNewName(e.target.value)} required /></div>
          <div><Label>Email *</Label><Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required /></div>
          <div><Label>Phone</Label><Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} /></div>
          <div>
            <Label>Role</Label>
            <Select value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)}>
              <option value="staff">Staff (Inventory add-stock only)</option>
              <option value="manager">Manager</option>
              <option value="accountant">Accountant</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setAddOpen(false)}>{t('app.cancel')}</Button><Button type="submit">{t('app.save')}</Button></div>
        </form>
      </Modal>
    </div>
  );
};
