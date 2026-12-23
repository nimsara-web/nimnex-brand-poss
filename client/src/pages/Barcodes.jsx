import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import JsBarcode from 'jsbarcode';
import { Search, Printer, Barcode as BarcodeIcon, Package } from 'lucide-react';

export default function Barcodes() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]);
  const printRef = useRef(null);

  const load = async () => {
    try {
      const res = await api.get('/products');
      setProducts(res.data);
    } catch { toast.error('Failed to load products'); }
  };

  useEffect(() => { load(); }, []);

  const filtered = products.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return p.name.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q);
  });

  const toggle = (id) => {
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const selectAll = () => setSelected(filtered.map((p) => p._id));
  const clearAll = () => setSelected([]);

  const printLabels = () => {
    if (selected.length === 0) return toast.error('Select products first');
    const toPrint = products.filter((p) => selected.includes(p._id) && p.barcode);
    if (toPrint.length === 0) return toast.error('Selected products have no barcode');

    const win = window.open('', '_blank', 'width=900,height=800');
    if (!win) return toast.error('Popup blocked');

    const html = toPrint.map((p) => `
      <div class="label">
        <div class="name">${p.name}</div>
        <div class="price">${p.sellingPrice.toFixed(2)}</div>
        <svg class="barcode" data-code="${p.barcode}"></svg>
        <div class="code">${p.barcode}</div>
      </div>
    `).join('');

    win.document.write(`
      <html><head><title>Barcode Labels</title>
      <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"></script>
      <style>
        * { box-sizing: border-box; }
        body { margin: 0; padding: 8mm; font-family: Arial, sans-serif; background: #fff; }
        .sheet { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
        .label {
          border: 1px solid #000; border-radius: 4px; padding: 3mm; text-align: center;
          page-break-inside: avoid; break-inside: avoid;
        }
        .name { font-size: 9pt; font-weight: 700; margin-bottom: 1mm; line-height: 1.2; max-height: 3em; overflow: hidden; }
        .price { font-size: 10pt; font-weight: 700; margin-bottom: 1mm; }
        .barcode { width: 100%; height: 15mm; }
        .code { font-size: 7pt; font-family: monospace; margin-top: 1mm; letter-spacing: 1px; }
        @media print { @page { margin: 6mm; size: auto; } }
      </style></head>
      <body>
        <div class="sheet">${html}</div>
        <script>
          document.querySelectorAll('.barcode').forEach((svg) => {
            JsBarcode(svg, svg.dataset.code, { format: 'EAN13', displayValue: false, height: 50, margin: 0 });
          });
          setTimeout(() => { window.focus(); window.print(); }, 400);
        </script>
      </body></html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Barcode Labels</h2>
          <p className="text-gray-400 text-sm mt-1">Print barcode stickers for your products</p>
        </div>
        <button onClick={printLabels} disabled={selected.length === 0} className="btn-primary self-start sm:self-auto">
          <Printer className="w-4 h-4" /> Print ({selected.length})
        </button>
      </div>

      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input className="w-full pl-10" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button onClick={selectAll} className="btn-secondary">Select All</button>
          <button onClick={clearAll} className="btn-secondary">Clear</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((p) => (
          <div
            key={p._id}
            onClick={() => toggle(p._id)}
            className={`card p-4 cursor-pointer transition-all ${selected.includes(p._id) ? 'border-electric-500 shadow-glow' : 'hover:border-electric-500/40'}`}
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-start gap-2 min-w-0">
                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 mt-0.5 ${selected.includes(p._id) ? 'bg-electric-500 border-electric-500' : 'border-gray-600'}`}>
                  {selected.includes(p._id) && <span className="text-xs text-white">✓</span>}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{p.name}</p>
                  {p.sku && <p className="text-xs text-gray-500">SKU: {p.sku}</p>}
                </div>
              </div>
              <BarcodeIcon className="w-5 h-5 text-electric-400 shrink-0" />
            </div>
            {p.barcode ? (
              <div className="p-2 rounded-lg bg-white text-center">
                <BarcodePreview code={p.barcode} />
                <p className="font-mono text-[10px] text-black mt-1">{p.barcode}</p>
              </div>
            ) : (
              <p className="text-xs text-yellow-400 text-center p-2">No barcode — edit product to generate</p>
            )}
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="card p-12 text-center text-gray-500">
          <Package className="w-12 h-12 mx-auto mb-3 opacity-30" />
          No products found
        </div>
      )}
    </div>
  );
}

function BarcodePreview({ code }) {
  const svgRef = useRef(null);
  useEffect(() => {
    if (svgRef.current && code) {
      try {
        JsBarcode(svgRef.current, code, { format: 'EAN13', displayValue: false, height: 40, margin: 4, width: 2 });
      } catch (err) {
        // ignore invalid EAN13 (non-13-digit codes)
      }
    }
  }, [code]);
  return <svg ref={svgRef} className="w-full" />;
}
