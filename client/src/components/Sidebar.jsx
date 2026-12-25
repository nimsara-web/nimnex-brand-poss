import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Receipt,
  Users,
  Wallet,
  BarChart3,
  Settings as SettingsIcon,
  LogOut,
  X,
  Sparkles,
  Landmark,
  Truck,
  BookOpen,
  Barcode,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const allLinks = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, adminOnly: false },
  { to: '/pos', label: 'Point of Sale', icon: ShoppingCart, adminOnly: false },
  { to: '/products', label: 'Products', icon: Package, adminOnly: false },
  { to: '/barcodes', label: 'Barcodes', icon: Barcode, adminOnly: false },
  { to: '/sales', label: 'Sales History', icon: Receipt, adminOnly: false },
  { to: '/customers', label: 'Customers', icon: Users, adminOnly: false },
  { to: '/suppliers', label: 'Suppliers', icon: Truck, adminOnly: false },
  { to: '/expenses', label: 'Expenses & Cashbook', icon: Wallet, adminOnly: false },
  { to: '/bank', label: 'Bank Accounts', icon: Landmark, adminOnly: false },
  { to: '/journal', label: 'Journal', icon: BookOpen, adminOnly: true },
  { to: '/reports', label: 'Reports', icon: BarChart3, adminOnly: true },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, adminOnly: true },
];

export default function Sidebar({ open, onClose }) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const links = allLinks.filter((l) => !l.adminOnly || isAdmin);

  const handleLogout = () => {
    logout();
    toast.success('Logged out');
    navigate('/login');
  };

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden animate-fade-in"
        />
      )}

      {/* ✅ FIX: w-64 (256px) — matches Layout lg:ml-64 */}
      <aside
        className={`fixed top-0 left-0 h-full w-64 bg-navy-800/95 backdrop-blur-xl border-r border-navy-600/60 z-50 transform transition-transform duration-300 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand header */}
        <div className="flex items-center justify-between p-5 border-b border-navy-700">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-electric-500 to-electric-700 flex items-center justify-center shadow-glow border-2 border-electric-400/50">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-extrabold text-base tracking-wide">
                <span className="text-electric-400">NIMNEX</span>
              </p>
              <p className="text-[10px] text-gray-400 uppercase tracking-widest">
                Brand POS
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden btn-icon"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav
          className="p-4 space-y-1.5 overflow-y-auto"
          style={{ maxHeight: 'calc(100% - 190px)' }}
        >
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `nav-btn ${isActive ? 'nav-btn-active' : ''}`
              }
            >
              <span className="nav-icon-box">
                <Icon className="w-4 h-4" />
              </span>
              <span className="relative">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User + Logout footer */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-navy-700 bg-navy-800/95 backdrop-blur">
          <div className="flex items-center gap-3 mb-3 px-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-electric-500 to-electric-700 flex items-center justify-center font-bold text-sm border-2 border-electric-400/50 shadow-glow">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{user?.name}</p>
              <p className="text-xs text-gray-500 capitalize">{user?.role}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="logout-btn">
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>
    </>
  );
}
