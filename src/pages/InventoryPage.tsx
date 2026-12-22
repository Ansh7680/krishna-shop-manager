import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Package, Pencil, Plus, Search, Trash2, Upload, Warehouse, History, AlertTriangle, X } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateTimeIST, formatINR, rupeesToPaise } from '@/lib/format';
import { compressImageFile } from '@/lib/image';
import { Badge, Button, Card, CardContent, EmptyState, Input, Label, Modal, Select, Switch, Textarea } from '@/components/ui';
import { DeleteConfirmModal } from '@/components/billing/DeleteConfirmModal';

const UNITS = ['piece', 'sheet', 'bag', 'box', 'kg', 'litre', 'metre', 'bucket', 'set', 'sqft'];

export const InventoryPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, isOwner, hasPermission, canViewItem, addItem, updateItem, addStockMovement, addLocation, softDelete, notify } = useAppStore();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [lowOnly, setLowOnly] = useState(false);

  const [addItemOpen, setAddItemOpen] = useState(false);
  const [editItemId, setEditItemId] = useState<string | null>(null);
  const [addLocOpen, setAddLocOpen] = useState(false);
  const [stockModalItem, setStockModalItem] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);

  // Add Item Form
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState(state.categories[0]?.id || '');
  const [unit, setUnit] = useState('piece');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [openingStock, setOpeningStock] = useState('0');
  const [locStocks, setLocStocks] = useState<Record<string, string>>({});
  const [minStock, setMinStock] = useState('5');
  const [hsnCode, setHsnCode] = useState('');
  const [gstPercent, setGstPercent] = useState('18');
  const [initialLoc, setInitialLoc] = useState(state.locations[0]?.id || '');
  const [showInCat, setShowInCat] = useState(true);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  // Stock-in / Adjustment Form
  const [mvLocation, setMvLocation] = useState(state.locations[0]?.id || '');
  const [mvType, setMvType] = useState<'purchase' | 'adjustment'>('purchase');
  const [mvQty, setMvQty] = useState('');
  const [mvNote, setMvNote] = useState('');

  // Add Location Form
  const [locName, setLocName] = useState('');
  const [locCode, setLocCode] = useState('');
  const [locAddr, setLocAddr] = useState('');

  const activeLocations = state.locations.filter((l) => !l.deleted_at);
  const visibleItems = useMemo(() => {
    return state.items
      .filter((it) => !it.deleted_at && canViewItem(it))
      .filter((it) => (catFilter === 'all' ? true : it.category_id === catFilter))
      .filter((it) =>
        !search.trim()
          ? true
          : it.name.toLowerCase().includes(search.toLowerCase()) ||
            it.sku.toLowerCase().includes(search.toLowerCase()) ||
            it.hsn_code.toLowerCase().includes(search.toLowerCase())
      )
      .filter((it) => {
        if (!lowOnly) return true;
        const tot = Object.values(it.stock_by_location).reduce((a, b) => a + b, 0);
        return tot <= it.min_stock_alert;
      });
  }, [state.items, canViewItem, catFilter, search, lowOnly]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const compressed = await Promise.all(files.slice(0, 4).map((f) => compressImageFile(f)));
      setPhotos((prev) => [...prev, ...compressed].slice(0, 6));
    } catch {
      notify('Could not process image file', 'error');
    }
  };

  const openEditItem = (item: (typeof state.items)[number]) => {
    setEditItemId(item.id);
    setName(item.name);
    setSku(item.sku);
    setCategoryId(item.category_id);
    setUnit(item.unit);
    setPurchasePrice(String(item.purchase_price_paise / 100));
    setSellingPrice(String(item.selling_price_paise / 100));
    setOpeningStock(String(item.opening_stock));
    const map: Record<string, string> = {};
    activeLocations.forEach((l) => {
      map[l.id] = String(item.stock_by_location[l.id] || 0);
    });
    setLocStocks(map);
    setMinStock(String(item.min_stock_alert));
    setHsnCode(item.hsn_code);
    setGstPercent(String(item.gst_percent));
    setShowInCat(item.show_in_catalogue);
    setDescription(item.description || '');
    setPhotos(item.photos || []);
    setAddItemOpen(true);
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedLocMap: Record<string, number> = {};
    activeLocations.forEach((l) => {
      parsedLocMap[l.id] = Math.max(0, Number(locStocks[l.id] || 0) || 0);
    });
    const totalFromLocs = Object.values(parsedLocMap).reduce((s, v) => s + v, 0);

    if (editItemId) {
      updateItem(editItemId, {
        name: name.trim(),
        sku: sku.trim(),
        category_id: categoryId || state.categories[0]?.id || '',
        unit,
        purchase_price_paise: rupeesToPaise(purchasePrice),
        selling_price_paise: rupeesToPaise(sellingPrice),
        min_stock_alert: Number(minStock) || 0,
        hsn_code: hsnCode.trim(),
        gst_percent: Number(gstPercent) || 0,
        photos,
        show_in_catalogue: showInCat,
        description,
        stock_by_location: parsedLocMap
      });
    } else {
      addItem({
        name: name.trim(),
        sku: sku.trim() || `KT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        category_id: categoryId || state.categories[0]?.id || '',
        unit,
        purchase_price_paise: rupeesToPaise(purchasePrice),
        selling_price_paise: rupeesToPaise(sellingPrice),
        opening_stock: totalFromLocs || Number(openingStock) || 0,
        min_stock_alert: Number(minStock) || 0,
        hsn_code: hsnCode.trim(),
        gst_percent: Number(gstPercent) || 0,
        photos,
        show_in_catalogue: showInCat,
        description,
        initial_location_id: initialLoc || activeLocations[0]?.id,
        stock_by_location: parsedLocMap
      });
    }
    setEditItemId(null);
    setName(''); setSku(''); setPurchasePrice(''); setSellingPrice(''); setOpeningStock('0'); setLocStocks({}); setPhotos([]); setDescription('');
    setAddItemOpen(false);
  };

  const handleStockAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalItem) return;
    const qty = Number(mvQty);
    if (!qty || Number.isNaN(qty)) return;
    addStockMovement({
      item_id: stockModalItem,
      location_id: mvLocation || activeLocations[0]?.id,
      movement_type: mvType,
      quantity: qty,
      reference_no: mvType === 'purchase' ? 'STOCK-IN' : 'ADJ',
      note: mvNote || (mvType === 'purchase' ? 'Manual stock-in' : 'Stock adjustment')
    });
    setStockModalItem(null); setMvQty(''); setMvNote('');
  };

  const handleAddLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!locName.trim()) return;
    addLocation({ name: locName.trim(), code: locCode.trim() || locName.slice(0, 4), address: locAddr.trim() });
    setLocName(''); setLocCode(''); setLocAddr('');
    setAddLocOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('inventory.title')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {visibleItems.length} items • {activeLocations.map((l) => l.name).join(' / ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission('inventory', 'edit') && (
            <Button variant="outline" size="sm" onClick={() => setAddLocOpen(true)}>
              <Warehouse className="h-4 w-4" />
              {t('inventory.addLocation')}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
            <History className="h-4 w-4" />
            {t('inventory.movements')}
          </Button>
          {hasPermission('inventory', 'add') && (
            <Button size="sm" onClick={() => { setEditItemId(null); setName(''); setSku(''); setPurchasePrice(''); setSellingPrice(''); setOpeningStock('0'); setPhotos([]); setDescription(''); setAddItemOpen(true); }}>
              <Plus className="h-4 w-4" />
              {t('inventory.addItem')}
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input className="pl-9" placeholder={t('app.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select className="sm:w-52" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="all">{t('app.all')} Categories</option>
            {state.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Button
            variant={lowOnly ? 'amber' : 'outline'}
            onClick={() => setLowOnly(!lowOnly)}
          >
            <AlertTriangle className="h-4 w-4" />
            {t('inventory.lowStock')}
          </Button>
        </CardContent>
      </Card>

      {/* Items List */}
      {visibleItems.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title={t('app.noRecords')}
          description="Add your first product or clear the search filter."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {visibleItems.map((item) => {
            const totalStock = Object.values(item.stock_by_location).reduce((a, b) => a + b, 0);
            const isLow = totalStock <= item.min_stock_alert;
            const cat = state.categories.find((c) => c.id === item.category_id);
            return (
              <Card key={item.id} className="overflow-hidden flex flex-col">
                <div className="flex gap-3 p-3.5">
                  {item.photos[0] ? (
                    <img src={item.photos[0]} alt={item.name} className="h-20 w-20 shrink-0 rounded-lg object-cover border border-slate-200 bg-slate-100" />
                  ) : (
                    <div className="h-20 w-20 shrink-0 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center text-slate-400">
                      <Package className="h-7 w-7" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">{item.name}</h3>
                      <Badge variant={totalStock === 0 ? 'danger' : isLow ? 'warning' : 'success'}>
                        {totalStock === 0 ? t('inventory.outOfStock') : isLow ? t('inventory.lowStock') : t('inventory.inStock')}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{cat?.name} • HSN: {item.hsn_code || '-'} • GST {item.gst_percent}%</p>
                    <div className="mt-2 flex items-baseline gap-3">
                      <span className="text-sm font-extrabold text-blue-950 tabular-nums">{formatINR(item.selling_price_paise)}/{item.unit}</span>
                      {!isOwner ? null : (
                        <span className="text-[11px] text-slate-500 tabular-nums">Buy: {formatINR(item.purchase_price_paise)}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Per-location stock chips with quick Add button */}
                <div className="px-3.5 pb-3 flex flex-wrap gap-1.5">
                  {activeLocations.map((loc) => (
                    <span key={loc.id} className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700">
                      {loc.name}: <strong className="text-slate-950">{item.stock_by_location[loc.id] || 0}</strong>
                      {hasPermission('inventory', 'add') && (
                        <button
                          type="button"
                          onClick={() => { setStockModalItem(item.id); setMvLocation(loc.id); }}
                          className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded bg-amber-400 text-slate-950 hover:bg-amber-300 font-extrabold"
                          title={`Add stock to ${loc.name}`}
                        >
                          +
                        </button>
                      )}
                    </span>
                  ))}
                  <span className="inline-flex items-center rounded-md bg-blue-50 border border-blue-200 px-2 py-1 text-[11px] font-bold text-blue-900">
                    Total: {totalStock} {item.unit}
                  </span>
                </div>

                <div className="mt-auto border-t border-slate-200 bg-slate-50/70 px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {hasPermission('inventory', 'add') && (
                      <Button size="sm" variant="amber" onClick={() => { setStockModalItem(item.id); setMvLocation(activeLocations[0]?.id || ''); }}>
                        <Plus className="h-3.5 w-3.5" />
                        {t('inventory.addStock')}
                      </Button>
                    )}
                    {(hasPermission('inventory', 'add') || hasPermission('inventory', 'edit')) && (
                      <Button size="sm" variant="outline" onClick={() => openEditItem(item)}>
                        <Camera className="h-3.5 w-3.5" />
                        <Pencil className="h-3 w-3" />
                        Photo / Edit
                      </Button>
                    )}
                  </div>
                  {isOwner && (
                    <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setDeleteTarget({ id: item.id, label: item.name })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Item & Photo Modal */}
      <Modal open={addItemOpen} onClose={() => { setAddItemOpen(false); setEditItemId(null); }} title={editItemId ? 'Edit Item & Photos' : t('inventory.addItem')} maxWidth="max-w-2xl">
        <form onSubmit={handleCreateItem} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label>{t('inventory.itemName')} *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Greenply 12mm Commercial Ply" />
            </div>
            <div>
              <Label>{t('inventory.category')}</Label>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>{t('inventory.unit')}</Label>
              <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </Select>
            </div>
            <div>
              <Label>{t('inventory.purchasePrice')} (₹)</Label>
              <Input type="number" step="0.01" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} required />
            </div>
            <div>
              <Label>{t('inventory.sellingPrice')} (₹)</Label>
              <Input type="number" step="0.01" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} required />
            </div>
            <div className="sm:col-span-2 rounded-xl border border-blue-200 bg-blue-50/50 p-3 space-y-2">
              <p className="text-xs font-bold text-blue-950">Stock Quantity by Location (Main Shop &amp; Godown)</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {activeLocations.map((loc) => (
                  <div key={loc.id}>
                    <Label className="text-xs">{loc.name}</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={locStocks[loc.id] ?? '0'}
                      onChange={(e) => setLocStocks((prev) => ({ ...prev, [loc.id]: e.target.value }))}
                      placeholder="0"
                    />
                  </div>
                ))}
              </div>
              <p className="text-[11px] font-semibold text-blue-900">
                Total Stock: {activeLocations.reduce((s, l) => s + (Number(locStocks[l.id] || 0) || 0), 0)} {unit}
              </p>
            </div>
            <div>
              <Label>{t('inventory.minStockAlert')}</Label>
              <Input type="number" value={minStock} onChange={(e) => setMinStock(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>{t('inventory.hsnCode')}</Label>
                <Input value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} placeholder="4412" />
              </div>
              <div>
                <Label>{t('inventory.gstPercent')}</Label>
                <Input type="number" value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} />
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label>{t('inventory.photos')} (auto-compressed)</Label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-3 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                <Upload className="h-4 w-4" />
                Upload Photos
                <input type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoUpload} />
              </label>
              {photos.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {photos.map((p, i) => (
                    <div key={i} className="relative">
                      <img src={p} alt="preview" className="h-16 w-16 rounded-lg object-cover border border-slate-200" />
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow"
                        aria-label="Remove photo"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="sm:col-span-2">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short note for photo catalogue..." />
            </div>
            <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-slate-200 p-3">
              <span className="text-sm font-semibold text-slate-800">{t('inventory.showInCatalogue')}</span>
              <Switch checked={showInCat} onCheckedChange={setShowInCat} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddItemOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Add Stock / Adjustment Modal */}
      <Modal open={Boolean(stockModalItem)} onClose={() => setStockModalItem(null)} title={t('inventory.addStock')}>
        <form onSubmit={handleStockAdjust} className="space-y-3">
          <div>
            <Label>Movement Type</Label>
            <Select value={mvType} onChange={(e) => setMvType(e.target.value as 'purchase' | 'adjustment')}>
              <option value="purchase">Stock In (Add +)</option>
              <option value="adjustment">Adjustment (+ or -)</option>
            </Select>
          </div>
          <div>
            <Label>{t('inventory.locations')}</Label>
            <Select value={mvLocation} onChange={(e) => setMvLocation(e.target.value)}>
              {activeLocations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </div>
          <div>
            <Label>{t('inventory.quantity')}</Label>
            <Input type="number" step="0.01" value={mvQty} onChange={(e) => setMvQty(e.target.value)} placeholder={mvType === 'adjustment' ? 'e.g. 5 or -2' : 'e.g. 10'} required />
          </div>
          <div>
            <Label>{t('app.notes')}</Label>
            <Input value={mvNote} onChange={(e) => setMvNote(e.target.value)} placeholder="Reason / Supplier note" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStockModalItem(null)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Add Warehouse Location Modal */}
      <Modal open={addLocOpen} onClose={() => setAddLocOpen(false)} title={t('inventory.addLocation')}>
        <form onSubmit={handleAddLocation} className="space-y-3">
          <div><Label>Name *</Label><Input value={locName} onChange={(e) => setLocName(e.target.value)} required placeholder="e.g. Godown #2" /></div>
          <div><Label>Code</Label><Input value={locCode} onChange={(e) => setLocCode(e.target.value)} placeholder="GDN2" /></div>
          <div><Label>Address</Label><Input value={locAddr} onChange={(e) => setLocAddr(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddLocOpen(false)}>{t('app.cancel')}</Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Movements Log Modal */}
      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title={t('inventory.movements')} maxWidth="max-w-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3">Location</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3 text-right">Qty</th>
                <th className="py-2">Ref / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.stockMovements.slice(0, 60).map((m) => {
                const it = state.items.find((i) => i.id === m.item_id);
                const loc = state.locations.find((l) => l.id === m.location_id);
                return (
                  <tr key={m.id}>
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-500">{formatDateTimeIST(m.created_at)}</td>
                    <td className="py-2 pr-3 font-semibold">{it?.name || m.item_id}</td>
                    <td className="py-2 pr-3">{loc?.name || m.location_id}</td>
                    <td className="py-2 pr-3 uppercase">{m.movement_type.replace('_', ' ')}</td>
                    <td className={`py-2 pr-3 text-right font-bold tabular-nums ${m.quantity >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                    </td>
                    <td className="py-2 text-slate-600">{m.reference_no} {m.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Modal>

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget?.label || ''}
        onConfirm={() => { if (deleteTarget) softDelete('items', deleteTarget.id, deleteTarget.label); }}
      />
    </div>
  );
};
