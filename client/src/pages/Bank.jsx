import { useEffect, useState } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { Plus, Landmark, ArrowUpCircle, ArrowDownCircle, Eye, X, Edit3, Trash2, TrendingUp, TrendingDown } from 'lucide-react';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const emptyAccount = { bankName: '', accountName: '', accountNumber: '', branch: '', openingBalance: '', note: '' };

export default function Bank() {
  const [accounts, setAccounts] = useState([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [settings, setSettings] = useState({ currencySymbol: 'Rs.' });
  const [loading, setLoading] = useState(true);

  const [accModal, setAccModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyAccount);

  const [depositModal, setDepositModal] = useState(null);
  const [depositForm, setDepositForm] = useState({ amount: '', note: '' });

  const [withdrawModal, setWithdrawModal] = useState(null);
  const [withdrawForm, setWithdrawForm] = useState({ amount: '', note: '' });

  const [txModal, setTxModal] = useState(null);
  const [transactions, setTransactions] = useState([]);

  const load = async () => {
    setLoading(true);
    try {
      const [b, s] = await Promise.all([api.get('/bank'), api.get('/settings')]);
      setAccounts(b.data.accounts || []);
      setTotalBalance(b.data.totalBalance || 0);
      setSettings(s.data);
    } catch (err) {
      toast.error('Failed to load bank accounts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const symbol = settings.currencySymbol || 'Rs.';

  const saveAccount = async (e) => {
    e.preventDefault();
    if (!form.bankName || !form.accountName) return toast.error('Bank name and account name required');
    try {
      if (editingId) {
        await api.put(`/bank/${editingId}`, form);
        toast.success('Account updated');
      } else {
        await api.post('/bank', form);
        toast.success('Account created');
      }
      setAccModal(false);
      setForm(emptyAccount);
      setEditingId(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const openEdit = (acc) => {
    setEditingId(acc._id);
    setForm({
      bankName: acc.bankName, accountName: acc.accountName,
      accountNumber: acc.accountNumber || '', branch: acc.branch || '',
      openingBalance: acc.openingBalance || 0, note: acc.note || '',
    });
    setAccModal(true);
  };

  const deleteAccount = async (id) => {
    if (!confirm('Delete this bank account?')) return;
    try { await api.delete(`/bank/${id}`); toast.success('Account deleted'); load(); }
    catch { toast.error('Delete failed'); }
  };

  const doDeposit = async (e) => {
    e.preventDefault();
    if (!Number(depositForm.amount)) return toast.error('Valid amount required');
    try {
      await api.post(`/bank/${depositModal._id}/deposit`, { amount: Number(depositForm.amount), note: depositForm.note });
      toast.success('Deposit recorded');
      setDepositModal(null);
      setDepositForm({ amount: '', note: '' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const doWithdraw = async (e) => {
    e.preventDefault();
    if (!Number(withdrawForm.amount)) return toast.error('Valid amount required');
    try {
      await api.post(`/bank/${withdrawModal._id}/withdraw`, { amount: Number(withdrawForm.amount), note: withdrawForm.note });
      toast.success('Withdrawal recorded');
      setWithdrawModal(null);
      setWithdrawForm({ amount: '', note: '' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const openTransactions = async (acc) => {
    setTxModal(acc);
    try {
      const res = await api.get(`/bank/${acc._id}/transactions`);
      setTransactions(res.data);
    } catch { setTransactions([]); }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Bank Accounts</h2>
          <p className="text-gray-400 text-sm mt-1">Track bank balances — sales & purchases auto-sync</p>
        </div>
        <button onClick={() => { setEditingId(null); setForm(emptyAccount); setAccModal(true); }} className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" /> Add Bank Account
        </button>
      </div>

      {/* Total */}
      <div className="card p-6 bg-gradient-to-br from-electric-700/30 to-electric-500/10 border-electric-500/30">
        <p className="text-xs uppercase tracking-wider text-gray-300 font-semibold">Total Bank Balance</p>
        <p className="text-3xl font-bold mt-2 text-electric-400">{symbol} {fmt(totalBalance)}</p>
        <p className="text-xs text-gray-400 mt-1">{accounts.length} active account(s)</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" /></div>
      ) : accounts.length === 0 ? (
        <div className="card p-12 text-center">
          <Landmark className="w-14 h-14 mx-auto mb-3 text-gray-600" />
          <p className="text-gray-400">No bank accounts yet</p>
          <p className="text-xs text-gray-500 mt-1">Add your first bank account to track balances</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {accounts.map((acc) => (
            <div key={acc._id} className="card p-5 hover:border-electric-500/50 transition-all">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-electric-500 to-electric-700 flex items-center justify-center shrink-0">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold truncate">{acc.bankName}</p>
                    <p className="text-xs text-gray-400 truncate">{acc.accountName}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(acc)} className="p-1.5 rounded hover:bg-navy-700 text-electric-400"><Edit3 className="w-4 h-4" /></button>
                  <button onClick={() => deleteAccount(acc._id)} className="p-1.5 rounded hover:bg-red-500/20 text-red-400"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>

              {acc.accountNumber && <p className="text-xs text-gray-500 mb-1">A/C: <span className="font-mono">{acc.accountNumber}</span></p>}
              {acc.branch && <p className="text-xs text-gray-500 mb-3">Branch: {acc.branch}</p>}

              <div className="p-3 rounded-xl bg-navy-900/60 border border-navy-700 mb-3">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Current Balance</p>
                <p className="text-xl font-bold text-electric-400 mt-0.5">{symbol} {fmt(acc.balance)}</p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => { setDepositModal(acc); setDepositForm({ amount: '', note: '' }); }} className="p-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 text-xs font-semibold flex flex-col items-center gap-1">
                  <ArrowUpCircle className="w-4 h-4" /> Deposit
                </button>
                <button onClick={() => { setWithdrawModal(acc); setWithdrawForm({ amount: '', note: '' }); }} className="p-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 text-xs font-semibold flex flex-col items-center gap-1">
                  <ArrowDownCircle className="w-4 h-4" /> Withdraw
                </button>
                <button onClick={() => openTransactions(acc)} className="p-2 rounded-lg bg-navy-700 hover:bg-navy-600 text-gray-300 text-xs font-semibold flex flex-col items-center gap-1">
                  <Eye className="w-4 h-4" /> History
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Account modal */}
      {accModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-md animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">{editingId ? 'Edit Account' : 'Add Bank Account'}</h3>
              <button onClick={() => { setAccModal(false); setEditingId(null); setForm(emptyAccount); }} className="p-1 hover:bg-navy-700 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={saveAccount} className="space-y-4">
              <div><label className="label">Bank Name *</label><input required value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} placeholder="e.g. Commercial Bank" /></div>
              <div><label className="label">Account Name *</label><input required value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value })} placeholder="e.g. NIMNEX Clothing" /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="label">Account Number</label><input value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} /></div>
                <div><label className="label">Branch</label><input value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} /></div>
              </div>
              {!editingId && (
                <div><label className="label">Opening Balance ({symbol})</label><input type="number" min="0" step="0.01" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: e.target.value })} placeholder="0" /></div>
              )}
              <div><label className="label">Note</label><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => { setAccModal(false); setEditingId(null); setForm(emptyAccount); }} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">{editingId ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deposit modal */}
      {depositModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-xl font-bold mb-1 flex items-center gap-2"><TrendingUp className="w-5 h-5 text-emerald-400" /> Deposit</h3>
            <p className="text-xs text-gray-400 mb-4">{depositModal.bankName} — {depositModal.accountName}</p>
            <form onSubmit={doDeposit} className="space-y-3">
              <div><label className="label">Amount ({symbol}) *</label><input type="number" min="0" step="0.01" autoFocus required value={depositForm.amount} onChange={(e) => setDepositForm({ ...depositForm, amount: e.target.value })} /></div>
              <div><label className="label">Note</label><input value={depositForm.note} onChange={(e) => setDepositForm({ ...depositForm, note: e.target.value })} placeholder="e.g. Cash deposit" /></div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setDepositModal(null)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Deposit</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Withdraw modal */}
      {withdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-xl font-bold mb-1 flex items-center gap-2"><TrendingDown className="w-5 h-5 text-red-400" /> Withdraw</h3>
            <p className="text-xs text-gray-400 mb-4">{withdrawModal.bankName} — Balance: {symbol} {fmt(withdrawModal.balance)}</p>
            <form onSubmit={doWithdraw} className="space-y-3">
              <div><label className="label">Amount ({symbol}) *</label><input type="number" min="0" step="0.01" autoFocus required value={withdrawForm.amount} onChange={(e) => setWithdrawForm({ ...withdrawForm, amount: e.target.value })} /></div>
              <div><label className="label">Note</label><input value={withdrawForm.note} onChange={(e) => setWithdrawForm({ ...withdrawForm, note: e.target.value })} placeholder="e.g. Rent payment" /></div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setWithdrawModal(null)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-danger flex-1">Withdraw</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transactions modal */}
      {txModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">{txModal.bankName}</h3>
                <p className="text-xs text-gray-400">Transaction History</p>
              </div>
              <button onClick={() => setTxModal(null)} className="p-1 hover:bg-navy-700 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            {transactions.length === 0 ? (
              <p className="text-center py-8 text-gray-500">No transactions yet</p>
            ) : (
              <table className="w-full">
                <thead className="bg-navy-900/60">
                  <tr><th className="table-head">Date</th><th className="table-head">Type</th><th className="table-head">Note</th><th className="table-head text-right">Amount</th></tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx._id} className="border-t border-navy-700/50">
                      <td className="table-cell text-xs">{new Date(tx.date).toLocaleString()}</td>
                      <td className="table-cell">
                        <span className={`badge ${tx.type === 'deposit' || tx.type === 'sale' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                          {tx.type}
                        </span>
                      </td>
                      <td className="table-cell text-xs text-gray-400">{tx.note || '—'}</td>
                      <td className={`table-cell text-right font-bold ${tx.type === 'deposit' || tx.type === 'sale' ? 'text-emerald-400' : 'text-red-400'}`}>
                        {tx.type === 'deposit' || tx.type === 'sale' ? '+' : '-'} {symbol} {fmt(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
