import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Search, Plus, Minus, Trash2, ShoppingCart, User, Percent,
  Banknote, CreditCard, Landmark, Receipt, X, Camera, Scan,
  Sparkles, FileText,
} from 'lucide-react';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const beep = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 1200;
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {}
};

export default function POS() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cart, setCart] = useState([]);
  const [settings, setSettings] = useState({ currencySymbol: 'Rs.' });

  const [mobileTab, setMobileTab] = useState('products');

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [discountType, setDiscountType] = useState('none');
  const [discountValue, setDiscountValue] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [bankAccountId, setBankAccountId] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const html5QrRef = useRef(null);
  const barcodeInputRef = useRef(null);
  const searchRef = useRef(null);

  const loadData = async () => {
    try {
      const [p, c, cust, s, bank] = await Promise.all([
        api.get('/products'), api.get('/categories'), api.get('/customers'),
        api.get('/settings'), api.get('/bank'),
      ]);
      setProducts(p.data);
      setCategories(c.data);
      setCustomers(cust.data);
      setSettings(s.data);
      setBankAccounts(bank.data.accounts || []);
    } catch { toast.error('Failed to load data'); }
  };

  useEffect(() => { loadData(); searchRef.current?.focus(); }, []);

  useEffect(() => {
    let buffer = '';
    let lastTime = Date.now();
    const handler = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (document.activeElement === barcodeInputRef.current) return;
        return;
      }
      const now = Date.now();
      if (now - lastTime > 100) buffer = '';
      lastTime = now;
      if (e.key === 'Enter') {
        if (buffer.length >= 4) { handleBarcodeScan(buffer); buffer = ''; e.preventDefault(); }
      } else if (e.key.length === 1) { buffer += e.key; }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (!scannerOpen) {
      if (html5QrRef.current) {
        html5QrRef.current.stop().then(() => html5QrRef.current?.clear()).catch(() => {});
        html5QrRef.current = null;
      }
      return;
    }
    const startScanner = async () => {
      try {
        const scanner = new Html5Qrcode('barcode-camera');
        html5QrRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 150 } },
          (decodedText) => {
            handleBarcodeScan(decodedText);
            scanner.stop().then(() => scanner.clear()).catch(() => {});
            html5QrRef.current = null;
            setScannerOpen(false);
          },
          () => {}
        );
      } catch { toast.error('Camera access failed'); setScannerOpen(false); }
    };
    setTimeout(startScanner, 200);
    return () => {
      if (html5QrRef.current) {
        html5QrRef.current.stop().then(() => html5QrRef.current?.clear()).catch(() => {});
        html5QrRef.current = null;
      }
    };
  }, [scannerOpen]);

  const handleBarcodeScan = async (code) => {
    const trimmed = String(code).trim();
    if (!trimmed) return;
    const local = products.find((p) => p.barcode === trimmed || p.sku === trimmed || p.serialNumber === trimmed);
    if (local) { addToCart(local); beep(); toast.success(`Added: ${local.name}`, { duration: 1500 }); return; }
    try {
      const res = await api.get(`/products/barcode/${encodeURIComponent(trimmed)}`);
      const prod = res.data;
      setProducts((prev) => (prev.find((p) => p._id === prod._id) ? prev : [prod, ...prev]));
      addToCart(prod); beep(); toast.success(`Added: ${prod.name}`, { duration: 1500 });
    } catch { toast.error(`No product found: ${trimmed}`, { duration: 2000 }); }
  };

  const filtered = useMemo(() => {
    let list = products;
    if (categoryFilter) list = list.filter((p) => p.category?._id === categoryFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.serialNumber || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, search, categoryFilter]);

  const addToCart = (product) => {
    if (product.stock <= 0) { toast.error(`${product.name} out of stock`); return; }
    setCart((prev) => {
      const existing = prev.find((i) => i.product === product._id);
      if (existing) {
        if (existing.quantity + 1 > product.stock) { toast.error(`Only ${product.stock} in stock`); return prev; }
        return prev.map((i) => (i.product === product._id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [{
        product: product._id, name: product.name, sku: product.sku, barcode: product.barcode,
        price: product.sellingPrice, purchasePrice: product.purchasePrice, quantity: 1, stock: product.stock,
        type: product.type, sizes: product.sizes || [], colors: product.colors || [],
        warranty: product.warranty || '', serialNumber: product.serialNumber || '',
        size: product.sizes?.[0] || '', color: product.colors?.[0] || '',
      }, ...prev];
    });
  };

  const updateQty = (productId, delta) => {
    setCart((prev) => prev.map((i) => {
      if (i.product !== productId) return i;
      const next = i.quantity + delta;
      if (next > i.stock) { toast.error(`Only ${i.stock} in stock`); return i; }
      return { ...i, quantity: next };
    }).filter((i) => i.quantity > 0));
  };

  const removeItem = (productId) => setCart((prev) => prev.filter((i) => i.product !== productId));
  const updateItemField = (productId, field, value) =>
    setCart((prev) => prev.map((i) => (i.product === productId ? { ...i, [field]: value } : i)));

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
    if (cart.length === 0) { toast.error('Cart is empty'); return; }
    setPaidAmount(String(grandTotal));
    setCheckoutOpen(true);
  };

  const checkout = async () => {
    if (paymentMethod === 'credit' && !customerId) { toast.error('Select a customer'); return; }
    if (paymentMethod === 'bank' && !bankAccountId) { toast.error('Select a bank account'); return; }
    if (paymentMethod !== 'credit' && paid <= 0) { toast.error('Enter paid amount'); return; }
    setSubmitting(true);
    try {
      const res = await api.post('/sales', {
        items: cart.map((i) => ({
          product: i.product, quantity: i.quantity, price: i.price,
          size: i.size, color: i.color, warranty: i.warranty, serialNumber: i.serialNumber,
        })),
        discountType, discountValue: Number(discountValue) || 0,
        paymentMethod, paidAmount: paymentMethod === 'credit' ? 0 : paid,
        customerId: customerId || null, customerName: customerName || 'Walk-in Customer',
        bankAccountId: paymentMethod === 'bank' ? bankAccountId : null, note,
      });
      beep(); toast.success(`Sale ${res.data.invoiceNo} completed!`);
      setCart([]); setCheckoutOpen(false); setDiscountType('none'); setDiscountValue(0);
      setPaidAmount(''); setCustomerId(''); setCustomerName(''); setBankAccountId(''); setNote('');
      setMobileTab('products'); loadData();
      navigate(`/receipt/${res.data._id}`);
    } catch (err) { toast.error(err.response?.data?.message || 'Checkout failed'); }
    finally { setSubmitting(false); }
  };

  const symbol = settings.currencySymbol || 'Rs.';
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  // ===== NEW BILL HEADER =====
  const newBillHeader = (
    <div className="flex items-center justify-between px-4 lg:px-0 pt-4 pb-1">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-glow"
          style={{ background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)' }}>
          <FileText className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight flex items-center gap-2">
            New Bill
            <Sparkles className="w-4 h-4 text-electric-400 animate-pulse" />
          </h2>
          <p className="text-xs text-gray-500">Add items, scan barcode or search</p>
        </div>
      </div>
      {cartCount > 0 && (
        <button
          onClick={() => setCart([])}
          className="text-xs text-red-400 hover:text-red-300 font-semibold px-3 py-1.5 rounded-lg hover:bg-red-500/10 transition"
        >
          Clear cart
        </button>
      )}
    </div>
  );

  // ===== Products section =====
  const productsSection = (
    <div className="space-y-3 px-4 lg:px-0">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input ref={searchRef} className="w-full pl-10" placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button onClick={() => setScannerOpen(true)} className="btn-primary px-3"><Camera className="w-4 h-4" /></button>
      </div>

      <div className="card p-2.5 flex items-center gap-2">
        <Scan className="w-5 h-5 text-electric-400 shrink-0" />
        <input ref={barcodeInputRef} className="flex-1 !bg-navy-900 !border-0 text-sm" placeholder="Scan barcode or type + Enter" value={barcodeInput}
          onChange={(e) => setBarcodeInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && barcodeInput.trim()) { handleBarcodeScan(barcodeInput.trim()); setBarcodeInput(''); }
          }}
        />
      </div>

      <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-full">
        <option value="">All Categories</option>
        {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
      </select>

      {filtered.length === 0 ? (
        <div className="card p-12 text-center text-gray-500">No products found</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
          {filtered.map((p) => (
            <button key={p._id} onClick={() => addToCart(p)} disabled={p.stock <= 0}
              className="card p-3 text-left hover:border-electric-500/60 hover:shadow-glow transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed">
              <p className="font-semibold text-xs sm:text-sm line-clamp-2 min-h-[2.2rem]">{p.name}</p>
              {p.sku && <p className="text-[10px] text-gray-500 mt-1">SKU: {p.sku}</p>}
              {p.barcode && <p className="text-[9px] text-gray-600 font-mono truncate">{p.barcode}</p>}
              <div className="flex items-center justify-between mt-2">
                <p className="text-electric-400 font-bold text-xs sm:text-sm">{symbol} {fmt(p.sellingPrice)}</p>
                <span className={`badge text-[9px] ${p.stock <= 0 ? 'bg-red-500/20 text-red-300' : p.stock <= p.lowStockAlert ? 'bg-yellow-500/20 text-yellow-300' : 'bg-emerald-500/20 text-emerald-300'}`}>{p.stock}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  // ===== Cart items =====
  const cartItemsList = (
    <div className="space-y-2">
      {cart.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Cart is empty</p>
          <p className="text-xs mt-1">Click products or scan barcode</p>
        </div>
      ) : (
        cart.map((item, idx) => (
          <div key={item.product} className={`p-3 rounded-xl bg-navy-900/60 border ${idx === 0 ? 'border-electric-500/50' : 'border-navy-700'}`}>
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm truncate">{item.name}</p>
                <p className="text-xs text-gray-500">{symbol} {fmt(item.price)} each</p>
              </div>
              <button onClick={() => removeItem(item.product)} className="text-red-400 hover:text-red-300 p-1"><Trash2 className="w-4 h-4" /></button>
            </div>

            {(item.sizes.length > 0 || item.colors.length > 0) && (
              <div className="flex gap-2 mb-2">
                {item.sizes.length > 0 && (
                  <select value={item.size} onChange={(e) => updateItemField(item.product, 'size', e.target.value)} className="text-xs py-1 px-2 flex-1">
                    {item.sizes.map((s) => <option key={s} value={s}>Size: {s}</option>)}
                  </select>
                )}
                {item.colors.length > 0 && (
                  <select value={item.color} onChange={(e) => updateItemField(item.product, 'color', e.target.value)} className="text-xs py-1 px-2 flex-1">
                    {item.colors.map((c) => <option key={c} value={c}>Color: {c}</option>)}
                  </select>
                )}
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button onClick={() => updateQty(item.product, -1)} className="w-8 h-8 rounded-lg bg-navy-700 hover:bg-navy-600 flex items-center justify-center"><Minus className="w-3 h-3" /></button>
                <span className="w-9 text-center text-sm font-semibold">{item.quantity}</span>
                <button onClick={() => updateQty(item.product, 1)} className="w-8 h-8 rounded-lg bg-navy-700 hover:bg-navy-600 flex items-center justify-center"><Plus className="w-3 h-3" /></button>
              </div>
              <p className="font-bold text-sm text-electric-400">{symbol} {fmt(item.price * item.quantity)}</p>
            </div>
          </div>
        ))
      )}
    </div>
  );

  // ===== MOBILE LAYOUT =====
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    return (
      <div className="lg:hidden flex flex-col" style={{ height: 'calc(100dvh - 56px)' }}>
        {newBillHeader}

        <div className="shrink-0 px-4 pt-1 pb-2">
          <div className="flex bg-navy-800 rounded-xl p-1 border border-navy-600">
            <button onClick={() => setMobileTab('products')} className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${mobileTab === 'products' ? 'bg-electric-500 text-white shadow-glow' : 'text-gray-400'}`}>Products</button>
            <button onClick={() => setMobileTab('cart')} className={`flex-1 py-2 rounded-lg text-sm font-semibold transition flex items-center justify-center gap-2 ${mobileTab === 'cart' ? 'bg-electric-500 text-white shadow-glow' : 'text-gray-400'}`}>
              Cart
              {cartCount > 0 && <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">{cartCount}</span>}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-4 min-h-0">
          {mobileTab === 'products' ? productsSection : cartItemsList}
        </div>

        {cart.length > 0 && (
          <div className="shrink-0 bg-navy-800/95 backdrop-blur-xl border-t border-navy-600 p-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
            <div className="flex items-center justify-between mb-2">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">Total</p>
                <p className="text-lg font-bold text-electric-400">{symbol} {fmt(subtotal)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-400">{cartCount} item(s)</p>
                {mobileTab === 'products' && <button onClick={() => setMobileTab('cart')} className="text-xs text-electric-400 font-semibold">View cart →</button>}
              </div>
            </div>
            <button onClick={openCheckout} className="btn-primary w-full text-base py-3"><Receipt className="w-5 h-5" /> Checkout — {symbol} {fmt(subtotal)}</button>
          </div>
        )}

        {scannerOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="card p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold flex items-center gap-2"><Camera className="w-5 h-5 text-electric-400" /> Scan Barcode</h3>
                <button onClick={() => setScannerOpen(false)} className="p-1 hover:bg-navy-700 rounded-lg"><X className="w-5 h-5" /></button>
              </div>
              <div id="barcode-camera" className="rounded-xl overflow-hidden bg-black" style={{ minHeight: 260 }} />
              <p className="text-xs text-gray-500 text-center mt-3">Hold barcode inside the frame</p>
            </div>
          </div>
        )}

        {checkoutOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center">
            <div className="card w-full max-h-[95vh] overflow-hidden rounded-b-none flex flex-col">
              <div className="flex items-center justify-between p-4 border-b border-navy-700 shrink-0">
                <div>
                  <h3 className="text-xl font-bold">Complete Sale</h3>
                  <p className="text-xs text-gray-400">{cartCount} item(s) — {symbol} {fmt(grandTotal)}</p>
                </div>
                <button onClick={() => setCheckoutOpen(false)} className="p-2 hover:bg-navy-700 rounded-lg"><X className="w-5 h-5" /></button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
                <div>
                  <label className="label"><User className="w-3.5 h-3.5 inline mr-1" /> Customer</label>
                  <select value={customerId} onChange={(e) => {
                    setCustomerId(e.target.value);
                    const c = customers.find((x) => x._id === e.target.value);
                    setCustomerName(c?.name || '');
                  }} className="w-full">
                    <option value="">Walk-in Customer</option>
                    {customers.map((c) => <option key={c._id} value={c._id}>{c.name} {c.phone ? `— ${c.phone}` : ''}</option>)}
                  </select>
                </div>

                <div>
                  <label className="label"><Percent className="w-3.5 h-3.5 inline mr-1" /> Discount</label>
                  <div className="flex gap-2">
                    <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="w-28">
                      <option value="none">None</option>
                      <option value="percent">%</option>
                      <option value="fixed">{symbol}</option>
                    </select>
                    <input type="number" min="0" disabled={discountType === 'none'} value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder="0" className="flex-1" />
                  </div>
                </div>

                <div>
                  <label className="label">Payment Method</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[{ v: 'cash', icon: Banknote, label: 'Cash' }, { v: 'card', icon: CreditCard, label: 'Card' }, { v: 'bank', icon: Landmark, label: 'Bank' }, { v: 'credit', icon: User, label: 'Credit' }].map(({ v, icon: Icon, label }) => (
                      <button key={v} type="button" onClick={() => setPaymentMethod(v)} className={`p-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition ${paymentMethod === v ? 'bg-electric-500 border-electric-500 text-white shadow-glow' : 'bg-navy-900 border-navy-700 text-gray-300'}`}>
                        <Icon className="w-4 h-4" />{label}
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'bank' && (
                  <div>
                    <label className="label">Bank Account</label>
                    {bankAccounts.length === 0 ? <p className="text-xs text-yellow-400 bg-yellow-500/10 p-3 rounded-lg">No bank accounts. Add in <b>Bank Accounts</b>.</p> : (
                      <select value={bankAccountId} onChange={(e) => setBankAccountId(e.target.value)} className="w-full">
                        <option value="">Select bank account…</option>
                        {bankAccounts.map((b) => <option key={b._id} value={b._id}>{b.bankName} — {b.accountName}</option>)}
                      </select>
                    )}
                  </div>
                )}

                <div className="p-3 rounded-xl bg-navy-900/60 border border-navy-700 space-y-1.5">
                  <div className="flex justify-between text-sm"><span className="text-gray-400">Subtotal</span><span>{symbol} {fmt(subtotal)}</span></div>
                  {discountAmount > 0 && <div className="flex justify-between text-sm text-yellow-400"><span>Discount</span><span>- {symbol} {fmt(discountAmount)}</span></div>}
                  <div className="flex justify-between text-lg font-bold border-t border-navy-700 pt-2"><span>Grand Total</span><span className="text-electric-400">{symbol} {fmt(grandTotal)}</span></div>
                </div>

                {paymentMethod !== 'credit' && (
                  <div>
                    <label className="label">Amount Paid</label>
                    <input type="number" min="0" step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full text-lg font-bold" />
                    {paid > grandTotal && <p className="text-sm text-emerald-400 mt-1">Change: {symbol} {fmt(change)}</p>}
                    {paid > 0 && paid < grandTotal && <p className="text-sm text-yellow-400 mt-1">Balance due: {symbol} {fmt(balanceDue)}</p>}
                  </div>
                )}

                <div>
                  <label className="label">Note (optional)</label>
                  <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Additional notes…" className="w-full" />
                </div>
              </div>

              <div className="p-4 border-t border-navy-700 bg-navy-800 shrink-0" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
                <button onClick={checkout} disabled={submitting} className="btn-primary w-full text-base py-3">
                  {submitting ? 'Processing…' : `Complete Sale — ${symbol} ${fmt(grandTotal)}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===== DESKTOP LAYOUT =====
  return (
    <div className="hidden lg:block animate-fade-in">
      {newBillHeader}
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-4">{productsSection}</div>
        <div className="card p-5 flex flex-col sticky top-24 h-[calc(100vh-8rem)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-electric-400" /> Cart
              {cartCount > 0 && <span className="badge bg-electric-500/20 text-electric-400">{cartCount}</span>}
            </h3>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto -mx-2 px-2">{cartItemsList}</div>
          {cart.length > 0 && (
            <div className="border-t border-navy-700 pt-4 mt-4 space-y-2 shrink-0">
              <div className="flex justify-between text-sm text-gray-400"><span>Subtotal</span><span>{symbol} {fmt(subtotal)}</span></div>
              <div className="flex justify-between text-lg font-bold"><span>Total</span><span className="text-electric-400">{symbol} {fmt(subtotal)}</span></div>
              <button onClick={openCheckout} className="btn-primary w-full mt-3"><Receipt className="w-4 h-4" /> Checkout</button>
            </div>
          )}
        </div>
      </div>

      {scannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="card p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold flex items-center gap-2"><Camera className="w-5 h-5 text-electric-400" /> Scan Barcode</h3>
              <button onClick={() => setScannerOpen(false)} className="p-1 hover:bg-navy-700 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <div id="barcode-camera" className="rounded-xl overflow-hidden bg-black" style={{ minHeight: 260 }} />
            <p className="text-xs text-gray-500 text-center mt-3">Hold barcode inside the frame</p>
          </div>
        </div>
      )}

      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center">
          <div className="card w-full max-w-lg max-h-[90vh] overflow-hidden rounded-2xl flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-navy-700 shrink-0">
              <div>
                <h3 className="text-xl font-bold">Complete Sale</h3>
                <p className="text-xs text-gray-400">{cartCount} item(s) — {symbol} {fmt(grandTotal)}</p>
              </div>
              <button onClick={() => setCheckoutOpen(false)} className="p-2 hover:bg-navy-700 rounded-lg"><X className="w-5 h-5" /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
              <div>
                <label className="label"><User className="w-3.5 h-3.5 inline mr-1" /> Customer</label>
                <select value={customerId} onChange={(e) => {
                  setCustomerId(e.target.value);
                  const c = customers.find((x) => x._id === e.target.value);
                  setCustomerName(c?.name || '');
                }} className="w-full">
                  <option value="">Walk-in Customer</option>
                  {customers.map((c) => <option key={c._id} value={c._id}>{c.name} {c.phone ? `— ${c.phone}` : ''}</option>)}
                </select>
              </div>

              <div>
                <label className="label"><Percent className="w-3.5 h-3.5 inline mr-1" /> Discount</label>
                <div className="flex gap-2">
                  <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="w-28">
                    <option value="none">None</option>
                    <option value="percent">%</option>
                    <option value="fixed">{symbol}</option>
                  </select>
                  <input type="number" min="0" disabled={discountType === 'none'} value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder="0" className="flex-1" />
                </div>
              </div>

              <div>
                <label className="label">Payment Method</label>
                <div className="grid grid-cols-4 gap-2">
                  {[{ v: 'cash', icon: Banknote, label: 'Cash' }, { v: 'card', icon: CreditCard, label: 'Card' }, { v: 'bank', icon: Landmark, label: 'Bank' }, { v: 'credit', icon: User, label: 'Credit' }].map(({ v, icon: Icon, label }) => (
                    <button key={v} type="button" onClick={() => setPaymentMethod(v)} className={`p-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition ${paymentMethod === v ? 'bg-electric-500 border-electric-500 text-white shadow-glow' : 'bg-navy-900 border-navy-700 text-gray-300'}`}>
                      <Icon className="w-4 h-4" />{label}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethod === 'bank' && (
                <div>
                  <label className="label">Bank Account</label>
                  {bankAccounts.length === 0 ? <p className="text-xs text-yellow-400 bg-yellow-500/10 p-3 rounded-lg">No bank accounts. Add in <b>Bank Accounts</b>.</p> : (
                    <select value={bankAccountId} onChange={(e) => setBankAccountId(e.target.value)} className="w-full">
                      <option value="">Select bank account…</option>
                      {bankAccounts.map((b) => <option key={b._id} value={b._id}>{b.bankName} — {b.accountName}</option>)}
                    </select>
                  )}
                </div>
              )}

              <div className="p-3 rounded-xl bg-navy-900/60 border border-navy-700 space-y-1.5">
                <div className="flex justify-between text-sm"><span className="text-gray-400">Subtotal</span><span>{symbol} {fmt(subtotal)}</span></div>
                {discountAmount > 0 && <div className="flex justify-between text-sm text-yellow-400"><span>Discount</span><span>- {symbol} {fmt(discountAmount)}</span></div>}
                <div className="flex justify-between text-lg font-bold border-t border-navy-700 pt-2"><span>Grand Total</span><span className="text-electric-400">{symbol} {fmt(grandTotal)}</span></div>
              </div>

              {paymentMethod !== 'credit' && (
                <div>
                  <label className="label">Amount Paid</label>
                  <input type="number" min="0" step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full text-lg font-bold" />
                  {paid > grandTotal && <p className="text-sm text-emerald-400 mt-1">Change: {symbol} {fmt(change)}</p>}
                  {paid > 0 && paid < grandTotal && <p className="text-sm text-yellow-400 mt-1">Balance due: {symbol} {fmt(balanceDue)}</p>}
                </div>
              )}

              <div>
                <label className="label">Note (optional)</label>
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Additional notes…" className="w-full" />
              </div>
            </div>

            <div className="p-4 border-t border-navy-700 bg-navy-800 shrink-0">
              <button onClick={checkout} disabled={submitting} className="btn-primary w-full text-base py-3">
                {submitting ? 'Processing…' : `Complete Sale — ${symbol} ${fmt(grandTotal)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
