import { useState, useEffect, useRef } from 'react';
import { Outlet, Link } from 'react-router-dom';
import Sidebar from './Sidebar';
import ThemeSwitcher from './ThemeSwitcher';
import { Menu, Bell, AlertTriangle, CreditCard, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [symbol, setSymbol] = useState('Rs.');
  const notifRef = useRef(null);
  const { user } = useAuth();

  const loadNotifications = async () => {
    if (document.hidden) return;
    try {
      const [dash, custs, settings] = await Promise.all([
        api.get('/reports/dashboard'),
        api.get('/customers'),
        api.get('/settings'),
      ]);
      setSymbol(settings.data.currencySymbol || 'Rs.');

      const list = [];
      // Low stock alerts
      for (const p of dash.data.lowStock || []) {
        list.push({
          type: 'stock',
          title: 'Low Stock Alert',
          message: `${p.name} — only ${p.stock} left`,
          link: '/products',
        });
      }
      // Customer credit alerts
      for (const c of (custs.data || []).filter((x) => x.outstandingBalance > 0)) {
        list.push({
          type: 'credit',
          title: 'Customer Credit Due',
          message: `${c.name} owes ${symbol} ${fmt(c.outstandingBalance)}`,
          link: '/customers',
        });
      }
      setNotifs(list);
    } catch (err) {
      console.error('Notifications failed', err);
    }
  };

  useEffect(() => {
    loadNotifications();
    // 3 min polling (mobile battery friendly)
    const interval = setInterval(loadNotifications, 180000);
    return () => clearInterval(interval);
  }, []);

  // Refresh when tab becomes visible again
  useEffect(() => {
    const handler = () => {
      if (!document.hidden) loadNotifications();
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, []);

  // Close notifications on outside click
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="min-h-screen flex bg-navy-900">
      <Sidebar open={open} onClose={() => setOpen(false)} />

      {/* ✅ FIX: lg:ml-64 matches Sidebar w-64 (256px) — no overlap */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">
        {/* Header — fixed 56px height */}
        <header className="sticky top-0 z-30 bg-navy-900/95 backdrop-blur-lg border-b border-navy-700/60 h-14">
          <div className="flex items-center justify-between px-4 md:px-6 h-full">
            {/* Left: menu button + brand */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setOpen(true)}
                className="lg:hidden p-2 rounded-lg hover:bg-navy-700 text-gray-300"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-sm md:text-base font-bold tracking-wide leading-tight">
                  <span className="text-electric-400">NIMNEX</span> BRAND POS
                </h1>
                <p className="text-xs text-gray-500 hidden sm:block leading-tight">
                  Retail Management Dashboard
                </p>
              </div>
            </div>

            {/* Right: theme + notifications + profile */}
            <div className="flex items-center gap-2">
              <ThemeSwitcher />

              {/* Notification bell */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setNotifOpen((v) => !v)}
                  className="p-2 rounded-lg hover:bg-navy-700 text-gray-300 relative"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {notifs.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1 animate-pulse">
                      {notifs.length > 9 ? '9+' : notifs.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto bg-navy-800 border border-navy-600 rounded-2xl shadow-2xl z-50 animate-slide-up">
                    <div className="flex items-center justify-between p-4 border-b border-navy-700 sticky top-0 bg-navy-800">
                      <h3 className="font-bold text-sm">Notifications</h3>
                      <button
                        onClick={() => setNotifOpen(false)}
                        className="p-1 hover:bg-navy-700 rounded"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {notifs.length === 0 ? (
                      <div className="p-8 text-center text-gray-500 text-sm">
                        <Bell className="w-10 h-10 mx-auto mb-2 opacity-30" />
                        All caught up!
                      </div>
                    ) : (
                      <div className="divide-y divide-navy-700">
                        {notifs.map((n, idx) => (
                          <Link
                            key={idx}
                            to={n.link}
                            onClick={() => setNotifOpen(false)}
                            className="flex items-start gap-3 p-3 hover:bg-navy-700/50 transition"
                          >
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                n.type === 'stock'
                                  ? 'bg-yellow-500/20 text-yellow-400'
                                  : 'bg-red-500/20 text-red-400'
                              }`}
                            >
                              {n.type === 'stock' ? (
                                <AlertTriangle className="w-4 h-4" />
                              ) : (
                                <CreditCard className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold">{n.title}</p>
                              <p className="text-xs text-gray-400 mt-0.5">{n.message}</p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* User profile */}
              <div className="flex items-center gap-2 pl-3 border-l border-navy-700">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-electric-500 to-electric-700 flex items-center justify-center font-bold text-sm">
                  {user?.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="hidden sm:block">
                  <p className="text-sm font-semibold leading-tight">{user?.name}</p>
                  <p className="text-xs text-gray-500 capitalize leading-tight">
                    {user?.role}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* ✅ FIX: main padding — desktop md:px-6 md:py-6, mobile p-0 */}
        <main className="flex-1 p-0 md:px-6 md:py-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
