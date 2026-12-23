import { useEffect, useState } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BookOpen, Plus, Trash2, Scale, Search, FileText, Download, X } from 'lucide-react';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const emptyLine = { account: '', type: 'debit', amount: '' };
const defaultAccounts = ['Cash', 'Bank', 'Accounts Receivable', 'Inventory', 'Sales Revenue', 'Expenses', 'Accounts Payable', 'Capital', 'Drawings'];

export default function Journal() {
  const [tab, setTab] = useState('entries'); // 'entries' | 'trial'
  const [entries, setEntries] = useState([]);
  const [trial, setTrial] = useState({ rows: [], totalDebit: 0, totalCredit: 0 });
  const [settings, setSettings] = useState({ currencySymbol: 'Rs.' });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ description: '', reference: '', lines: [{ ...emptyLine }, { ...emptyLine }] });

  const load = async () => {
    setLoading(true);
    try {
      if (tab === 'entries') {
        const params = {};
        if (search) params.search = search;
        const [e, s] = await Promise.all([api.get('/journal', { params }), api.get('/settings')]);
        setEntries(e.data);
        setSettings(s.data);
      } else {
        const [tb, s] = await Promise.all([api.get('/journal/trial-balance'), api.get('/settings')]);
        setTrial(tb.data);
        setSettings(s.data);
      }
    } catch (err) { toast.error('Failed to load journal'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [tab, search]);

  const symbol = settings.currencySymbol || 'Rs.';

  const addLine = () => setForm({ ...form, lines: [...form.lines, { ...emptyLine }] });
  const removeLine = (i) => setForm({ ...form, lines: form.lines.filter((_, idx) => idx !== i) });
  const updateLine = (i, field, value) => {
    const lines = [...form.lines];
    lines[i][field] = value;
    setForm({ ...form, lines });
  };

  const debitSum = form.lines.filter((l) => l.type === 'debit').reduce((s, l) => s + Number(l.amount || 0), 0);
  const creditSum = form.lines.filter((l) => l.type === 'credit').reduce((s, l) => s + Number(l.amount || 0), 0);
  const isBalanced = Math.abs(debitSum - creditSum) < 0.01;

  const saveEntry = async (e) => {
    e.preventDefault();
    if (!form.description.trim()) return toast.error('Description required');
    const validLines = form.lines.filter((l) => l.account && Number(l.amount) > 0);
    if (validLines.length < 2) return toast.error('At least 2 lines required');
    if (!isBalanced) return toast.error(`Not balanced — Debit ${debitSum}, Credit ${creditSum}`);
    try {
      await api.post('/journal', {
        description: form.description,
        reference: form.reference,
        lines: validLines.map((l) => ({ account: l.account, type: l.type, amount: Number(l.amount) })),
      });
      toast.success('Journal entry created');
      setModalOpen(false);
      setForm({ description: '', reference: '', lines: [{ ...emptyLine }, { ...emptyLine }] });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const deleteEntry = async (id) => {
    if (!confirm('Delete this entry?')) return;
    try { await api.delete(`/journal/${id}`); toast.success('Deleted'); load(); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    doc.setFontSize(16); doc.setFont('helvetica', 'bold');
    doc.text('JOURNAL', pageWidth / 2, 15, { align: 'center' });

    if (tab === 'entries') {
      autoTable(doc, {
        startY: 25,
        head: [['Entry #', 'Date', 'Description', 'Account', 'Dr/Cr', 'Amount']],
        body: entries.flatMap((e) => (e.lines || []).map((l) => [
          e.entryNo, new Date(e.date).toLocaleDateString(), e.description, l.account, l.type.toUpperCase(), fmt(l.amount),
        ])),
        styles: { fontSize: 7 }, headStyles: { fillColor: [30, 64, 175] },
      });
    } else {
      autoTable(doc, {
        startY: 25,
        head: [['Account', 'Debit', 'Credit', 'Balance', 'Side']],
        body: trial.rows.map((r) => [r.account, fmt(r.debit), fmt(r.credit), fmt(r.balance), r.side]),
        styles: { fontSize: 9 }, headStyles: { fillColor: [16, 185, 129] },
      });
      const finalY = doc.lastAutoTable.finalY + 8;
      doc.setFont('helvetica', 'bold');
      doc.text(`Total Debit: ${symbol} ${fmt(trial.totalDebit)}`, 14, finalY);
      doc.text(`Total Credit: ${symbol} ${fmt(trial.totalCredit)}`, pageWidth - 14, finalY, { align: 'right' });
    }
    doc.save(`journal-${tab}-${new Date().toISOString().slice(0, 10)}.pdf`);
    toast.success('PDF downloaded');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Journal</h2>
          <p className="text-gray-400 text-sm mt-1">Double-entry bookkeeping — auto-synced with sales, purchases, expenses</p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button onClick={exportPDF} className="btn-secondary"><Download className="w-4 h-4" /> PDF</button>
          <button onClick={() => setModalOpen(true)} className="btn-primary"><Plus className="w-4 h-4" /> Manual Entry</button>
        </div>
      </div>

      <div className="flex gap-2 bg-navy-800 p-1 rounded-xl border border-navy-600 w-fit">
        <button onClick={() => setTab('entries')} className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${tab === 'entries' ? 'bg-electric-500 text-white shadow-glow' : 'text-gray-400 hover:text-white'}`}>
          <BookOpen className="w-4 h-4" /> Entries
        </button>
        <button onClick={() => setTab('trial')} className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${tab === 'trial' ? 'bg-electric-500 text-white shadow-glow' : 'text-gray-400 hover:text-white'}`}>
          <Scale className="w-4 h-4" /> Trial Balance
        </button>
      </div>

      {tab === 'entries' ? (
        <>
          <div className="card p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input className="w-full pl-10" placeholder="Search entry, description, reference…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" /></div>
          ) : entries.length === 0 ? (
            <div className="card p-12 text-center text-gray-500">
              <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
              No journal entries yet
            </div>
          ) : (
            <div className="space-y-3">
              {entries.map((e) => (
                <div key={e._id} className="card p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs text-electric-400">{e.entryNo}</span>
                        <span className={`badge text-[10px] ${e.refType === 'sale' ? 'bg-emerald-500/20 text-emerald-400' : e.refType === 'expense' ? 'bg-red-500/20 text-red-400' : e.refType === 'purchase' ? 'bg-blue-500/20 text-blue-400' : e.refType === 'refund' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-navy-700 text-gray-300'}`}>{e.refType}</span>
                        <span className="text-xs text-gray-500">{new Date(e.date).toLocaleString()}</span>
                      </div>
                      <p className="font-semibold text-sm">{e.description}</p>
                      {e.reference && <p className="text-xs text-gray-500">Ref: {e.reference}</p>}
                    </div>
                    {e.refType === 'manual' && (
                      <button onClick={() => deleteEntry(e._id)} className="p-2 rounded-lg hover:bg-red-500/20 text-red-400"><Trash2 className="w-4 h-4" /></button>
                    )}
                  </div>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-navy-700">
                        <th className="text-left py-1.5 text-gray-400 font-semibold">Account</th>
                        <th className="text-right py-1.5 text-gray-400 font-semibold">Debit</th>
                        <th className="text-right py-1.5 text-gray-400 font-semibold">Credit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(e.lines || []).map((l, i) => (
                        <tr key={i} className="border-b border-navy-700/30">
                          <td className="py-1.5 font-semibold">{l.account}</td>
                          <td className="py-1.5 text-right text-emerald-400">{l.type === 'debit' ? `${symbol} ${fmt(l.amount)}` : '—'}</td>
                          <td className="py-1.5 text-right text-red-400">{l.type === 'credit' ? `${symbol} ${fmt(l.amount)}` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-navy-700">
            <h3 className="font-bold flex items-center gap-2"><Scale className="w-4 h-4 text-electric-400" /> Trial Balance</h3>
          </div>
          {loading ? (
            <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="bg-navy-900/60">
                  <tr>
                    <th className="table-head">Account</th>
                    <th className="table-head text-right">Debit</th>
                    <th className="table-head text-right">Credit</th>
                    <th className="table-head text-right">Balance</th>
                    <th className="table-head text-center">Side</th>
                  </tr>
                </thead>
                <tbody>
                  {trial.rows.length === 0 ? (
                    <tr><td colSpan="5" className="text-center py-10 text-gray-500">No entries</td></tr>
                  ) : trial.rows.map((r) => (
                    <tr key={r.account} className="border-t border-navy-700/50">
                      <td className="table-cell font-semibold">{r.account}</td>
                      <td className="table-cell text-right text-emerald-400">{symbol} {fmt(r.debit)}</td>
                      <td className="table-cell text-right text-red-400">{symbol} {fmt(r.credit)}</td>
                      <td className="table-cell text-right font-bold">{symbol} {fmt(r.balance)}</td>
                      <td className="table-cell text-center"><span className="badge bg-navy-700 text-gray-300">{r.side}</span></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-navy-900/60 font-bold">
                  <tr>
                    <td className="table-cell">TOTAL</td>
                    <td className="table-cell text-right text-emerald-400">{symbol} {fmt(trial.totalDebit)}</td>
                    <td className="table-cell text-right text-red-400">{symbol} {fmt(trial.totalCredit)}</td>
                    <td className="table-cell text-right" colSpan="2">
                      {Math.abs(trial.totalDebit - trial.totalCredit) < 0.01
                        ? <span className="text-emerald-400">✓ Balanced</span>
                        : <span className="text-red-400">✗ Out by {symbol} {fmt(Math.abs(trial.totalDebit - trial.totalCredit))}</span>}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Manual entry modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-2xl max-h-[92vh] overflow-y-auto animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">Manual Journal Entry</h3>
              <button onClick={() => setModalOpen(false)} className="p-1 hover:bg-navy-700 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={saveEntry} className="space-y-4">
              <div><label className="label">Description *</label><input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Owner investment" /></div>
              <div><label className="label">Reference</label><input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Optional" /></div>

              <div>
                <label className="label">Lines *</label>
                <div className="space-y-2">
                  {form.lines.map((l, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-navy-900/60 border border-navy-700">
                      <select value={l.account} onChange={(e) => updateLine(i, 'account', e.target.value)} className="col-span-5 text-xs">
                        <option value="">Select account…</option>
                        {defaultAccounts.map((a) => <option key={a} value={a}>{a}</option>)}
                      </select>
                      <select value={l.type} onChange={(e) => updateLine(i, 'type', e.target.value)} className="col-span-3 text-xs">
                        <option value="debit">Debit</option>
                        <option value="credit">Credit</option>
                      </select>
                      <input type="number" min="0" step="0.01" value={l.amount} onChange={(e) => updateLine(i, 'amount', e.target.value)} className="col-span-3 text-xs" placeholder="Amount" />
                      <button type="button" onClick={() => removeLine(i)} className="col-span-1 p-1 text-red-400 justify-self-end"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ))}
                  <button type="button" onClick={addLine} className="btn-secondary w-full text-xs"><Plus className="w-3 h-3" /> Add Line</button>
                </div>
              </div>

              <div className={`p-3 rounded-xl border ${isBalanced ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-red-500/10 border-red-500/40'}`}>
                <div className="flex justify-between text-sm"><span>Total Debit</span><span className="font-bold text-emerald-400">{symbol} {fmt(debitSum)}</span></div>
                <div className="flex justify-between text-sm mt-1"><span>Total Credit</span><span className="font-bold text-red-400">{symbol} {fmt(creditSum)}</span></div>
                {!isBalanced && <p className="text-xs text-red-400 mt-2">⚠ Debit & Credit must be equal</p>}
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={!isBalanced} className="btn-primary flex-1">Save Entry</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
