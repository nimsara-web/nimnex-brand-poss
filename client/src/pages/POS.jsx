import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import toast from 'react-hot-toast';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  User,
  Percent,
  Banknote,
  CreditCard,
  Landmark,
  Receipt,
  X,
} from 'lucide-react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function POS() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cart, setCart] = useState([]);
  const [settings, setSettings] = useState({ currencySymbol: 'KSh' });

  // Checkout panel
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [discountType, setDiscountType] = useState('none');
  const [discountValue, setDiscountValue] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const searchRef = useRef(null);

  const loadData = async () => {
    try {
      const [p, c, cust, s] = await Promise.all([
        api.get('/products'),
        api.get('/categories'),
        api.get('/customers'),
        api.get('/settings'),
      ]);
      setProducts(p.data);
      setCategories(c.data);
      setCustomers(cust.data);
      setSettings(s.data);
    } catch (err) {
      toast.error('Failed to load data');
    }
  };

  useEffect(() => {
    loadData();
    searchRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    let list = products;
    if (categoryFilter) list = list.filter((p) => p.category?._id === categoryFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.serialNumber || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, search, categoryFilter]);

  const addToCart = (product) => {
    if (product.stock <= 0) {
      toast.error(`${product.name} is out of stock`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.product === product._id);
      if (existing) {
        if (existing.quantity + 1 > product.stock) {
          toast.error(`Only ${product.stock} in stock`);
          return prev;
        }
        return prev.map((i) =>
          i.product === product._id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          product: product._id,
          name: product.name,
          sku: product.sku,
          price: product.sellingPrice,
          purchasePrice: product.purchasePrice,
          quantity: 1,
          stock: product.stock,
          type: product.type,
          sizes: product.sizes || [],
          colors: product.colors || [],
          warranty: product.warranty || '',
          serialNumber: product.serialNumber || '',
          size: product.sizes?.[0] || '',
          color: product.colors?.[0] || '',
        },
      ];
    });
  };

  const updateQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.product !== productId) return i;
          const next = i.quantity + delta;
          if (next > i.stock) {
            toast.error(`Only ${i.stock} in stock`);
            return i;
          }
          return { ...i, quantity: next };
        })
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (productId) =>
    setCart((prev) => prev.filter((i) => i.product !== productId));

  const updateItemField = (productId, field, value) =>
    setCart((prev) =>
      prev.map((i) => (i.product === productId ? { ...i, [field]: value } : i))
    );

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  let discountAmount = 0;
  if (discountType === 'percent') discountAmount = (subtotal * Number(discountValue || 0)) / 100;
  else if (discountType === 'fixed') discountAmount = Number(discountValue || 0);
  discountAmount = Math.max(0, Math.min(discountAmount, subtotal));
  const grandTotal = subtotal - discountAmount;
  const paid = Number(paidAmount) || 0;
  const balanceDue = Math.max(0, grandTotal - paid);
  const change = Math.max(0, paid - grandTotal);

  const openCheckout = () => {
    if (cart.length === 0) {
      toast.error('Cart is empty');
      return;
    }
    setPaidAmount(String(grandTotal));
    setCheckoutOpen(true);
  };

  const checkout = async () => {
    if (paymentMethod === 'credit' && !customerId) {
      toast.error('Select a customer for credit sale');
      return;
    }
    if (paymentMethod !== 'credit' && paid <= 0) {
      toast.error('Enter a paid amount');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/sales', {
        items: cart.map((i) => ({
          product: i.product,
          quantity: i.quantity,
          price: i.price,
          size: i.size,
          color: i.color,
          warranty: i.warranty,
          serialNumber: i.serialNumber,
        })),
        discountType,
        discountValue: Number(discountValue) || 0,
        paymentMethod,
        paidAmount: paymentMethod === 'credit' ? 0 : paid,
        customerId: customerId || null,
        customerName: customerName || 'Walk-in Customer',
        note,
      });
      toast.success(`Sale ${res.data.invoiceNo} completed!`);
      setCart([]);
      setCheckoutOpen(false);
      setDiscountType('none');
      setDiscountValue(0);
      setPaidAmount('');
      setCustomerId('');
      setCustomerName('');
      setNote('');
      loadData();
      navigate(`/receipt/${res.data._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  const symbol = settings.currencySymbol || 'KSh';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 animate-fade-in">
      {/* Products */}
      <div className="xl:col-span-2 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              ref={searchRef}
              className="w-full pl-10"
              placeholder="Search products by name, SKU, serial…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="sm:w-48"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="card p-12 text-center text-gray-500">No products found</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filtered.map((p) => (
              <button
                key={p._id}
                onClick={() => addToCart(p)}
                disabled={p.stock <= 0}
                className="card p-3 text-left hover:border-electric-500/60 hover:shadow-glow transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed group"
              >
                <div className="aspect-square rounded-lg bg-navy-900 mb-2 overflow-hidden flex items-center justify-center">
                  {p.imageUrl || p.imageBase64 ? (
                    <img
                      src={p.imageUrl || p.imageBase64}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <ShoppingCart className="w-10 h-10 text-navy-600" />
                  )}
                </div>
                <p className="font-semibold text-sm line-clamp-2 min-h-[2.5rem]">{p.name}</p>
                <div className="flex items-center justify-between mt-2">
                  <p className="text-electric-400 font-bold text-sm">
                    {symbol} {fmt(p.sellingPrice)}
                  </p>
                  <span
                    className={`badge text-[10px] ${
                      p.stock <= 0
                        ? 'bg-red-500/20 text-red-300'
                        : p.stock <= p.lowStockAlert
                        ? 'bg-yellow-500/20 text-yellow-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {p.stock}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cart */}
      <div className="card p-5 flex flex-col xl:sticky xl:top-24 xl:h-[calc(100vh-8rem)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-electric-400" /> Cart
            {cart.length > 0 && (
              <span className="badge bg-electric-500/20 text-electric-400">
                {cart.reduce((s, i) => s + i.quantity, 0)}
              </span>
            )}
          </h3>
          {cart.length > 0 && (
            <button
              onClick={() => setCart([])}
              className="text-xs text-red-400 hover:text-red-300 font-semibold"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 -mx-2 px-2">
          {cart.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Cart is empty</p>
              <p className="text-xs mt-1">Click products to add them</p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.product} className="p-3 rounded-xl bg-navy-900/60 border border-navy-700">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{item.name}</p>
                    <p className="text-xs text-gray-500">
                      {symbol} {fmt(item.price)} each
                    </p>
                  </div>
                  <button
                    onClick={() => removeItem(item.product)}
                    className="text-red-400 hover:text-red-300 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {(item.sizes.length > 0 || item.colors.length > 0) && (
                  <div className="flex gap-2 mb-2">
                    {item.sizes.length > 0 && (
                      <select
                        value={item.size}
                        onChange={(e) => updateItemField(item.product, 'size', e.target.value)}
                        className="text-xs py-1 px-2 flex-1"
                      >
                        {item.sizes.map((s) => (
                          <option key={s} value={s}>
                            Size: {s}
                          </option>
                        ))}
                      </select>
                    )}
                    {item.colors.length > 0 && (
                      <select
                        value={item.color}
                        onChange={(e) => updateItemField(item.product, 'color', e.target.value)}
                        className="text-xs py-1 px-2 flex-1"
                      >
                        {item.colors.map((c) => (
                          <option key={c} value={c}>
                            Color: {c}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => updateQty(item.product, -1)}
                      className="w-7 h-7 rounded-lg bg-navy-700 hover:bg-navy-600 flex items-center justify-center"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                    <button
                      onClick={() => updateQty(item.product, 1)}
                      className="w-7 h-7 rounded-lg bg-navy-700 hover:bg-navy-600 flex items-center justify-center"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="font-bold text-sm text-electric-400">
                    {symbol} {fmt(item.price * item.quantity)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-navy-700 pt-4 mt-4 space-y-2">
            <div className="flex justify-between text-sm text-gray-400">
              <span>Subtotal</span>
              <span>{symbol} {fmt(subtotal)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold">
              <span>Total</span>
              <span className="text-electric-400">{symbol} {fmt(subtotal)}</span>
            </div>
            <button onClick={openCheckout} className="btn-primary w-full mt-3">
              <Receipt className="w-4 h-4" /> Checkout
            </button>
          </div>
        )}
      </div>

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">Complete Sale</h3>
              <button onClick={() => setCheckoutOpen(false)} className="p-1 hover:bg-navy-700 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer */}
            <div className="mb-4">
              <label className="label">
                <User className="w-3.5 h-3.5 inline mr-1" /> Customer
              </label>
              <select
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  const c = customers.find((x) => x._id === e.target.value);
                  setCustomerName(c?.name || '');
                }}
                className="w-full"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} {c.phone ? `— ${c.phone}` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Discount */}
            <div className="mb-4">
              <label className="label">
                <Percent className="w-3.5 h-3.5 inline mr-1" /> Discount
              </label>
              <div className="flex gap-2">
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value)}
                  className="w-32"
                >
                  <option value="none">None</option>
                  <option value="percent">Percent %</option>
                  <option value="fixed">Fixed {symbol}</option>
                </select>
                <input
                  type="number"
                  min="0"
                  disabled={discountType === 'none'}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                  className="flex-1"
                />
              </div>
            </div>

            {/* Payment method */}
            <div className="mb-4">
              <label className="label">Payment Method</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { v: 'cash', icon: Banknote, label: 'Cash' },
                  { v: 'card', icon: CreditCard, label: 'Card' },
                  { v: 'bank', icon: Landmark, label: 'Bank' },
                  { v: 'credit', icon: User, label: 'Credit' },
                ].map(({ v, icon: Icon, label }) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setPaymentMethod(v)}
                    className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition ${
                      paymentMethod === v
                        ? 'bg-electric-500 border-electric-500 text-white shadow-glow'
                        : 'bg-navy-900 border-navy-700 text-gray-300 hover:border-electric-500/50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Summary */}
            <div className="p-4 rounded-xl bg-navy-900/60 border border-navy-700 space-y-2 mb-4">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Subtotal</span>
                <span>{symbol} {fmt(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-sm text-yellow-400">
                  <span>Discount</span>
                  <span>- {symbol} {fmt(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold border-t border-navy-700 pt-2">
                <span>Grand Total</span>
                <span className="text-electric-400">{symbol} {fmt(grandTotal)}</span>
              </div>
            </div>

            {/* Paid amount */}
            {paymentMethod !== 'credit' && (
              <div className="mb-4">
                <label className="label">Amount Paid</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-full text-lg font-bold"
                />
                {paid > grandTotal && (
                  <p className="text-sm text-emerald-400 mt-1">
                    Change: {symbol} {fmt(change)}
                  </p>
                )}
                {paid > 0 && paid < grandTotal && (
                  <p className="text-sm text-yellow-400 mt-1">
                    Balance due: {symbol} {fmt(balanceDue)}
                  </p>
                )}
              </div>
            )}

            {/* Note */}
            <div className="mb-4">
              <label className="label">Note (optional)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Additional notes…"
                className="w-full"
              />
            </div>

            <button
              onClick={checkout}
              disabled={submitting}
              className="btn-primary w-full text-base py-3"
            >
              {submitting ? 'Processing…' : `Complete Sale — ${symbol} ${fmt(grandTotal)}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
