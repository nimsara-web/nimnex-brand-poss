import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Package,
  X,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const emptyForm = {
  name: '',
  sku: '',
  category: '',
  type: 'general',
  purchasePrice: '',
  sellingPrice: '',
  stock: '',
  lowStockAlert: 5,
  sizes: '',
  colors: '',
  warranty: '',
  serialNumber: '',
  imageUrl: '',
  imageBase64: '',
};

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({ currencySymbol: 'KSh' });

  const load = async () => {
    try {
      const [p, c, s] = await Promise.all([
        api.get('/products'),
        api.get('/categories'),
        api.get('/settings'),
      ]);
      setProducts(p.data);
      setCategories(c.data);
      setSettings(s.data);
    } catch {
      toast.error('Failed to load products');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return products;
    const q = search.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.serialNumber || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name || '',
      sku: p.sku || '',
      category: p.category?._id || '',
      type: p.type || 'general',
      purchasePrice: p.purchasePrice ?? '',
      sellingPrice: p.sellingPrice ?? '',
      stock: p.stock ?? '',
      lowStockAlert: p.lowStockAlert ?? 5,
      sizes: (p.sizes || []).join(', '),
      colors: (p.colors || []).join(', '),
      warranty: p.warranty || '',
      serialNumber: p.serialNumber || '',
      imageUrl: p.imageUrl || '',
      imageBase64: p.imageBase64 || '',
    });
    setModalOpen(true);
  };

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      toast.error('Image too large. Max 1MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, imageBase64: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name required');
    if (!form.sellingPrice) return toast.error('Selling price required');

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        category: form.category || null,
        type: form.type,
        purchasePrice: Number(form.purchasePrice) || 0,
        sellingPrice: Number(form.sellingPrice),
        stock: Number(form.stock) || 0,
        lowStockAlert: Number(form.lowStockAlert) || 5,
        sizes: form.sizes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        colors: form.colors
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        warranty: form.warranty,
        serialNumber: form.serialNumber,
        imageUrl: form.imageUrl,
        imageBase64: form.imageBase64,
      };

      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
        toast.success('Product updated');
      } else {
        await api.post('/products', payload);
        toast.success('Product added');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p) => {
    if (!confirm(`Delete "${p.name}"?`)) return;
    try {
      await api.delete(`/products/${p._id}`);
      toast.success('Product archived');
      load();
    } catch {
      toast.error('Delete failed');
    }
  };

  const symbol = settings.currencySymbol || 'KSh';

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Products</h2>
          <p className="text-gray-400 text-sm mt-1">Manage inventory and product catalog</p>
        </div>
        <button onClick={openNew} className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      <div className="card p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            className="w-full pl-10"
            placeholder="Search by name, SKU, serial number…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="bg-navy-900/60">
              <tr>
                <th className="table-head">Product</th>
                <th className="table-head">Category</th>
                <th className="table-head text-right">Cost</th>
                <th className="table-head text-right">Price</th>
                <th className="table-head text-right">Stock</th>
                <th className="table-head text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-12 text-gray-500">
                    <Package className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    No products found
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p._id} className="border-t border-navy-700/50 hover:bg-navy-700/20">
                    <td className="table-cell">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-navy-900 overflow-hidden flex items-center justify-center shrink-0">
                          {p.imageUrl || p.imageBase64 ? (
                            <img
                              src={p.imageUrl || p.imageBase64}
                              alt={p.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-navy-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{p.name}</p>
                          {p.sku && <p className="text-xs text-gray-500">SKU: {p.sku}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="table-cell">{p.category?.name || '—'}</td>
                    <td className="table-cell text-right">
                      {symbol} {fmt(p.purchasePrice)}
                    </td>
                    <td className="table-cell text-right font-semibold text-electric-400">
                      {symbol} {fmt(p.sellingPrice)}
                    </td>
                    <td className="table-cell text-right">
                      <span
                        className={`badge ${
                          p.stock <= 0
                            ? 'bg-red-500/20 text-red-300'
                            : p.stock <= p.lowStockAlert
                            ? 'bg-yellow-500/20 text-yellow-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {p.stock}
                      </span>
                    </td>
                    <td className="table-cell text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => openEdit(p)}
                          className="p-2 rounded-lg hover:bg-navy-700 text-electric-400"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => remove(p)}
                          className="p-2 rounded-lg hover:bg-red-500/20 text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-2xl max-h-[92vh] overflow-y-auto animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">{editingId ? 'Edit Product' : 'Add Product'}</h3>
              <button onClick={() => setModalOpen(false)} className="p-1 hover:bg-navy-700 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={save} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Product Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Blue T-Shirt"
                  />
                </div>
                <div>
                  <label className="label">SKU</label>
                  <input
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="e.g. TS-BL-001"
                  />
                </div>
                <div>
                  <label className="label">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    <option value="">None</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Product Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    <option value="general">General</option>
                    <option value="clothing">Clothing</option>
                    <option value="tech">Tech</option>
                  </select>
                </div>
                <div>
                  <label className="label">Purchase Price ({symbol})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.purchasePrice}
                    onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Selling Price ({symbol}) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.sellingPrice}
                    onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Low Stock Alert</label>
                  <input
                    type="number"
                    min="0"
                    value={form.lowStockAlert}
                    onChange={(e) => setForm({ ...form, lowStockAlert: e.target.value })}
                  />
                </div>
              </div>

              {form.type === 'clothing' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="label">Sizes (comma separated)</label>
                    <input
                      value={form.sizes}
                      onChange={(e) => setForm({ ...form, sizes: e.target.value })}
                      placeholder="S, M, L, XL"
                    />
                  </div>
                  <div>
                    <label className="label">Colors (comma separated)</label>
                    <input
                      value={form.colors}
                      onChange={(e) => setForm({ ...form, colors: e.target.value })}
                      placeholder="Red, Blue, Black"
                    />
                  </div>
                </div>
              )}

              {form.type === 'tech' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="label">Warranty</label>
                    <input
                      value={form.warranty}
                      onChange={(e) => setForm({ ...form, warranty: e.target.value })}
                      placeholder="e.g. 1 year"
                    />
                  </div>
                  <div>
                    <label className="label">Serial Number</label>
                    <input
                      value={form.serialNumber}
                      onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                      placeholder="e.g. SN-123456"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-navy-700">
                <label className="label">Product Image</label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <input
                      value={form.imageUrl}
                      onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                      placeholder="Image URL (https://…)"
                    />
                  </div>
                  <label className="btn-secondary cursor-pointer">
                    <Upload className="w-4 h-4" /> Upload
                    <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
                  </label>
                </div>
                {(form.imageUrl || form.imageBase64) && (
                  <div className="mt-3 relative inline-block">
                    <img
                      src={form.imageUrl || form.imageBase64}
                      alt="Preview"
                      className="h-24 rounded-lg border border-navy-600"
                    />
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, imageUrl: '', imageBase64: '' })}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? 'Saving…' : editingId ? 'Update Product' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
