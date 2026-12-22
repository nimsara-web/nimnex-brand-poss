import { useEffect, useState } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  FileText,
  Download,
  Calendar,
  TrendingUp,
  Package,
  DollarSign,
  BarChart3,
} from 'lucide-react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export default function Reports() {
  const [tab, setTab] = useState('sales'); // sales | expenses | stock
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(todayStr());
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState({ currencySymbol: 'KSh', businessName: 'NIMNEX BRAND POS' });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = { from: new Date(from).toISOString(), to: new Date(`${to}T23:59:59`).toISOString() };
      const endpoint = tab === 'stock' ? '/reports/stock' : `/reports/${tab}`;
      const [r, st] = await Promise.all([
        api.get(endpoint, { params }),
        api.get('/settings'),
      ]);
      setData(r.data);
      setSettings(st.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [tab, from, to]);

  const symbol = settings.currencySymbol || 'KSh';

  const exportCSV = () => {
    if (!data) return;
    let rows = [];
    let filename = `${tab}-report-${from}-to-${to}.csv`;

    if (tab === 'sales') {
      rows.push(['Invoice', 'Date', 'Customer', 'Method', 'Subtotal', 'Discount', 'Total', 'Paid', 'Due', 'Status']);
      data.sales.forEach((s) => {
        rows.push([
          s.invoiceNo,
          new Date(s.createdAt).toLocaleString(),
          s.customerName,
          s.paymentMethod,
          s.subtotal.toFixed(2),
          s.discountAmount.toFixed(2),
          s.grandTotal.toFixed(2),
          s.paidAmount.toFixed(2),
          s.balanceDue.toFixed(2),
          s.status,
        ]);
      });
      rows.push([]);
      rows.push(['SUMMARY']);
      rows.push(['Total Sales', data.totalSales.toFixed(2)]);
      rows.push(['Total Paid', data.totalPaid.toFixed(2)]);
      rows.push(['Total Due', data.totalDue.toFixed(2)]);
      rows.push(['Revenue', data.revenue.toFixed(2)]);
      rows.push(['COGS', data.cogs.toFixed(2)]);
      rows.push(['Gross Profit', data.grossProfit.toFixed(2)]);
      rows.push(['Transactions', data.count]);
    } else if (tab === 'expenses') {
      rows.push(['Date', 'Title', 'Category', 'Note', 'Amount']);
      data.expenses.forEach((e) => {
        rows.push([new Date(e.date).toLocaleDateString(), e.title, e.category, e.note || '', e.amount.toFixed(2)]);
      });
      rows.push([]);
      rows.push(['Total', '', '', '', data.total.toFixed(2)]);
    } else if (tab === 'stock') {
      rows.push(['Product', 'SKU', 'Category', 'Stock', 'Purchase Price', 'Selling Price', 'Stock Value (Cost)', 'Stock Value (Retail)']);
      data.products.forEach((p) => {
        rows.push([
          p.name,
          p.sku || '',
          p.category?.name || '',
          p.stock,
          (p.purchasePrice || 0).toFixed(2),
          p.sellingPrice.toFixed(2),
          ((p.purchasePrice || 0) * p.stock).toFixed(2),
          (p.sellingPrice * p.stock).toFixed(2),
        ]);
      });
      rows.push([]);
      rows.push(['SUMMARY']);
      rows.push(['Total Units', data.totalUnits]);
      rows.push(['Total Cost Value', data.totalCostValue.toFixed(2)]);
      rows.push(['Total Retail Value', data.totalRetailValue.toFixed(2)]);
    }

    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    toast.success('CSV downloaded');
  };

  const exportPDF = () => {
    if (!data) return;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(settings.businessName || 'NIMNEX BRAND POS', pageWidth / 2, 15, { align: 'center' });

    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${tab.toUpperCase()} REPORT: ${from} to ${to}`,
      pageWidth / 2,
      22,
      { align: 'center' }
    );

    let y = 30;

    if (tab === 'sales') {
      autoTable(doc, {
        startY: y,
        head: [['Invoice', 'Date', 'Customer', 'Method', 'Total', 'Paid', 'Due', 'Status']],
        body: data.sales.map((s) => [
          s.invoiceNo,
          new Date(s.createdAt).toLocaleDateString(),
          s.customerName,
          s.paymentMethod,
          fmt(s.grandTotal),
          fmt(s.paidAmount),
          fmt(s.balanceDue),
          s.status,
        ]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [30, 64, 175] },
      });
      y = doc.lastAutoTable.finalY + 10;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('SUMMARY', 14, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.text(`Total Sales: ${symbol} ${fmt(data.totalSales)}`, 14, y);
      y += 5;
      doc.text(`Total Paid: ${symbol} ${fmt(data.totalPaid)}`, 14, y);
      y += 5;
      doc.text(`Total Due: ${symbol} ${fmt(data.totalDue)}`, 14, y);
      y += 5;
      doc.text(`Revenue: ${symbol} ${fmt(data.revenue)}`, 14, y);
      y += 5;
      doc.text(`COGS: ${symbol} ${fmt(data.cogs)}`, 14, y);
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.text(`Gross Profit: ${symbol} ${fmt(data.grossProfit)}`, 14, y);
      y += 5;
      doc.text(`Transactions: ${data.count}`, 14, y);
    } else if (tab === 'expenses') {
      autoTable(doc, {
        startY: y,
        head: [['Date', 'Title', 'Category', 'Note', 'Amount']],
        body: data.expenses.map((e) => [
          new Date(e.date).toLocaleDateString(),
          e.title,
          e.category,
          e.note || '',
          fmt(e.amount),
        ]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [220, 38, 38] },
      });
      y = doc.lastAutoTable.finalY + 8;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(`Total Expenses: ${symbol} ${fmt(data.total)}`, pageWidth - 14, y, {
        align: 'right',
      });
    } else if (tab === 'stock') {
      autoTable(doc, {
        startY: y,
        head: [['Product', 'SKU', 'Category', 'Stock', 'Cost', 'Price', 'Cost Value', 'Retail Value']],
        body: data.products.map((p) => [
          p.name,
          p.sku || '',
          p.category?.name || '',
          p.stock,
          fmt(p.purchasePrice || 0),
          fmt(p.sellingPrice),
          fmt((p.purchasePrice || 0) * p.stock),
          fmt(p.sellingPrice * p.stock),
        ]),
        styles: { fontSize: 7 },
        headStyles: { fillColor: [16, 185, 129] },
      });
      y = doc.lastAutoTable.finalY + 8;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`Total Units: ${data.totalUnits}`, 14, y);
      y += 6;
      doc.text(`Total Cost Value: ${symbol} ${fmt(data.totalCostValue)}`, 14, y);
      y += 6;
      doc.text(`Total Retail Value: ${symbol} ${fmt(data.totalRetailValue)}`, 14, y);
    }

    doc.save(`${tab}-report-${from}-to-${to}.pdf`);
    toast.success('PDF downloaded');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Reports</h2>
          <p className="text-gray-400 text-sm mt-1">Business analytics and exports</p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button onClick={exportCSV} className="btn-secondary">
            <Download className="w-4 h-4" /> CSV
          </button>
          <button onClick={exportPDF} className="btn-primary">
            <FileText className="w-4 h-4" /> PDF
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-navy-800 p-1 rounded-xl border border-navy-600 w-fit flex-wrap">
        {[
          { v: 'sales', l: 'Sales', icon: TrendingUp },
          { v: 'expenses', l: 'Expenses', icon: DollarSign },
          { v: 'stock', l: 'Stock', icon: Package },
        ].map(({ v, l, icon: Icon }) => (
          <button
            key={v}
            onClick={() => setTab(v)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
              tab === v ? 'bg-electric-500 text-white shadow-glow' : 'text-gray-400 hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" /> {l}
          </button>
        ))}
      </div>

      {/* Date range */}
      {tab !== 'stock' && (
        <div className="card p-4 flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          <Calendar className="w-4 h-4 text-gray-400" />
          <div className="flex items-center gap-2 flex-1">
            <label className="text-xs text-gray-400">From</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="!py-1.5" />
          </div>
          <div className="flex items-center gap-2 flex-1">
            <label className="text-xs text-gray-400">To</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="!py-1.5" />
          </div>
        </div>
      )}

      {loading || !data ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" />
        </div>
      ) : tab === 'sales' ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { l: 'Total Sales', v: data.totalSales, c: 'text-electric-400' },
              { l: 'Revenue', v: data.revenue, c: 'text-white' },
              { l: 'COGS', v: data.cogs, c: 'text-yellow-400' },
              { l: 'Gross Profit', v: data.grossProfit, c: 'text-emerald-400' },
            ].map(({ l, v, c }) => (
              <div key={l} className="card p-5">
                <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">{l}</p>
                <p className={`text-xl font-bold mt-1 ${c}`}>
                  {symbol} {fmt(v)}
                </p>
              </div>
            ))}
          </div>

          <div className="card overflow-hidden">
            <div className="p-4 border-b border-navy-700">
              <h3 className="font-bold">
                <BarChart3 className="w-4 h-4 inline mr-2" /> Sales ({data.count})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className="bg-navy-900/60">
                  <tr>
                    <th className="table-head">Invoice</th>
                    <th className="table-head">Date</th>
                    <th className="table-head">Customer</th>
                    <th className="table-head">Method</th>
                    <th className="table-head text-right">Total</th>
                    <th className="table-head text-right">Paid</th>
                    <th className="table-head text-right">Due</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sales.map((s) => (
                    <tr key={s._id} className="border-t border-navy-700/50">
                      <td className="table-cell font-mono text-electric-400 text-xs">{s.invoiceNo}</td>
                      <td className="table-cell text-xs">{new Date(s.createdAt).toLocaleDateString()}</td>
                      <td className="table-cell">{s.customerName}</td>
                      <td className="table-cell capitalize">{s.paymentMethod}</td>
                      <td className="table-cell text-right">{symbol} {fmt(s.grandTotal)}</td>
                      <td className="table-cell text-right text-emerald-400">{symbol} {fmt(s.paidAmount)}</td>
                      <td className="table-cell text-right text-yellow-400">
                        {s.balanceDue > 0 ? `${symbol} ${fmt(s.balanceDue)}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : tab === 'expenses' ? (
        <>
          <div className="card p-5">
            <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
              Total Expenses
            </p>
            <p className="text-2xl font-bold mt-1 text-red-400">
              {symbol} {fmt(data.total)}
            </p>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="bg-navy-900/60">
                  <tr>
                    <th className="table-head">Date</th>
                    <th className="table-head">Title</th>
                    <th className="table-head">Category</th>
                    <th className="table-head">Note</th>
                    <th className="table-head text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.expenses.map((e) => (
                    <tr key={e._id} className="border-t border-navy-700/50">
                      <td className="table-cell text-xs">{new Date(e.date).toLocaleDateString()}</td>
                      <td className="table-cell font-semibold">{e.title}</td>
                      <td className="table-cell">{e.category}</td>
                      <td className="table-cell text-gray-400 text-xs">{e.note || '—'}</td>
                      <td className="table-cell text-right text-red-400 font-bold">
                        {symbol} {fmt(e.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="card p-5">
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Total Units</p>
              <p className="text-xl font-bold mt-1">{data.totalUnits}</p>
            </div>
            <div className="card p-5">
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Cost Value</p>
              <p className="text-xl font-bold mt-1 text-yellow-400">
                {symbol} {fmt(data.totalCostValue)}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Retail Value</p>
              <p className="text-xl font-bold mt-1 text-emerald-400">
                {symbol} {fmt(data.totalRetailValue)}
              </p>
            </div>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className="bg-navy-900/60">
                  <tr>
                    <th className="table-head">Product</th>
                    <th className="table-head">SKU</th>
                    <th className="table-head">Category</th>
                    <th className="table-head text-right">Stock</th>
                    <th className="table-head text-right">Cost</th>
                    <th className="table-head text-right">Price</th>
                    <th className="table-head text-right">Cost Value</th>
                    <th className="table-head text-right">Retail Value</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((p) => (
                    <tr key={p._id} className="border-t border-navy-700/50">
                      <td className="table-cell font-semibold">{p.name}</td>
                      <td className="table-cell text-xs font-mono">{p.sku || '—'}</td>
                      <td className="table-cell">{p.category?.name || '—'}</td>
                      <td className="table-cell text-right">{p.stock}</td>
                      <td className="table-cell text-right">{fmt(p.purchasePrice || 0)}</td>
                      <td className="table-cell text-right">{fmt(p.sellingPrice)}</td>
                      <td className="table-cell text-right text-yellow-400">
                        {fmt((p.purchasePrice || 0) * p.stock)}
                      </td>
                      <td className="table-cell text-right text-emerald-400">
                        {fmt(p.sellingPrice * p.stock)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
