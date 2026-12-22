import { useEffect, useState } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import {
  Plus,
  Trash2,
  Wallet,
  TrendingDown,
  TrendingUp,
  Banknote,
  Calendar,
  X,
  Save,
  Lock,
  Unlock,
} from 'lucide-react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export default function Expenses() {
  const [tab, setTab] = useState('cashbook'); // 'cashbook' | 'expenses'
  const [date, setDate] = useState(todayStr());
  const [session, setSession] = useState(null);
  const [sales, setSales] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [settings, setSettings] = useState({ currencySymbol: 'KSh' });
  const [loading, setLoading] = useState(true);

  // Modals
  const [expenseModal, setExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    title: '',
    amount: '',
    category: 'General',
    note: '',
  });
  const [withdrawModal, setWithdrawModal] = useState(false);
  const [withdrawForm, setWithdrawForm] = useState({ amount: '', note: '' });
  const [openingModal, setOpeningModal] = useState(false);
  const [openingCash, setOpeningCash] = useState('');
  const [closeModal, setCloseModal] = useState(false);
  const [actualClosing, setActualClosing] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [cb, st] = await Promise.all([
        api.get('/cashbook', { params: { date } }),
        api.get('/settings'),
      ]);
      setSession(cb.data.session);
      setSales(cb.data.sales);
      setExpenses(cb.data.expenses);
      setSettings(st.data);
    } catch {
      toast.error('Failed to load cashbook');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [date]);

  const symbol = settings.currencySymbol || 'KSh';

  const addExpense = async (e) => {
    e.preventDefault();
    if (!expenseForm.title.trim()) return toast.error('Title required');
    if (!Number(expenseForm.amount)) return toast.error('Valid amount required');
    try {
      await api.post('/expenses', {
        ...expenseForm,
        amount: Number(expenseForm.amount),
        date: new Date(`${date}T12:00:00`).toISOString(),
      });
      toast.success('Expense added');
      setExpenseModal(false);
      setExpenseForm({ title: '', amount: '', category: 'General', note: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  const deleteExpense = async (id) => {
    if (!confirm('Delete this expense?')) return;
    try {
      await api.delete(`/expenses/${id}`);
      toast.success('Expense deleted');
      load();
    } catch {
      toast.error('Delete failed');
    }
  };

  const saveOpening = async () => {
    try {
      await api.post('/cashbook/open', { date, openingCash: Number(openingCash) || 0 });
      toast.success('Opening cash set');
      setOpeningModal(false);
      load();
    } catch {
      toast.error('Failed');
    }
  };

  const withdraw = async (e) => {
    e.preventDefault();
    if (!Number(withdrawForm.amount)) return toast.error('Valid amount required');
    try {
      await api.post('/cashbook/withdraw', {
        date,
        amount: Number(withdrawForm.amount),
        note: withdrawForm.note,
      });
      toast.success('Withdrawal recorded');
      setWithdrawModal(false);
      setWithdrawForm({ amount: '', note: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  const closeSession = async () => {
    if (actualClosing === '') return toast.error('Enter actual closing amount');
    try {
      await api.post('/cashbook/close', { date, actualClosing: Number(actualClosing) });
      toast.success('Shift closed');
      setCloseModal(false);
      setActualClosing('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  const cashSales = sales.filter((s) => s.paymentMethod === 'cash');
  const totalSalesAmount = sales.reduce((a, b) => a + b.grandTotal, 0);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Expenses & Cashbook</h2>
          <p className="text-gray-400 text-sm mt-1">Track daily cash flow and business expenses</p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button
            onClick={() => setExpenseModal(true)}
            className="btn-secondary"
          >
            <Plus className="w-4 h-4" /> Add Expense
          </button>
          <button onClick={() => setWithdrawModal(true)} className="btn-secondary">
            <TrendingDown className="w-4 h-4" /> Withdraw
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-navy-800 p-1 rounded-xl border border-navy-600 w-fit">
        <button
          onClick={() => setTab('cashbook')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
            tab === 'cashbook'
              ? 'bg-electric-500 text-white shadow-glow'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <Wallet className="w-4 h-4 inline mr-2" /> Cashbook
        </button>
        <button
          onClick={() => setTab('expenses')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
            tab === 'expenses'
              ? 'bg-electric-500 text-white shadow-glow'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <TrendingDown className="w-4 h-4 inline mr-2" /> Expenses
        </button>
      </div>

      {loading || !session ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" />
        </div>
      ) : tab === 'cashbook' ? (
        <>
          {/* Date picker */}
          <div className="card p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-400" />
              <label className="text-sm text-gray-400">Date:</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="!py-1.5"
              />
            </div>
            <span
              className={`badge ${
                session.closed
                  ? 'bg-red-500/20 text-red-300'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {session.closed ? (
                <>
                  <Lock className="w-3 h-3" /> Closed
                </>
              ) : (
                <>
                  <Unlock className="w-3 h-3" /> Open
                </>
              )}
            </span>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5">
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
                Opening Cash
              </p>
              <p className="text-xl font-bold mt-1">
                {symbol} {fmt(session.openingCash)}
              </p>
              <button
                onClick={() => {
                  setOpeningCash(String(session.openingCash || 0));
                  setOpeningModal(true);
                }}
                className="text-xs text-electric-400 hover:text-electric-300 mt-2 font-semibold"
              >
                Edit opening
              </button>
            </div>
            <div className="card p-5">
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-emerald-400" /> Cash Received
              </p>
              <p className="text-xl font-bold mt-1 text-emerald-400">
                {symbol} {fmt(session.cashReceived)}
              </p>
              <p className="text-xs text-gray-500 mt-1">{cashSales.length} cash sale(s)</p>
            </div>
            <div className="card p-5">
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold flex items-center gap-1">
                <TrendingDown className="w-3 h-3 text-red-400" /> Cash Out
              </p>
              <p className="text-xl font-bold mt-1 text-red-400">
                {symbol} {fmt(session.cashExpenses + (session.withdrawals || 0))}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Expenses: {symbol} {fmt(session.cashExpenses)} • Withdrawals: {symbol}{' '}
                {fmt(session.withdrawals || 0)}
              </p>
            </div>
            <div className="card p-5 border-electric-500/40">
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
                Expected Closing
              </p>
              <p className="text-xl font-bold mt-1 text-electric-400">
                {symbol} {fmt(session.expectedClosing)}
              </p>
              {session.closed ? (
                <p className="text-xs text-gray-400 mt-2">
                  Actual: {symbol} {fmt(session.actualClosing)}
                  <span
                    className={`ml-2 font-semibold ${
                      Math.abs((session.actualClosing || 0) - session.expectedClosing) < 0.01
                        ? 'text-emerald-400'
                        : 'text-red-400'
                    }`}
                  >
                    (
                    {session.actualClosing - session.expectedClosing >= 0 ? '+' : ''}
                    {fmt(session.actualClosing - session.expectedClosing)})
                  </span>
                </p>
              ) : (
                <button
                  onClick={() => {
                    setActualClosing(String(session.expectedClosing));
                    setCloseModal(true);
                  }}
                  className="text-xs text-electric-400 hover:text-electric-300 mt-2 font-semibold"
                >
                  Close shift →
                </button>
              )}
            </div>
          </div>

          {/* Sales table */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-navy-700 flex items-center justify-between">
              <h3 className="font-bold flex items-center gap-2">
                <Banknote className="w-4 h-4 text-electric-400" /> Today's Sales
              </h3>
              <span className="text-xs text-gray-400">
                Total: {symbol} {fmt(totalSalesAmount)}
              </span>
            </div>
            {sales.length === 0 ? (
              <p className="text-center py-10 text-gray-500 text-sm">No sales for this day</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px]">
                  <thead className="bg-navy-900/60">
                    <tr>
                      <th className="table-head">Invoice</th>
                      <th className="table-head">Time</th>
                      <th className="table-head">Method</th>
                      <th className="table-head text-right">Total</th>
                      <th className="table-head text-right">Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.map((s) => (
                      <tr key={s._id} className="border-t border-navy-700/50">
                        <td className="table-cell font-mono text-electric-400 text-xs">
                          {s.invoiceNo}
                        </td>
                        <td className="table-cell text-xs">
                          {new Date(s.createdAt).toLocaleTimeString()}
                        </td>
                        <td className="table-cell capitalize">{s.paymentMethod}</td>
                        <td className="table-cell text-right font-semibold">
                          {symbol} {fmt(s.grandTotal)}
                        </td>
                        <td className="table-cell text-right text-emerald-400">
                          {symbol} {fmt(s.paidAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-navy-700 flex items-center justify-between">
            <h3 className="font-bold flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-red-400" /> Expenses on {date}
            </h3>
            <span className="text-xs text-red-400 font-bold">
              Total: {symbol} {fmt(expenses.reduce((a, b) => a + b.amount, 0))}
            </span>
          </div>
          {expenses.length === 0 ? (
            <p className="text-center py-10 text-gray-500 text-sm">No expenses recorded</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="bg-navy-900/60">
                  <tr>
                    <th className="table-head">Title</th>
                    <th className="table-head">Category</th>
                    <th className="table-head">Note</th>
                    <th className="table-head text-right">Amount</th>
                    <th className="table-head text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((e) => (
                    <tr key={e._id} className="border-t border-navy-700/50">
                      <td className="table-cell font-semibold">{e.title}</td>
                      <td className="table-cell">
                        <span className="badge bg-navy-700 text-gray-300">{e.category}</span>
                      </td>
                      <td className="table-cell text-gray-400 text-xs">{e.note || '—'}</td>
                      <td className="table-cell text-right text-red-400 font-bold">
                        {symbol} {fmt(e.amount)}
                      </td>
                      <td className="table-cell text-right">
                        <button
                          onClick={() => deleteExpense(e._id)}
                          className="p-2 rounded-lg hover:bg-red-500/20 text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add expense modal */}
      {expenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-md animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">Add Expense</h3>
              <button onClick={() => setExpenseModal(false)} className="p-1 hover:bg-navy-700 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={addExpense} className="space-y-4">
              <div>
                <label className="label">Title *</label>
                <input
                  required
                  value={expenseForm.title}
                  onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
                  placeholder="e.g. Rent, Utilities"
                />
              </div>
              <div>
                <label className="label">Amount ({symbol}) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Category</label>
                <select
                  value={expenseForm.category}
                  onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                >
                  {['General', 'Rent', 'Utilities', 'Salaries', 'Transport', 'Supplies', 'Other'].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="label">Note</label>
                <input
                  value={expenseForm.note}
                  onChange={(e) => setExpenseForm({ ...expenseForm, note: e.target.value })}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setExpenseModal(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1">
                  <Save className="w-4 h-4" /> Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Withdraw modal */}
      {withdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-xl font-bold mb-4">Record Withdrawal</h3>
            <form onSubmit={withdraw} className="space-y-4">
              <div>
                <label className="label">Amount ({symbol}) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  autoFocus
                  value={withdrawForm.amount}
                  onChange={(e) => setWithdrawForm({ ...withdrawForm, amount: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Note</label>
                <input
                  value={withdrawForm.note}
                  onChange={(e) => setWithdrawForm({ ...withdrawForm, note: e.target.value })}
                  placeholder="e.g. Owner withdrawal"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setWithdrawModal(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Withdraw
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Opening cash modal */}
      {openingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-xl font-bold mb-4">Opening Cash</h3>
            <input
              type="number"
              min="0"
              step="0.01"
              autoFocus
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
              className="w-full text-lg font-bold mb-4"
            />
            <div className="flex gap-3">
              <button onClick={() => setOpeningModal(false)} className="btn-secondary flex-1">
                Cancel
              </button>
              <button onClick={saveOpening} className="btn-primary flex-1">
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close modal */}
      {closeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-xl font-bold mb-2">Close Shift</h3>
            <p className="text-sm text-gray-400 mb-4">
              Enter the actual cash counted in drawer.
            </p>
            <input
              type="number"
              min="0"
              step="0.01"
              autoFocus
              value={actualClosing}
              onChange={(e) => setActualClosing(e.target.value)}
              className="w-full text-lg font-bold mb-4"
            />
            <div className="flex gap-3">
              <button onClick={() => setCloseModal(false)} className="btn-secondary flex-1">
                Cancel
              </button>
              <button onClick={closeSession} className="btn-primary flex-1">
                Close Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
