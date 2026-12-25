import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { Lock, User, Sparkles, UserPlus, ArrowRight, ShieldCheck } from 'lucide-react';
import api from '../api/axios';

export default function Login() {
  const { login, registerFirst } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [form, setForm] = useState({ name: '', username: '', password: '' });

  useEffect(() => {
    api
      .get('/auth/users')
      .then(() => setShowRegister(false))
      .catch(() => setShowRegister(true));
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'register') {
        await registerFirst(form.name, form.username, form.password);
      } else {
        await login(form.username, form.password);
      }
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong');
      if (err.response?.status === 403) setMode('login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 animate-fade-in relative overflow-hidden">
      {/* Background glow decorations */}
      <div className="absolute top-[-10%] left-[-10%] w-80 h-80 rounded-full opacity-20 blur-3xl pointer-events-none"
        style={{ background: 'var(--accent)' }} />
      <div className="absolute bottom-[-10%] right-[-10%] w-80 h-80 rounded-full opacity-20 blur-3xl pointer-events-none"
        style={{ background: 'var(--accent-hover)' }} />

      <div className="w-full max-w-md relative">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="relative inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-electric-500 to-electric-700 shadow-glow-lg mb-4 group">
            <div className="absolute inset-0 rounded-2xl opacity-50 blur-xl bg-electric-500 group-hover:opacity-80 transition" />
            <Sparkles className="w-10 h-10 text-white relative animate-pulse" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            <span className="bg-gradient-to-r from-electric-400 via-electric-500 to-electric-600 bg-clip-text text-transparent">
              NIMNEX
            </span>{' '}
            <span className="text-white">BRAND POS</span>
          </h1>
          <p className="text-gray-400 mt-2 text-sm">
            {mode === 'register' ? 'Create your administrator account' : 'Sign in to your dashboard'}
          </p>
        </div>

        {/* Card */}
        <div className="card p-8 animate-slide-up relative overflow-hidden">
          {/* Top accent line */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-electric-500 to-transparent" />

          {/* Mode tabs */}
          {(showRegister || mode === 'register') && (
            <div className="flex gap-2 mb-6 bg-navy-900 p-1 rounded-xl border border-navy-700">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  mode === 'login'
                    ? 'bg-gradient-to-r from-electric-500 to-electric-600 text-white shadow-glow'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  mode === 'register'
                    ? 'bg-gradient-to-r from-electric-500 to-electric-600 text-white shadow-glow'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                First Setup
              </button>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="animate-slide-up">
                <label className="label">Full Name</label>
                <div className="relative group">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-electric-400 transition" />
                  <input
                    className="w-full pl-10"
                    placeholder="John Doe"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="label">Username</label>
              <div className="relative group">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-electric-400 transition" />
                <input
                  className="w-full pl-10"
                  placeholder="admin"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  required
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative group">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-electric-400 transition" />
                <input
                  type="password"
                  className="w-full pl-10"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                />
              </div>
            </div>

            {/* ✅ Premium Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full mt-2 py-3 text-base group"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Please wait…
                </>
              ) : mode === 'register' ? (
                <>
                  <UserPlus className="w-4 h-4 group-hover:rotate-12 transition" />
                  Create Admin Account
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Sign In
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                </>
              )}
            </button>
          </form>

          {mode === 'register' && (
            <p className="text-xs text-gray-500 mt-4 text-center">
              This setup is only available when no users exist yet.
            </p>
          )}

          {/* Footer */}
          <div className="mt-6 pt-4 border-t border-navy-700 text-center">
            <p className="text-xs text-gray-500">
              🔒 Secure login · JWT protected · bcrypt hashed
            </p>
          </div>
        </div>

        {/* Bottom branding */}
        <p className="text-center text-xs text-gray-600 mt-6">
          © {new Date().getFullYear()} NIMNEX BRAND POS · Premium Retail System
        </p>
      </div>
    </div>
  );
}
