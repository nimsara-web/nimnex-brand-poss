import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import toast from 'react-hot-toast';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Phone,
  Mail,
  MapPin,
  Users,
  X,
  DollarSign,
  History,
} from 'lucide-react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const emptyForm = { name: '', phone: '', email: '', address: '' };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({ currencySymbol: 'KSh' });

  // Detail / history modal
  const [selected, setSelected] = useState(null);
  const [sales, setSales] = useState([]);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');

  const load = async () => {
    try {
      const [c, s] = await Promise.all([api.get('/customers'), api.get('/settings')]);
      setCustomers(c.data);
      setSettings(s.data);
    } catch {
      toast.error('Failed to load customers');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  });

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditingId(c._id);
    setForm({ name: c.name, phone: c.phone || '', email: c.email || '', address: c.address || '' });
    setModalOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name required');
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/customers/${editingId}`, form);
        toast.success('Customer updated');
      } else {
        await api.post('/customers', form);
        toast.success('Customer added');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c) => {
    if (!confirm(`Delete "${c.name}"?`)) return;
    try {
      await api.delete(`/customers/${c._id}`);
      toast.success('Customer deleted');
      load();
    } catch {
      toast.error('Delete failed');
    }
  };

  const openHistory = async (c) => {
    setSelected(c);
    try {
      const res = await api.get(`/customers/${c._id}/sales`);
      setSales(res.data);
    } catch {
      setSales([]);
    }
  };

  const recordPayment = async () => {
    const a = Number(paymentAmount);
    if (!a || a <= 0) return toast.error('Valid amount required');
    try {
      await api.post(`/customers/${selected._id}/payment`, { amount: a });
      toast.success('Payment recorded');
      setPaymentOpen(false);
      setPaymentAmount('');
      const res = await api.get(`/customers/${selected._id}`);
      setSelected(res.data);
      load();
    } catch {
      toast.error('Payment failed');
    }
  };

  const symbol = settings.currencySymbol || 'KSh';

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Customers</h2>
          <p className="text-gray-400 text-sm mt-1">Manage customers and credit balances</p>
        </div>
        <button onClick={openNew} className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" /> Add Customer
        </button>
      </div>

      <div className="card p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            className="w-full pl-10"
            placeholder="Search by name, phone, email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="card p-12 text-center col-span-full">
            <Users className="w-12 h-12 mx-auto mb-3 opacity-30 text-gray-500" />
            <p className="text-gray-500">No customers yet</p>
          </div>
        ) : (
          filtered.map((c) => (
            <div key={c._id} className="card p-5 hover:border-electric-500/40 transition-all">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-electric-500 to-electric-700 flex items-center justify-center font-bold shrink-0">
                    {c.name[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold truncate">{c.name}</p>
                    {c.phone && (
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {c.phone}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEdit(c)}
                    className="p-1.5 rounded-lg hover:bg-navy-700 text-electric-400"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => remove(c)}
                    className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {c.email && (
                <p className="text-xs text-gray-400 flex items-center gap-1 mb-1">
                  <Mail className="w-3 h-3" /> {c.email}
                </p>
              )}
              {c.address && (
                <p className="text-xs text-gray-400 flex items-center gap-1 mb-3">
                  <MapPin className="w-3 h-3" /> {c.address}
                </p>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-navy-700">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-gray-500">
                    Outstanding
                  </p>
                  <p
                    className={`font-bold text-sm ${
                      c.outstandingBalance > 0 ? 'text-yellow-400' : 'text-emerald-400'
                    }`}
                  >
                    {symbol} {fmt(c.outstandingBalance)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openHistory(c)}
                    className="p-2 rounded-lg bg-navy-700 hover:bg-navy-600 text-xs"
                    title="History"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  {c.outstandingBalance > 0 && (
                    <button
                      onClick={() => {
                        setSelected(c);
                        setPaymentOpen(true);
                      }}
                      className="p-2 rounded-lg bg-electric-500/20 hover:bg-electric-500/40 text-electric-400 text-xs"
                      title="Record payment"
                    >
                      <DollarSign className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add/Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-md animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">{editingId ? 'Edit' : 'Add'} Customer</h3>
              <button onClick={() => setModalOpen(false)} className="p-1 hover:bg-navy-700 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={save} className="space-y-4">
              <div>
                <label className="label">Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Address</label>
                <textarea
                  rows="2"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? 'Saving…' : editingId ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History modal */}
      {selected && !paymentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-xl font-bold">{selected.name}</h3>
                <p className="text-sm text-gray-400">
                  Outstanding: {symbol} {fmt(selected.outstandingBalance)}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-1 hover:bg-navy-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {sales.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No purchases yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px]">
                  <thead>
                    <tr className="border-b border-navy-700">
                      <th className="table-head">Invoice</th>
                      <th className="table-head">Date</th>
                      <th className="table-head text-right">Total</th>
                      <th className="table-head text-right">Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.map((s) => (
                      <tr key={s._id} className="border-b border-navy-700/50">
                        <td className="table-cell font-mono text-electric-400">
                          <Link to={`/receipt/${s._id}`} className="hover:underline">
                            {s.invoiceNo}
                          </Link>
                        </td>
                        <td className="table-cell text-xs">
                          {new Date(s.createdAt).toLocaleDateString()}
                        </td>
                        <td className="table-cell text-right">
                          {symbol} {fmt(s.grandTotal)}
                        </td>
                        <td className="table-cell text-right text-yellow-400">
                          {s.balanceDue > 0 ? `${symbol} ${fmt(s.balanceDue)}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Payment modal */}
      {paymentOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-lg font-bold mb-1">Record Payment</h3>
            <p className="text-sm text-gray-400 mb-4">
              {selected.name} — Outstanding: {symbol} {fmt(selected.outstandingBalance)}
            </p>
            <input
              type="number"
              min="0"
              step="0.01"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              placeholder="Amount"
              className="w-full text-lg font-bold mb-4"
              autoFocus
            />
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setPaymentOpen(false);
                  setPaymentAmount('');
                }}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button onClick={recordPayment} className="btn-primary flex-1">
                Record Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
