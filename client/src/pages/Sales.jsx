import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import toast from 'react-hot-toast';
import {
  Search,
  ReceiptText,
  Eye,
  RotateCcw,
  Calendar,
  Filter,
} from 'lucide-react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Sales() {
  const [sales, setSales] = useState([]);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({ currencySymbol: 'KSh' });
  const [refunding, setRefunding] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (from) params.from = new Date(from).toISOString();
      if (to) params.to = new Date(to + 'T23:59:59').toISOString();
      const [s, st] = await Promise.all([api.get('/sales', { params }), api.get('/settings')]);
      setSales(s.data);
      setSettings(st.data);
    } catch {
      toast.error('Failed to load sales');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [search, from, to]);

  const refund = async (sale) => {
    if (!confirm(`Refund sale ${sale.invoiceNo}? Stock will be restored.`)) return;
    setRefunding(sale._id);
    try {
      await api.post(`/sales/${sale._id}/refund`);
      toast.success('Sale refunded');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Refund failed');
    } finally {
      setRefunding(null);
    }
  };

  const symbol = settings.currencySymbol || 'KSh';

  const total = sales.filter((s) => s.status !== 'refunded').reduce((a, b) => a + b.grandTotal, 0);

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h2 className="page-title">Sales History</h2>
        <p className="text-gray-400 text-sm mt-1">Search invoices, view transactions, reprint and refund</p>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              className="w-full pl-10"
              placeholder="Search invoice or customer…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="date"
              className="w-full pl-10"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="date"
              className="w-full pl-10"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
        </div>
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-navy-700">
          <p className="text-sm text-gray-400 flex items-center gap-2">
            <Filter className="w-4 h-4" /> {sales.length} sale(s)
          </p>
          <p className="text-sm font-bold">
            Total: <span className="text-electric-400">{symbol} {fmt(total)}</span>
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="py-16 flex justify-center">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="bg-navy-900/60">
                <tr>
                  <th className="table-head">Invoice</th>
                  <th className="table-head">Date</th>
                  <th className="table-head">Customer</th>
                  <th className="table-head">Method</th>
                  <th className="table-head text-right">Total</th>
                  <th className="table-head text-right">Due</th>
                  <th className="table-head text-center">Status</th>
                  <th className="table-head text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-12 text-gray-500">
                      <ReceiptText className="w-12 h-12 mx-auto mb-3 opacity-30" />
                      No sales found
                    </td>
                  </tr>
                ) : (
                  sales.map((s) => (
                    <tr key={s._id} className="border-t border-navy-700/50 hover:bg-navy-700/20">
                      <td className="table-cell font-mono text-electric-400">{s.invoiceNo}</td>
                      <td className="table-cell text-xs">
                        {new Date(s.createdAt).toLocaleString()}
                      </td>
                      <td className="table-cell">{s.customerName}</td>
                      <td className="table-cell capitalize">{s.paymentMethod}</td>
                      <td className="table-cell text-right font-semibold">
                        {symbol} {fmt(s.grandTotal)}
                      </td>
                      <td className="table-cell text-right">
                        {s.balanceDue > 0 ? (
                          <span className="text-yellow-400">
                            {symbol} {fmt(s.balanceDue)}
                          </span>
                        ) : (
                          <span className="text-gray-500">—</span>
                        )}
                      </td>
                      <td className="table-cell text-center">
                        <span
                          className={`badge ${
                            s.status === 'completed'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : s.status === 'refunded'
                              ? 'bg-red-500/20 text-red-300'
                              : 'bg-yellow-500/20 text-yellow-300'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="table-cell text-right">
                        <div className="flex justify-end gap-1">
                          <Link
                            to={`/receipt/${s._id}`}
                            className="p-2 rounded-lg hover:bg-navy-700 text-electric-400"
                            title="View receipt"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          {s.status !== 'refunded' && (
                            <button
                              onClick={() => refund(s)}
                              disabled={refunding === s._id}
                              className="p-2 rounded-lg hover:bg-red-500/20 text-red-400 disabled:opacity-50"
                              title="Refund"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
