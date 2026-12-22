import React, { useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { TransportEntry, TransportItemLine } from '@/types';
import { formatDateDDMMYYYY, formatINR, paiseToRupees, rupeesToPaise, todayIST } from '@/lib/format';
import { exportToExcel, formatMoneyCol } from '@/lib/export';
import { generateId } from '@/lib/utils';
import { Badge, Button, Card, CardContent, EmptyState, Input, Label, Modal, Select, Textarea } from '@/components/ui';
import { DeleteConfirmModal } from '@/components/billing/DeleteConfirmModal';

export const TransportPage: React.FC = () => {
  const { state, isOwner, addTransport, updateTransport, softDelete } = useAppStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TransportEntry | null>(null);
  const [delTarget, setDelTarget] = useState<TransportEntry | null>(null);

  const [date, setDate] = useState(todayIST());
  const [direction, setDirection] = useState<'incoming' | 'outgoing'>('incoming');
  const [vehicleNo, setVehicleNo] = useState('');
  const [transporter, setTransporter] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverMobile, setDriverMobile] = useState('');
  const [partyName, setPartyName] = useState('');
  const [lrNo, setLrNo] = useState('');
  const [fromLoc, setFromLoc] = useState('');
  const [toLoc, setToLoc] = useState('');
  const [freight, setFreight] = useState('');
  const [status, setStatus] = useState<TransportEntry['status']>('in_transit');
  const [notes, setNotes] = useState('');
  const [itemLines, setItemLines] = useState<Array<{ id: string; item_id: string; item_name: string; quantity: string; unit: string }>>([
    { id: generateId('ti'), item_id: state.items[0]?.id || '', item_name: state.items[0]?.name || '', quantity: '1', unit: state.items[0]?.unit || 'piece' }
  ]);

  const activeTransports = state.transports.filter((t) => !t.deleted_at);

  const openAdd = () => {
    setEditing(null);
    setDate(todayIST()); setDirection('incoming'); setVehicleNo(''); setTransporter('');
    setDriverName(''); setDriverMobile(''); setPartyName(''); setLrNo('');
    setFromLoc(''); setToLoc(''); setFreight(''); setStatus('in_transit'); setNotes('');
    setItemLines([{ id: generateId('ti'), item_id: state.items[0]?.id || '', item_name: state.items[0]?.name || '', quantity: '1', unit: state.items[0]?.unit || 'piece' }]);
    setModalOpen(true);
  };

  const openEdit = (tr: TransportEntry) => {
    setEditing(tr);
    setDate(tr.date); setDirection(tr.direction); setVehicleNo(tr.vehicle_number);
    setTransporter(tr.transporter_name); setDriverName(tr.driver_name || ''); setDriverMobile(tr.driver_mobile || '');
    setPartyName(tr.party_name || ''); setLrNo(tr.lr_bilty_no || '');
    setFromLoc(tr.from_location || ''); setToLoc(tr.to_location || '');
    setFreight(String(paiseToRupees(tr.freight_charge_paise))); setStatus(tr.status); setNotes(tr.notes || '');
    setItemLines(tr.items.map((i) => ({ id: i.id, item_id: i.item_id || '', item_name: i.item_name, quantity: String(i.quantity), unit: i.unit })));
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleNo.trim() || !transporter.trim()) return;
    const cleanItems: TransportItemLine[] = itemLines
      .filter((l) => l.item_name.trim())
      .map((l) => ({ id: l.id, item_id: l.item_id || undefined, item_name: l.item_name.trim(), quantity: Number(l.quantity) || 1, unit: l.unit || 'piece' }));

    const payload = {
      date,
      direction,
      vehicle_number: vehicleNo.trim().toUpperCase(),
      transporter_name: transporter.trim(),
      driver_name: driverName.trim() || undefined,
      driver_mobile: driverMobile.trim() || undefined,
      party_name: partyName.trim() || undefined,
      lr_bilty_no: lrNo.trim() || undefined,
      from_location: fromLoc.trim() || undefined,
      to_location: toLoc.trim() || undefined,
      freight_charge_paise: rupeesToPaise(freight),
      status,
      items: cleanItems,
      notes: notes.trim() || undefined
    };

    if (editing) updateTransport(editing.id, payload);
    else addTransport(payload);
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToExcel('krishna_transport_register.xlsx', [
      {
        name: 'Transport',
        rows: activeTransports.map((tr) => ({
          TransportNo: tr.transport_no,
          Date: formatDateDDMMYYYY(tr.date),
          Direction: tr.direction,
          VehiclePlate: tr.vehicle_number,
          Transporter: tr.transporter_name,
          Driver: tr.driver_name || '',
          DriverMobile: tr.driver_mobile || '',
          LR_Bilty: tr.lr_bilty_no || '',
          Party: tr.party_name || '',
          Route: `${tr.from_location || ''} -> ${tr.to_location || ''}`,
          Items: tr.items.map((i) => `${i.item_name} (${i.quantity} ${i.unit})`).join('; '),
          FreightCharge: formatMoneyCol(tr.freight_charge_paise),
          Status: tr.status
        }))
      }
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Transport &amp; Vehicle Register</h1>
          <p className="text-xs sm:text-sm text-slate-500">Track which items came or went, vehicle number plate, driver details, LR/bilty &amp; freight charges</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={handleExport}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" /> Export Excel
          </Button>
          <Button size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add Transport Entry
          </Button>
        </div>
      </div>

      {activeTransports.length === 0 ? (
        <EmptyState icon={<Truck className="h-6 w-6" />} title="No transport records yet" description="Add incoming or outgoing goods with vehicle number plate and item details." />
      ) : (
        <div className="space-y-3">
          {activeTransports.map((tr) => (
            <Card key={tr.id}>
              <CardContent className="p-4 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-blue-950">{tr.transport_no}</span>
                    <span className="inline-flex items-center rounded-md bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-mono font-extrabold text-slate-900">
                      {tr.vehicle_number}
                    </span>
                    <Badge variant={tr.direction === 'incoming' ? 'success' : 'default'}>{tr.direction.toUpperCase()}</Badge>
                    <Badge variant={tr.status === 'in_transit' ? 'warning' : 'success'}>{tr.status.replace('_', ' ').toUpperCase()}</Badge>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{tr.transporter_name} {tr.lr_bilty_no ? `• LR: ${tr.lr_bilty_no}` : ''}</p>
                  <p className="text-xs text-slate-600">
                    Date: <strong>{formatDateDDMMYYYY(tr.date)}</strong>
                    {tr.party_name && <> • Party: <strong>{tr.party_name}</strong></>}
                    {(tr.from_location || tr.to_location) && <> • Route: {tr.from_location || '-'} → {tr.to_location || '-'}</>}
                  </p>
                  {tr.driver_name && (
                    <p className="text-xs text-slate-600">Driver: {tr.driver_name} ({tr.driver_mobile || '-'})</p>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tr.items.map((it) => (
                      <span key={it.id} className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-800">
                        {it.item_name}: <strong>{it.quantity} {it.unit}</strong>
                      </span>
                    ))}
                  </div>
                  {tr.notes && <p className="text-xs text-slate-500 italic">{tr.notes}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right mr-2">
                    <p className="text-[10px] text-slate-500 uppercase">Freight</p>
                    <p className="text-base font-extrabold tabular-nums">{formatINR(tr.freight_charge_paise)}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => openEdit(tr)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                  {isOwner && (
                    <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setDelTarget(tr)}><Trash2 className="h-4 w-4" /></Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Transport Entry' : 'Add Transport Entry'} maxWidth="max-w-2xl">
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
            <div>
              <Label>Direction</Label>
              <Select value={direction} onChange={(e) => setDirection(e.target.value as any)}>
                <option value="incoming">Incoming (Material Came)</option>
                <option value="outgoing">Outgoing (Material Sent)</option>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={status} onChange={(e) => setStatus(e.target.value as any)}>
                <option value="in_transit">In Transit</option>
                <option value="received">Received</option>
                <option value="delivered">Delivered</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><Label>Vehicle Number Plate *</Label><Input value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value.toUpperCase())} placeholder="e.g. GJ-05-BT-4821" required /></div>
            <div><Label>Transporter / Company *</Label><Input value={transporter} onChange={(e) => setTransporter(e.target.value)} placeholder="e.g. Surat Express Roadways" required /></div>
            <div><Label>Driver Name</Label><Input value={driverName} onChange={(e) => setDriverName(e.target.value)} /></div>
            <div><Label>Driver Mobile</Label><Input value={driverMobile} onChange={(e) => setDriverMobile(e.target.value)} /></div>
            <div><Label>Supplier / Customer</Label><Input value={partyName} onChange={(e) => setPartyName(e.target.value)} /></div>
            <div><Label>LR / Bilty No</Label><Input value={lrNo} onChange={(e) => setLrNo(e.target.value)} /></div>
            <div><Label>From City / Place</Label><Input value={fromLoc} onChange={(e) => setFromLoc(e.target.value)} /></div>
            <div><Label>To Location / Godown</Label><Input value={toLoc} onChange={(e) => setToLoc(e.target.value)} /></div>
            <div><Label>Freight / Transport Charge (₹)</Label><Input type="number" step="0.01" value={freight} onChange={(e) => setFreight(e.target.value)} /></div>
          </div>

          {/* Items Carried */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-900">Items in This Transport</p>
              <Button
                type="button"
                size="sm"
                variant="amber"
                onClick={() => setItemLines((prev) => [...prev, { id: generateId('ti'), item_id: '', item_name: '', quantity: '1', unit: 'piece' }])}
              >
                <Plus className="h-3.5 w-3.5" /> Add Item
              </Button>
            </div>
            {itemLines.map((l) => (
              <div key={l.id} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">
                  <Input
                    list="transport-items-list"
                    placeholder="Item name"
                    value={l.item_name}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = state.items.find((i) => i.name === val);
                      setItemLines((prev) =>
                        prev.map((x) => (x.id === l.id ? { ...x, item_name: val, item_id: match?.id || '', unit: match?.unit || x.unit } : x))
                      );
                    }}
                  />
                </div>
                <div className="col-span-3">
                  <Input type="number" step="0.01" value={l.quantity} onChange={(e) => setItemLines((prev) => prev.map((x) => (x.id === l.id ? { ...x, quantity: e.target.value } : x)))} placeholder="Qty" />
                </div>
                <div className="col-span-2">
                  <Input value={l.unit} onChange={(e) => setItemLines((prev) => prev.map((x) => (x.id === l.id ? { ...x, unit: e.target.value } : x)))} placeholder="Unit" />
                </div>
                <div className="col-span-1 text-right">
                  {itemLines.length > 1 && (
                    <button type="button" onClick={() => setItemLines((prev) => prev.filter((x) => x.id !== l.id))} className="text-red-600 p-1">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            <datalist id="transport-items-list">
              {state.items.filter((i) => !i.deleted_at).map((i) => <option key={i.id} value={i.name} />)}
            </datalist>
          </div>

          <div><Label>Notes</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Transport</Button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmModal
        open={Boolean(delTarget)}
        onClose={() => setDelTarget(null)}
        title={delTarget ? `${delTarget.transport_no} (${delTarget.vehicle_number})` : ''}
        onConfirm={() => { if (delTarget) softDelete('transports', delTarget.id, `${delTarget.vehicle_number}`); }}
      />
    </div>
  );
};
