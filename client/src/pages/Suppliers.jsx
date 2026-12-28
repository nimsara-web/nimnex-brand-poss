import { useEffect, useState } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { Plus, Truck, Edit3, Trash2, Phone, Mail, MapPin, Package, X, DollarSign, History, Loader2 } from 'lucide-react';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const emptyForm = { name: '', phone: '', email: '', address: '', company: '', openingPayable: '', note: '' };

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [settings, setSettings] = useState({ currencySymbol: 'Rs.' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [purchaseModal, setPurchaseModal] = useState(null);
  const [purchaseItems, setPurchaseItems] = useState([]);
  const [purchaseForm, setPurchaseForm] = useState({ paidAmount: '', paymentMethod: 'credit', bankAccountId: '', note: '' });
  const [submittingPurchase, setSubmittingPurchase] = useState(false);

  const [paymentModal, setPaymentModal] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ amount: '', bankAccountId: '' });
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const [historyModal, setHistoryModal] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [deletingPurchase, setDeletingPurchase] = useState(null);

  const load = async () => {
    try {
      const [sup, prod, bank, s] = await Promise.all([
        api.get('/suppliers'), api.get('/products'), api.get('/bank'), api.get('/settings'),
      ]);
      setSuppliers(sup.data);
      setProducts(prod.data);
      setBankAccounts(bank.data.accounts || []);
      setSettings(s.data);
    } catch { toast.error('Failed to load'); }
  };

  useEffect(() => { load(); }, []);

  const symbol = settings.currencySymbol || 'Rs.';

  const saveSupplier = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name required');
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/suppliers/${editingId}`, form);
        toast.success('Supplier updated');
      } else {
        await api.post('/suppliers', form);
        toast.success('Supplier added');
      }
      setModalOpen(false);
      setForm(emptyForm);
      setEditingId(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const openEdit = (s) => {
    setEditingId(s._id);
    setForm({
      name: s.name, phone: s.phone || '', email: s.email || '',
      address: s.address || '', company: s.company || '', openingPayable: s.openingPayable || 0, note: s.note || '',
    });
    setModalOpen(true);
  };

  const deleteSupplier = async (id) => {
    if (!confirm('Delete this supplier?')) return;
    try { await api.delete(`/suppliers/${id}`); toast.success('Supplier deleted'); load(); }
    catch { toast.error('Delete failed'); }
  };

  const openPurchase = (supplier) => {
    setPurchaseModal(supplier);
    setPurchaseItems([{ product: '', name: '', quantity: 1, purchasePrice: 0 }]);
    setPurchaseForm({ paidAmount: '', paymentMethod: 'credit', bankAccountId: '', note: '' });
  };

  const addPurchaseItem = () => {
    setPurchaseItems([...purchaseItems, { product: '', name: '', quantity: 1, purchasePrice: 0 }]);
  };

  const updatePurchaseItem = (idx, field, value) => {
    const list = [...purchaseItems];
    list[idx][field] = value;
    if (field === 'product') {
      const prod = products.find((p) => p._id === value);
      if (prod) {
        list[idx].name = prod.name;
        list[idx].purchasePrice = prod.purchasePrice || 0;
      }
    }
    setPurchaseItems(list);
  };

  const removePurchaseItem = (idx) => {
    setPurchaseItems(purchaseItems.filter((_, i) => i !== idx));
  };

  const savePurchase = async (e) => {
    e.preventDefault();
    if (submittingPurchase) return; // ✅ Double-click block
    const validItems = purchaseItems.filter((it) => it.product && it.quantity > 0 && it.purchasePrice >= 0);
    if (validItems.length === 0) return toast.error('Add at least one product');

    setSubmittingPurchase(true);
    try {
      await api.post('/suppliers/purchases', {
        supplierId: purchaseModal._id,
        items: validItems,
        paidAmount: Number(purchaseForm.paidAmount) || 0,
        paymentMethod: purchaseForm.paymentMethod,
        bankAccountId: purchaseForm.paymentMethod === 'bank' ? purchaseForm.bankAccountId : null,
        note: purchaseForm.note,
      });
      toast.success('Purchase recorded — stock updated');
      setPurchaseModal(null);
      load();
    } catch (err) {
      if (err.response?.status === 409) {
        toast.error(err.response.data.message, { duration: 5000 });
      } else {
        toast.error(err.response?.data?.message || 'Failed');
      }
    } finally {
      setSubmittingPurchase(false);
    }
  };

  const savePayment = async (e) => {
    e.preventDefault();
    if (submittingPayment) return;
    if (!Number(paymentForm.amount)) return toast.error('Valid amount required');
    setSubmittingPayment(true);
    try {
      await api.post(`/suppliers/${paymentModal._id}/payment`, {
        amount: Number(paymentForm.amount),
        bankAccountId: paymentForm.bankAccountId || null,
      });
      toast.success('Payment recorded');
      setPaymentModal(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSubmittingPayment(false); }
  };

  const openHistory = async (s) => {
    setHistoryModal(s);
    try {
      const res = await api.get(`/suppliers/${s._id}/purchases`);
      setPurchases(res.data);
    } catch { setPurchases([]); }
  };

  // ✅ DELETE PURCHASE
  const deletePurchase = async (p) => {
    if (!confirm(`Delete purchase ${p.purchaseNo}?\n\nStock, supplier payable, bank & journal will all be reversed.`)) return;
    setDeletingPurchase(p._id);
    try {
      await api.delete(`/suppliers/purchases/${p._id}`);
      toast.success(`Purchase ${p.purchaseNo} deleted`);
      // Refresh purchases list
      if (historyModal) {
        const res = await api.get(`/suppliers/${historyModal._id}/purchases`);
        setPurchases(res.data);
      }
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeletingPurchase(null);
    }
  };

  const purchaseTotal = purchaseItems.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.purchasePrice) || 0), 0);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Suppliers</h2>
          <p className="text-gray-400 text-sm mt-1">Manage suppliers, purchases and payables</p>
        </div>
        <button onClick={() => { setEditingId(null); setForm(emptyForm); setModalOpen(true); }} className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" /> Add Supplier
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {suppliers.length === 0 ? (
          <div className="card p-12 text-center col-span-full">
            <Truck className="w-14 h-14 mx-auto mb-3 text-gray-600" />
            <p className="text-gray-400">No suppliers yet</p>
          </div>
        ) : suppliers.map((s) => (
          <div key={s._id} className="card p-5 transition-all">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center font-bold shrink-0">
                  {s.name[0]?.toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-bold truncate">{s.name}</p>
                  {s.company && <p className="text-xs text-gray-400 truncate">{s.company}</p>}
                </div>
              </div>
              <div className="flex gap-1">
                <button onClick={() => openEdit(s)} className="btn-icon btn-icon-sm text-electric-400"><Edit3 className="w-4 h-4" /></button>
                <button onClick={() => deleteSupplier(s._id)} className="btn-icon btn-icon-sm text-red-400"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>

            {s.phone && <p className="text-xs text-gray-400 flex items-center gap-1 mb-1"><Phone className="w-3 h-3" /> {s.phone}</p>}
            {s.email && <p className="text-xs text-gray-400 flex items-center gap-1 mb-1"><Mail className="w-3 h-3" /> {s.email}</p>}
            {s.address && <p className="text-xs text-gray-400 flex items-center gap-1 mb-3"><MapPin className="w-3 h-3" /> {s.address}</p>}

            <div className="flex items-center justify-between p-3 rounded-xl bg-navy-900/60 border border-navy-700 mb-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Payable</p>
                <p className={`font-bold ${s.payable > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {symbol} {fmt(s.payable)}
                </p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => openHistory(s)} className="btn-icon btn-icon-sm" title="History"><History className="w-4 h-4" /></button>
                {s.payable > 0 && (
                  <button onClick={() => { setPaymentModal(s); setPaymentForm({ amount: '', bankAccountId: '' }); }} className="btn-icon btn-icon-sm text-emerald-400" title="Pay"><DollarSign className="w-4 h-4" /></button>
                )}
              </div>
            </div>

            <button onClick={() => openPurchase(s)} className="btn-primary w-full btn-sm">
              <Package className="w-4 h-4" /> Record Purchase
            </button>
          </div>
        ))}
      </div>

      {/* Supplier modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-md animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">{editingId ? 'Edit Supplier' : 'Add Supplier'}</h3>
              <button onClick={() => { setModalOpen(false); setEditingId(null); setForm(emptyForm); }} className="btn-icon btn-icon-sm"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={saveSupplier} className="space-y-4">
              <div><label className="label">Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><label className="label">Company</label><input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="label">Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                <div><label className="label">Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              </div>
              <div><label className="label">Address</label><textarea rows="2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
              {!editingId && (
                <div><label className="label">Opening Payable ({symbol})</label><input type="number" min="0" step="0.01" value={form.openingPayable} onChange={(e) => setForm({ ...form, openingPayable: e.target.value })} placeholder="0" /></div>
              )}
              <div><label className="label">Note</label><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => { setModalOpen(false); setEditingId(null); setForm(emptyForm); }} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : editingId ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Purchase modal */}
      {purchaseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-2xl max-h-[92vh] overflow-y-auto animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">Record Purchase</h3>
                <p className="text-xs text-gray-400">{purchaseModal.name}</p>
              </div>
              <button onClick={() => setPurchaseModal(null)} className="btn-icon btn-icon-sm"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={savePurchase} className="space-y-4">
              <div className="space-y-2">
                {purchaseItems.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-navy-900/60 border border-navy-700">
                    <select value={it.product} onChange={(e) => updatePurchaseItem(idx, 'product', e.target.value)} className="col-span-5 text-xs">
                      <option value="">Select product…</option>
                      {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                    </select>
                    <input type="number" min="1" value={it.quantity} onChange={(e) => updatePurchaseItem(idx, 'quantity', e.target.value)} className="col-span-2 text-xs" placeholder="Qty" />
                    <input type="number" min="0" step="0.01" value={it.purchasePrice} onChange={(e) => updatePurchaseItem(idx, 'purchasePrice', e.target.value)} className="col-span-3 text-xs" placeholder="Cost" />
                    <div className="col-span-1 text-xs text-right text-gray-400">{(Number(it.quantity) * Number(it.purchasePrice)).toFixed(0)}</div>
                    <button type="button" onClick={() => removePurchaseItem(idx)} className="col-span-1 p-1 text-red-400 justify-self-end"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
                <button type="button" onClick={addPurchaseItem} className="btn-secondary w-full btn-sm"><Plus className="w-3 h-3" /> Add Item</button>
              </div>

              <div className="p-3 rounded-xl bg-navy-900/60 border border-navy-700 flex justify-between items-center">
                <span className="font-semibold">Total</span>
                <span className="text-xl font-bold text-electric-400">{symbol} {fmt(purchaseTotal)}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Paid Now ({symbol})</label>
                  <input type="number" min="0" step="0.01" value={purchaseForm.paidAmount} onChange={(e) => setPurchaseForm({ ...purchaseForm, paidAmount: e.target.value })} placeholder="0" />
                </div>
                <div>
                  <label className="label">Payment Method</label>
                  <select value={purchaseForm.paymentMethod} onChange={(e) => setPurchaseForm({ ...purchaseForm, paymentMethod: e.target.value })}>
                    <option value="credit">Credit (Pay later)</option>
                    <option value="cash">Cash</option>
                    <option value="bank">Bank</option>
                  </select>
                </div>
              </div>

              {purchaseForm.paymentMethod === 'bank' && (
                <div>
                  <label className="label">Bank Account</label>
                  <select value={purchaseForm.bankAccountId} onChange={(e) => setPurchaseForm({ ...purchaseForm, bankAccountId: e.target.value })}>
                    <option value="">Select bank…</option>
                    {bankAccounts.map((b) => <option key={b._id} value={b._id}>{b.bankName} — {b.accountName} ({symbol} {fmt(b.balance)})</option>)}
                  </select>
                </div>
              )}

              <div><label className="label">Note</label><input value={purchaseForm.note} onChange={(e) => setPurchaseForm({ ...purchaseForm, note: e.target.value })} /></div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setPurchaseModal(null)} disabled={submittingPurchase} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={submittingPurchase} className="btn-primary flex-1">
                  {submittingPurchase ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : 'Save Purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-xl font-bold mb-1">Pay Supplier</h3>
            <p className="text-xs text-gray-400 mb-4">{paymentModal.name} — Payable: {symbol} {fmt(paymentModal.payable)}</p>
            <form onSubmit={savePayment} className="space-y-3">
              <div><label className="label">Amount ({symbol}) *</label><input type="number" min="0" step="0.01" autoFocus required value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} /></div>
              <div>
                <label className="label">Pay From</label>
                <select value={paymentForm.bankAccountId} onChange={(e) => setPaymentForm({ ...paymentForm, bankAccountId: e.target.value })}>
                  <option value="">Cash (no bank)</option>
                  {bankAccounts.map((b) => <option key={b._id} value={b._id}>{b.bankName} — {b.accountName}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setPaymentModal(null)} disabled={submittingPayment} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={submittingPayment} className="btn-primary flex-1">{submittingPayment ? 'Saving…' : 'Pay'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History modal with delete */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">{historyModal.name}</h3>
                <p className="text-xs text-gray-400">Purchase History</p>
              </div>
              <button onClick={() => setHistoryModal(null)} className="btn-icon btn-icon-sm"><X className="w-5 h-5" /></button>
            </div>
            {purchases.length === 0 ? (
              <p className="text-center py-8 text-gray-500">No purchases yet</p>
            ) : (
              <table className="w-full">
                <thead className="bg-navy-900/60">
                  <tr><th className="table-head">Purchase</th><th className="table-head">Date</th><th className="table-head text-right">Total</th><th className="table-head text-right">Paid</th><th className="table-head text-right">Due</th><th className="table-head text-right">Actions</th></tr>
                </thead>
                <tbody>
                  {purchases.map((p) => (
                    <tr key={p._id} className="border-t border-navy-700/50">
                      <td className="table-cell font-mono text-xs text-electric-400">{p.purchaseNo}</td>
                      <td className="table-cell text-xs">{new Date(p.date).toLocaleDateString()}</td>
                      <td className="table-cell text-right">{symbol} {fmt(p.total)}</td>
                      <td className="table-cell text-right text-emerald-400">{symbol} {fmt(p.paidAmount)}</td>
                      <td className="table-cell text-right text-yellow-400">{p.balanceDue > 0 ? `${symbol} ${fmt(p.balanceDue)}` : '—'}</td>
                      <td className="table-cell text-right">
                        <button
                          onClick={() => deletePurchase(p)}
                          disabled={deletingPurchase === p._id}
                          className="btn-icon btn-icon-sm text-red-400 disabled:opacity-50"
                          title="Delete purchase (reverses stock, bank, journal)"
                        >
                          {deletingPurchase === p._id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        </button>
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
