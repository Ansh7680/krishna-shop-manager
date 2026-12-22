import React, { useState } from 'react';
import { FolderKanban, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { ItemCategory } from '@/types';
import { formatINR } from '@/lib/format';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select } from '@/components/ui';

export const CategoriesPage: React.FC = () => {
  const { state, isOwner, addCategory, updateCategory, deleteCategory, updateItem } = useAppStore();
  const [selectedCatId, setSelectedCatId] = useState<string>(state.categories[0]?.id || '');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ItemCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const activeItems = state.items.filter((i) => !i.deleted_at);
  const selectedCat = state.categories.find((c) => c.id === selectedCatId) || state.categories[0];
  const catItems = selectedCat ? activeItems.filter((i) => i.category_id === selectedCat.id) : [];

  const openAdd = () => {
    setEditing(null); setCatName(''); setCatDesc(''); setModalOpen(true);
  };

  const openEdit = (cat: ItemCategory) => {
    setEditing(cat); setCatName(cat.name); setCatDesc(cat.description || ''); setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    if (editing) {
      updateCategory(editing.id, { name: catName.trim(), description: catDesc.trim() || undefined });
    } else {
      const created = addCategory(catName.trim(), catDesc.trim());
      setSelectedCatId(created.id);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Categories</h1>
          <p className="text-xs sm:text-sm text-slate-500">Create, edit &amp; manage categories — click any category to check which items belong inside</p>
        </div>
        <Button onClick={openAdd}><Plus className="h-4 w-4" /> Create Category</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Category List */}
        <Card className="lg:col-span-5">
          <CardHeader><CardTitle className="flex items-center gap-2"><FolderKanban className="h-5 w-5 text-blue-800" /> All Categories ({state.categories.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {state.categories.map((cat) => {
              const count = activeItems.filter((i) => i.category_id === cat.id).length;
              const isSelected = selectedCat?.id === cat.id;
              return (
                <div
                  key={cat.id}
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`cursor-pointer rounded-xl border p-3 flex items-center justify-between gap-2 transition-all ${
                    isSelected ? 'border-blue-900 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">{cat.name}</p>
                    {cat.description && <p className="text-xs text-slate-500 truncate">{cat.description}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge variant={count > 0 ? 'default' : 'neutral'}>{count} items</Badge>
                    <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); openEdit(cat); }}><Pencil className="h-3.5 w-3.5" /></Button>
                    {isOwner && (
                      <Button size="sm" variant="ghost" className="text-red-600" onClick={(e) => { e.stopPropagation(); deleteCategory(cat.id); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Items inside selected category */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-amber-600" />
              Items in &ldquo;{selectedCat?.name || 'Category'}&rdquo; ({catItems.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {catItems.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No items assigned to this category yet.</p>
            ) : (
              catItems.map((it) => {
                const totalStock = Object.values(it.stock_by_location).reduce((a, b) => a + b, 0);
                return (
                  <div key={it.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      {it.photos[0] ? (
                        <img src={it.photos[0]} alt={it.name} className="h-12 w-12 rounded-lg object-cover border border-slate-200 shrink-0" />
                      ) : (
                        <div className="h-12 w-12 rounded-lg bg-slate-200 flex items-center justify-center shrink-0"><Package className="h-5 w-5 text-slate-500" /></div>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">{it.name}</p>
                        <p className="text-xs text-slate-500">{formatINR(it.selling_price_paise)}/{it.unit} • Stock: {totalStock} {it.unit}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Select
                        className="min-h-[38px] text-xs w-44"
                        value={it.category_id}
                        onChange={(e) => updateItem(it.id, { category_id: e.target.value })}
                      >
                        {state.categories.map((c) => <option key={c.id} value={c.id}>Move → {c.name}</option>)}
                      </Select>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Category' : 'Create Category'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div><Label>Category Name *</Label><Input value={catName} onChange={(e) => setCatName(e.target.value)} required placeholder="e.g. Modular Kitchen Accessories" /></div>
          <div><Label>Description (optional)</Label><Input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Category</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
