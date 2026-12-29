import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import {
  Plus, Search, Edit3, Trash2, Package, X, Barcode as BarcodeIcon,
  RefreshCw, FolderOpen, FolderPlus, MoreVertical,
} from 'lucide-react';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const generateEAN13 = () => {
  const first = Math.floor(Math.random() * 8) + 2;
  let digits = String(first);
  for (let i = 0; i < 11; i++) digits += Math.floor(Math.random() * 10);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
  const check = (10 - (sum % 10)) % 10;
  return digits + check;
};

const emptyForm = {
  name: '', sku: '', barcode: '', category: '', type: 'general',
  purchasePrice: '', sellingPrice: '', stock: '', lowStockAlert: 5,
  sizes: '', colors: '', warranty: '', serialNumber: '',
};

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({ currencySymbol: 'Rs.' });

  // ✅ Category management
  const [catModal, setCatModal] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', description: '' });
  const [editingCatId, setEditingCatId] = useState(null);
  const [catSaving, setCatSaving] = useState(false);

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
    } catch { toast.error('Failed to load products'); }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return products;
    const q = search.toLowerCase();
    return products.filter((p) =>
      p.name.toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.barcode || '').toLowerCase().includes(q) ||
      (p.serialNumber || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  /* ===== Product CRUD ===== */

  const openNew = () => {
    setEditingId(null);
    setForm({ ...emptyForm, barcode: generateEAN13() });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name || '', sku: p.sku || '', barcode: p.barcode || '',
      category: p.category?._id || '', type: p.type || 'general',
      purchasePrice: p.purchasePrice ?? '', sellingPrice: p.sellingPrice ?? '',
      stock: p.stock ?? '', lowStockAlert: p.lowStockAlert ?? 5,
      sizes: (p.sizes || []).join(', '), colors: (p.colors || []).join(', '),
      warranty: p.warranty || '', serialNumber: p.serialNumber || '',
    });
    setModalOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name required');
    if (!form.sellingPrice) return toast.error('Selling price required');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(), sku: form.sku.trim(),
        barcode: form.barcode.trim() || generateEAN13(),
        category: form.category || null, type: form.type,
        purchasePrice: Number(form.purchasePrice) || 0, sellingPrice: Number(form.sellingPrice),
        stock: Number(form.stock) || 0, lowStockAlert: Number(form.lowStockAlert) || 5,
        sizes: form.sizes.split(',').map((s) => s.trim()).filter(Boolean),
        colors: form.colors.split(',').map((s) => s.trim()).filter(Boolean),
        warranty: form.warranty, serialNumber: form.serialNumber,
      };
      if (editingId) { await api.put(`/products/${editingId}`, payload); toast.success('Product updated'); }
      else { await api.post('/products', payload); toast.success('Product added'); }
      setModalOpen(false);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to save'); }
    finally { setSaving(false); }
  };

  const remove = async (p) => {
    if (!confirm(`Delete "${p.name}"?`)) return;
    try { await api.delete(`/products/${p._id}`); toast.success('Product archived'); load(); }
    catch { toast.error('Delete failed'); }
  };

  /* ===== Category CRUD ===== */

  const openCatModal = (cat = null) => {
    if (cat) {
      setEditingCatId(cat._id);
      setCatForm({ name: cat.name || '', description: cat.description || '' });
    } else {
      setEditingCatId(null);
      setCatForm({ name: '', description: '' });
    }
    setCatModal(true);
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    if (!catForm.name.trim()) return toast.error('Category name required');
    setCatSaving(true);
    try {
      if (editingCatId) {
        await api.put(`/categories/${editingCatId}`, catForm);
        toast.success('Category updated');
      } else {
        await api.post('/categories', catForm);
        toast.success('Category added');
      }
      setCatModal(false);
      setCatForm({ name: '', description: '' });
      setEditingCatId(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setCatSaving(false); }
  };

  const deleteCategory = async (cat) => {
    if (!confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await api.delete(`/categories/${cat._id}`);
      toast.success('Category deleted');
      load();
    } catch { toast.error('Delete failed'); }
  };

  const symbol = settings.currencySymbol || 'Rs.';

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Products</h2>
          <p className="text-gray-400 text-sm mt-1">Manage inventory, barcodes, and product catalog</p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          {/* ✅ Categories button */}
          <button onClick={() => openCatModal()} className="btn-secondary">
            <FolderPlus className="w-4 h-4" /> Categories
            {categories.length > 0 && (
              <span className="badge bg-electric-500/20 text-electric-400 ml-1">{categories.length}</span>
            )}
          </button>
          <button onClick={openNew} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>

      <div className="card p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input className="w-full pl-10" placeholder="Search by name, SKU, barcode, serial…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px]">
            <thead className="bg-navy-900/60">
              <tr>
                <th className="table-head">Product</th>
                <th className="table-head">Barcode</th>
                <th className="table-head">Category</th>
                <th className="table-head text-right">Cost</th>
                <th className="table-head text-right">Price</th>
                <th className="table-head text-right">Stock</th>
                <th className="table-head text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan="7" className="text-center py-12 text-gray-500"><Package className="w-12 h-12 mx-auto mb-3 opacity-30" />No products found</td></tr>
              ) : filtered.map((p) => (
                <tr key={p._id} className="border-t border-navy-700/50 hover:bg-navy-700/20">
                  <td className="table-cell">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{p.name}</p>
                      {p.sku && <p className="text-xs text-gray-500">SKU: {p.sku}</p>}
                    </div>
                  </td>
                  <td className="table-cell">
                    {p.barcode ? <span className="font-mono text-xs text-electric-400">{p.barcode}</span> : <span className="text-xs text-gray-500">—</span>}
                  </td>
                  <td className="table-cell">{p.category?.name || '—'}</td>
                  <td className="table-cell text-right">{symbol} {fmt(p.purchasePrice)}</td>
                  <td className="table-cell text-right font-semibold text-electric-400">{symbol} {fmt(p.sellingPrice)}</td>
                  <td className="table-cell text-right">
                    <span className={`badge ${p.stock <= 0 ? 'bg-red-500/20 text-red-300' : p.stock <= p.lowStockAlert ? 'bg-yellow-500/20 text-yellow-300' : 'bg-emerald-500/20 text-emerald-300'}`}>{p.stock}</span>
                  </td>
                  <td className="table-cell text-right">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => openEdit(p)} className="btn-icon btn-icon-sm text-electric-400"><Edit3 className="w-4 h-4" /></button>
                      <button onClick={() => remove(p)} className="btn-icon btn-icon-sm text-red-400"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-2xl max-h-[92vh] overflow-y-auto animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">{editingId ? 'Edit Product' : 'Add Product'}</h3>
              <button onClick={() => setModalOpen(false)} className="btn-icon btn-icon-sm"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={save} className="space-y-4">
              <div className="p-4 rounded-xl bg-navy-900/60 border border-electric-500/30">
                <label className="label flex items-center gap-2"><BarcodeIcon className="w-4 h-4 text-electric-400" /> Barcode (EAN-13)</label>
                <div className="flex gap-2">
                  <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} placeholder="Scan or auto-generate" className="flex-1 font-mono" />
                  <button type="button" onClick={() => setForm({ ...form, barcode: generateEAN13() })} className="btn-secondary"><RefreshCw className="w-4 h-4" /> Generate</button>
                </div>
                <p className="text-xs text-gray-500 mt-1">Scan with barcode scanner or click Generate for a new EAN-13 code</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><label className="label">Product Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. NIMNEX T-Shirt" /></div>
                <div><label className="label">SKU</label><input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="e.g. TS-001" /></div>

                {/* ✅ Category dropdown with "No categories" hint + Add button */}
                <div>
                  <label className="label flex items-center justify-between">
                    <span>Category</span>
                    <button type="button" onClick={() => openCatModal()} className="text-xs text-electric-400 hover:text-electric-300 font-semibold flex items-center gap-1">
                      <Plus className="w-3 h-3" /> Add Category
                    </button>
                  </label>
                  {categories.length === 0 ? (
                    <div className="p-3 rounded-xl bg-yellow-500/10 border border-yellow-500/30">
                      <p className="text-xs text-yellow-400 mb-2">No categories yet. Create one first:</p>
                      <button type="button" onClick={() => openCatModal()} className="btn-primary btn-sm w-full">
                        <FolderPlus className="w-3 h-3" /> Create Category
                      </button>
                    </div>
                  ) : (
                    <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                      <option value="">— None —</option>
                      {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                    </select>
                  )}
                </div>

                <div>
                  <label className="label">Product Type</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                    <option value="general">General</option>
                    <option value="clothing">Clothing</option>
                    <option value="tech">Tech</option>
                  </select>
                </div>

                <div><label className="label">Purchase Price ({symbol})</label><input type="number" min="0" step="0.01" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} /></div>
                <div><label className="label">Selling Price ({symbol}) *</label><input type="number" min="0" step="0.01" required value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} /></div>
                <div><label className="label">Stock</label><input type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
                <div><label className="label">Low Stock Alert</label><input type="number" min="0" value={form.lowStockAlert} onChange={(e) => setForm({ ...form, lowStockAlert: e.target.value })} /></div>
              </div>

              {form.type === 'clothing' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div><label className="label">Sizes (comma separated)</label><input value={form.sizes} onChange={(e) => setForm({ ...form, sizes: e.target.value })} placeholder="S, M, L, XL" /></div>
                  <div><label className="label">Colors (comma separated)</label><input value={form.colors} onChange={(e) => setForm({ ...form, colors: e.target.value })} placeholder="Red, Blue, Black" /></div>
                </div>
              )}

              {form.type === 'tech' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div><label className="label">Warranty</label><input value={form.warranty} onChange={(e) => setForm({ ...form, warranty: e.target.value })} placeholder="e.g. 1 year" /></div>
                  <div><label className="label">Serial Number</label><input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} placeholder="e.g. SN-123456" /></div>
                </div>
              )}

              <div className="flex gap-3 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : editingId ? 'Update Product' : 'Add Product'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ✅ Category Management Modal */}
      {catModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-md max-h-[90vh] overflow-y-auto animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-electric-400" /> Categories
              </h3>
              <button onClick={() => { setCatModal(false); setEditingCatId(null); setCatForm({ name: '', description: '' }); }} className="btn-icon btn-icon-sm"><X className="w-5 h-5" /></button>
            </div>

            {/* Add/Edit category form */}
            <form onSubmit={saveCategory} className="space-y-3 mb-5 p-4 rounded-xl bg-navy-900/60 border border-electric-500/30">
              <div>
                <label className="label">{editingCatId ? 'Edit Category' : 'New Category'}</label>
                <input
                  required
                  autoFocus
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  placeholder="e.g. T-Shirts, Shoes, Electronics"
                />
              </div>
              <div>
                <label className="label">Description (optional)</label>
                <input
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  placeholder="Short description"
                />
              </div>
              <div className="flex gap-2">
                {editingCatId && (
                  <button type="button" onClick={() => { setEditingCatId(null); setCatForm({ name: '', description: '' }); }} className="btn-secondary flex-1">Cancel Edit</button>
                )}
                <button type="submit" disabled={catSaving} className="btn-primary flex-1">
                  {catSaving ? 'Saving…' : editingCatId ? 'Update Category' : 'Add Category'}
                </button>
              </div>
            </form>

            {/* Categories list */}
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold mb-2">
                Existing Categories ({categories.length})
              </p>
              {categories.length === 0 ? (
                <div className="text-center py-8 text-gray-500 text-sm">
                  <FolderOpen className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  No categories yet
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {categories.map((c) => (
                    <div key={c._id} className="flex items-center justify-between p-3 rounded-xl bg-navy-900/60 border border-navy-700">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm truncate">{c.name}</p>
                        {c.description && <p className="text-xs text-gray-500 truncate">{c.description}</p>}
                      </div>
                      <div className="flex gap-1 ml-2">
                        <button
                          onClick={() => openCatModal(c)}
                          className="btn-icon btn-icon-sm text-electric-400"
                          title="Edit"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteCategory(c)}
                          className="btn-icon btn-icon-sm text-red-400"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
