import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Landmark, Plus, Search, Upload } from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { formatDateDDMMYYYY, formatINR, rupeesToPaise, todayIST } from '@/lib/format';
import { parseSpreadsheetFile } from '@/lib/export';
import { Badge, Button, Card, CardContent, Input, Label, Modal, Select } from '@/components/ui';

export const AccountsUpiPage: React.FC = () => {
  const { t } = useTranslation();
  const { state, addAccount, addUpiTransaction, importUpiTransactions, notify } = useAppStore();

  const [accFilter, setAccFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [addAccOpen, setAddAccOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // Add Tx Form
  const [txAcc, setTxAcc] = useState(state.accounts.find((a) => a.account_type !== 'cash')?.id || state.accounts[0]?.id || '');
  const [txDir, setTxDir] = useState<'in' | 'out'>('in');
  const [txAmt, setTxAmt] = useState('');
  const [txPerson, setTxPerson] = useState('');
  const [txUtr, setTxUtr] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txDate, setTxDate] = useState(todayIST());

  // Add Account Form
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<'upi' | 'bank' | 'cash'>('upi');
  const [bankName, setBankName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [opening, setOpening] = useState('0');

  // CSV Import State (with column mapping + duplicate detection)
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [mapDate, setMapDate] = useState('');
  const [mapAmount, setMapAmount] = useState('');
  const [mapDir, setMapDir] = useState('');
  const [mapPerson, setMapPerson] = useState('');
  const [mapUtr, setMapUtr] = useState('');
  const [importAcc, setImportAcc] = useState(state.accounts.find((a) => a.account_type !== 'cash')?.id || state.accounts[0]?.id || '');

  const filteredTx = useMemo(() => {
    return state.upiTransactions
      .filter((tx) => !tx.deleted_at)
      .filter((tx) => (accFilter === 'all' ? true : tx.account_id === accFilter))
      .filter((tx) =>
        !search.trim()
          ? true
          : tx.person_name.toLowerCase().includes(search.toLowerCase()) ||
            tx.description.toLowerCase().includes(search.toLowerCase()) ||
            (tx.utr_ref || '').toLowerCase().includes(search.toLowerCase())
      );
  }, [state.upiTransactions, accFilter, search]);

  const totalIn = filteredTx.filter((x) => x.direction === 'in').reduce((s, x) => s + x.amount_paise, 0);
  const totalOut = filteredTx.filter((x) => x.direction === 'out').reduce((s, x) => s + x.amount_paise, 0);

  const handleAddTx = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = addUpiTransaction({
      account_id: txAcc,
      date: txDate,
      direction: txDir,
      amount_paise: rupeesToPaise(txAmt),
      person_name: txPerson,
      description: txDesc || txPerson,
      utr_ref: txUtr || undefined,
      source: 'manual'
    });
    if (ok) { setTxAmt(''); setTxPerson(''); setTxUtr(''); setTxDesc(''); setAddTxOpen(false); }
  };

  const handleAddAcc = (e: React.FormEvent) => {
    e.preventDefault();
    addAccount({
      name: accName,
      account_type: accType,
      bank_name: bankName || undefined,
      upi_id: upiId || undefined,
      opening_balance_paise: rupeesToPaise(opening),
      is_default: false,
      active: true
    });
    setAccName(''); setBankName(''); setUpiId(''); setOpening('0'); setAddAccOpen(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      setCsvHeaders(parsed.headers);
      setCsvRows(parsed.rows);
      setMapDate(parsed.headers.find((h) => /date/i.test(h)) || parsed.headers[0] || '');
      setMapAmount(parsed.headers.find((h) => /amount|amt|value/i.test(h)) || parsed.headers[1] || '');
      setMapDir(parsed.headers.find((h) => /type|dr|cr|dir/i.test(h)) || '');
      setMapPerson(parsed.headers.find((h) => /desc|narration|party|name/i.test(h)) || parsed.headers[2] || '');
      setMapUtr(parsed.headers.find((h) => /utr|ref|txn/i.test(h)) || '');
    } catch {
      notify('Could not parse file. Use CSV or Excel (.xlsx).', 'error');
    }
  };

  const handleRunImport = () => {
    const mapped = csvRows
      .map((row) => {
        const rawAmt = Number((row[mapAmount] || '0').replace(/[^\d.-]/g, ''));
        if (!rawAmt) return null;
        const dirText = (mapDir ? row[mapDir] : '').toLowerCase();
        const direction: 'in' | 'out' = dirText.includes('dr') || dirText.includes('debit') || rawAmt < 0 ? 'out' : 'in';
        return {
          account_id: importAcc,
          date: /^\d{4}-\d{2}-\d{2}$/.test(row[mapDate] || '') ? row[mapDate] : todayIST(),
          direction,
          amount_paise: rupeesToPaise(Math.abs(rawAmt)),
          person_name: row[mapPerson] || 'Imported Txn',
          description: row[mapPerson] || 'Bank statement import',
          utr_ref: mapUtr ? row[mapUtr] : undefined,
          source: 'csv_import' as const
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    importUpiTransactions(mapped);
    setImportOpen(false); setCsvRows([]); setCsvHeaders([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t('finance.accountsTitle')}</h1>
          <p className="text-xs sm:text-sm text-slate-500">Owner/permitted only • Permanent audit trail with CSV statement import</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setAddAccOpen(true)}><Landmark className="h-4 w-4" /> {t('finance.addAccount')}</Button>
          <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}><Upload className="h-4 w-4" /> {t('finance.importCsv')}</Button>
          <Button size="sm" onClick={() => setAddTxOpen(true)}><Plus className="h-4 w-4" /> {t('finance.addTransaction')}</Button>
        </div>
      </div>

      {/* Accounts Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {state.accounts.filter((a) => !a.deleted_at).map((acc) => {
          const net = state.upiTransactions
            .filter((tx) => !tx.deleted_at && tx.account_id === acc.id)
            .reduce((s, tx) => s + (tx.direction === 'in' ? tx.amount_paise : -tx.amount_paise), 0);
          return (
            <Card
              key={acc.id}
              onClick={() => setAccFilter(accFilter === acc.id ? 'all' : acc.id)}
              className={`cursor-pointer transition-all ${accFilter === acc.id ? 'ring-2 ring-blue-900' : ''}`}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{acc.name}</span>
                  <Badge variant="default">{acc.account_type.toUpperCase()}</Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{acc.upi_id || acc.bank_name || 'Counter Cash'}</p>
                <p className="text-xl font-extrabold text-blue-950 mt-2 tabular-nums">{formatINR(acc.opening_balance_paise + net)}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input className="pl-9" placeholder="Search person, UTR, description..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-3 text-xs font-bold shrink-0">
          <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg">IN: {formatINR(totalIn)}</span>
          <span className="text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">OUT: {formatINR(totalOut)}</span>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                <th className="p-3">Date</th>
                <th className="p-3">Person / Description</th>
                <th className="p-3">Account</th>
                <th className="p-3">UTR / Source</th>
                <th className="p-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTx.map((tx) => {
                const acc = state.accounts.find((a) => a.id === tx.account_id);
                return (
                  <tr key={tx.id}>
                    <td className="p-3 whitespace-nowrap">{formatDateDDMMYYYY(tx.date)}</td>
                    <td className="p-3">
                      <p className="font-bold text-slate-900">{tx.person_name}</p>
                      <p className="text-xs text-slate-500">{tx.description}</p>
                    </td>
                    <td className="p-3 whitespace-nowrap">{acc?.name || '-'}</td>
                    <td className="p-3">
                      <span className="text-xs font-mono text-slate-700">{tx.utr_ref || tx.reference_no || '-'}</span>
                      <div><Badge variant="neutral">{tx.source}</Badge></div>
                    </td>
                    <td className={`p-3 text-right font-extrabold tabular-nums whitespace-nowrap ${tx.direction === 'in' ? 'text-emerald-700' : 'text-red-700'}`}>
                      {tx.direction === 'in' ? '+' : '-'}{formatINR(tx.amount_paise)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Add Transaction */}
      <Modal open={addTxOpen} onClose={() => setAddTxOpen(false)} title={t('finance.addTransaction')}>
        <form onSubmit={handleAddTx} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant={txDir === 'in' ? 'emerald' : 'outline'} onClick={() => setTxDir('in')}>Money IN (+)</Button>
            <Button type="button" variant={txDir === 'out' ? 'destructive' : 'outline'} onClick={() => setTxDir('out')}>Money OUT (-)</Button>
          </div>
          <div><Label>Account</Label><Select value={txAcc} onChange={(e) => setTxAcc(e.target.value)}>{state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Date</Label><Input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} required /></div>
            <div><Label>Amount (₹)</Label><Input type="number" step="0.01" value={txAmt} onChange={(e) => setTxAmt(e.target.value)} required /></div>
          </div>
          <div><Label>{t('finance.person')} *</Label><Input value={txPerson} onChange={(e) => setTxPerson(e.target.value)} required /></div>
          <div><Label>{t('finance.utrRef')}</Label><Input value={txUtr} onChange={(e) => setTxUtr(e.target.value)} placeholder="Optional (checks duplicates)" /></div>
          <div><Label>Description</Label><Input value={txDesc} onChange={(e) => setTxDesc(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setAddTxOpen(false)}>{t('app.cancel')}</Button><Button type="submit">{t('app.save')}</Button></div>
        </form>
      </Modal>

      {/* Add Account */}
      <Modal open={addAccOpen} onClose={() => setAddAccOpen(false)} title={t('finance.addAccount')}>
        <form onSubmit={handleAddAcc} className="space-y-3">
          <div><Label>Account Name *</Label><Input value={accName} onChange={(e) => setAccName(e.target.value)} required placeholder="e.g. PhonePe Business UPI" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Type</Label><Select value={accType} onChange={(e) => setAccType(e.target.value as any)}><option value="upi">UPI</option><option value="bank">Bank</option><option value="cash">Cash</option></Select></div>
            <div><Label>Opening Balance (₹)</Label><Input type="number" value={opening} onChange={(e) => setOpening(e.target.value)} /></div>
          </div>
          <div><Label>Bank Name</Label><Input value={bankName} onChange={(e) => setBankName(e.target.value)} /></div>
          <div><Label>UPI ID</Label><Input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="shop@upi" /></div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setAddAccOpen(false)}>{t('app.cancel')}</Button><Button type="submit">{t('app.save')}</Button></div>
        </form>
      </Modal>

      {/* CSV/Excel Statement Import with Column Mapping */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title={t('finance.importCsv')} maxWidth="max-w-xl">
        <div className="space-y-3">
          <div>
            <Label>Target Account</Label>
            <Select value={importAcc} onChange={(e) => setImportAcc(e.target.value)}>
              {state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </div>
          <Input type="file" accept=".csv,.xlsx,.xls" onChange={handleFileChange} />
          {csvHeaders.length > 0 && (
            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-700">Found {csvRows.length} rows. Map columns (duplicates auto-skipped):</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div><Label>Date</Label><Select value={mapDate} onChange={(e) => setMapDate(e.target.value)}>{csvHeaders.map((h) => <option key={h} value={h}>{h}</option>)}</Select></div>
                <div><Label>Amount</Label><Select value={mapAmount} onChange={(e) => setMapAmount(e.target.value)}>{csvHeaders.map((h) => <option key={h} value={h}>{h}</option>)}</Select></div>
                <div><Label>Person / Narration</Label><Select value={mapPerson} onChange={(e) => setMapPerson(e.target.value)}>{csvHeaders.map((h) => <option key={h} value={h}>{h}</option>)}</Select></div>
                <div><Label>Dr/Cr Type (opt)</Label><Select value={mapDir} onChange={(e) => setMapDir(e.target.value)}><option value="">Auto</option>{csvHeaders.map((h) => <option key={h} value={h}>{h}</option>)}</Select></div>
                <div className="col-span-2"><Label>UTR / Ref (opt)</Label><Select value={mapUtr} onChange={(e) => setMapUtr(e.target.value)}><option value="">None</option>{csvHeaders.map((h) => <option key={h} value={h}>{h}</option>)}</Select></div>
              </div>
              <Button className="w-full" onClick={handleRunImport}>Import {csvRows.length} Rows</Button>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
