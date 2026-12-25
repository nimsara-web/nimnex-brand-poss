import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Wallet,
  Package,
  ArrowUpRight,
  AlertTriangle,
  Receipt,
  Landmark,
  Plus,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const statCard = (icon, label, value, sub, color) => (
  <div className="card p-5 animate-slide-up transition-all duration-300">
    <div className="flex items-start justify-between mb-3">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>
        {icon}
      </div>
    </div>
    <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">{label}</p>
    <p className="text-2xl font-bold mt-1">{value}</p>
    {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
  </div>
);

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [symbol, setSymbol] = useState('Rs.');

  const load = async () => {
    setLoading(true);
    try {
      const [dash, settings] = await Promise.all([
        api.get('/reports/dashboard'),
        api.get('/settings'),
      ]);
      setData(dash.data);
      setSymbol(settings.data.currencySymbol || 'Rs.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header + New Bill */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="page-title">Dashboard</h2>
          <p className="text-gray-400 text-sm mt-1">Live overview of your store performance</p>
        </div>

        {/* ✅ Premium New Bill Button */}
        <Link
          to="/pos"
          className="new-bill-btn group self-start sm:self-auto"
        >
          <span className="shine" />
          <span className="icon-wrap">
            <Plus className="w-4 h-4" />
          </span>
          <span className="relative">New Bill</span>
          <Sparkles className="sparkle w-4 h-4" />
        </Link>
      </div>

      {/* Financial Balance Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          className="card p-6 border-electric-500/30"
          style={{
            background:
              'linear-gradient(135deg, var(--accent-glow) 0%, transparent 60%)',
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs uppercase tracking-wider text-gray-300 font-semibold">
              Total Assets
            </p>
            <DollarSign className="w-5 h-5 text-electric-400" />
          </div>
          <p className="text-3xl font-bold text-electric-400">
            {symbol} {fmt(data.totalAssets || 0)}
          </p>
          <p className="text-xs text-gray-400 mt-2">Cash + Bank combined</p>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
              Cash Balance
            </p>
            <Wallet className="w-5 h-5 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-emerald-400">
            {symbol} {fmt(data.cashBalance || 0)}
          </p>
          <Link
            to="/expenses"
            className="text-xs text-electric-400 hover:text-electric-300 mt-2 inline-block font-semibold"
          >
            Cashbook →
          </Link>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
              Bank Balance
            </p>
            <Landmark className="w-5 h-5 text-purple-400" />
          </div>
          <p className="text-2xl font-bold text-purple-400">
            {symbol} {fmt(data.bankBalance || 0)}
          </p>
          <Link
            to="/bank"
            className="text-xs text-electric-400 hover:text-electric-300 mt-2 inline-block font-semibold"
          >
            Bank Accounts →
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCard(
          <DollarSign className="w-5 h-5 text-white" />,
          "Today's Sales",
          `${symbol} ${fmt(data.dailySales)}`,
          `${data.counts.todayTransactions} transactions`,
          'bg-gradient-to-br from-electric-500 to-electric-700 shadow-glow'
        )}
        {statCard(
          <TrendingUp className="w-5 h-5 text-white" />,
          'Monthly Sales',
          `${symbol} ${fmt(data.monthlySales)}`,
          `${data.counts.monthTransactions} transactions`,
          'bg-gradient-to-br from-emerald-500 to-emerald-700'
        )}
        {statCard(
          <TrendingDown className="w-5 h-5 text-white" />,
          'Monthly Profit',
          `${symbol} ${fmt(data.profit)}`,
          `Expenses: ${symbol} ${fmt(data.monthlyExpenses)}`,
          data.profit >= 0
            ? 'bg-gradient-to-br from-green-500 to-green-700'
            : 'bg-gradient-to-br from-red-500 to-red-700'
        )}
        {statCard(
          <Wallet className="w-5 h-5 text-white" />,
          'Cash Balance',
          `${symbol} ${fmt(data.cashBalance)}`,
          'All-time cash in hand',
          'bg-gradient-to-br from-purple-500 to-purple-700'
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Sales */}
        <div className="card p-6 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Receipt className="w-5 h-5 text-electric-400" /> Recent Sales
            </h3>
            <Link
              to="/sales"
              className="text-sm text-electric-400 hover:text-electric-300 flex items-center gap-1 font-semibold"
            >
              View all <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
          {data.recentSales.length === 0 ? (
            <p className="text-gray-500 text-sm py-8 text-center">No sales yet.</p>
          ) : (
            <div className="overflow-x-auto -mx-6">
              <table className="w-full min-w-[520px]">
                <thead>
                  <tr className="border-b border-navy-700">
                    <th className="table-head">Invoice</th>
                    <th className="table-head">Customer</th>
                    <th className="table-head">Method</th>
                    <th className="table-head text-right">Total</th>
                    <th className="table-head text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentSales.map((s) => (
                    <tr
                      key={s._id}
                      className="border-b border-navy-700/50 hover:bg-navy-700/30 transition"
                    >
                      <td className="table-cell font-mono text-electric-400">
                        <Link to={`/receipt/${s._id}`} className="hover:underline">
                          {s.invoiceNo}
                        </Link>
                      </td>
                      <td className="table-cell">{s.customerName}</td>
                      <td className="table-cell capitalize">{s.paymentMethod}</td>
                      <td className="table-cell text-right font-semibold">
                        {symbol} {fmt(s.grandTotal)}
                      </td>
                      <td className="table-cell text-right">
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Low Stock */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-yellow-400" /> Low Stock
            </h3>
            <Link
              to="/products"
              className="text-sm text-electric-400 hover:text-electric-300 font-semibold"
            >
              Manage
            </Link>
          </div>
          {data.lowStock.length === 0 ? (
            <div className="text-center py-8">
              <Package className="w-12 h-12 text-emerald-500 mx-auto mb-3 opacity-50" />
              <p className="text-gray-500 text-sm">All products well stocked</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {data.lowStock.map((p) => (
                <li
                  key={p._id}
                  className="flex items-center justify-between p-3 rounded-xl bg-navy-900/60 border border-navy-700"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{p.name}</p>
                    <p className="text-xs text-gray-500">Alert at {p.lowStockAlert}</p>
                  </div>
                  <span
                    className={`badge ${
                      p.stock === 0
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-yellow-500/20 text-yellow-300'
                    }`}
                  >
                    {p.stock} left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
