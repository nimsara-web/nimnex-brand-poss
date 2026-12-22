import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { Lock, User, Sparkles, UserPlus } from 'lucide-react';
import api from '../api/axios';

export default function Login() {
  const { login, registerFirst } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [loading, setLoading] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [form, setForm] = useState({ name: '', username: '', password: '' });

  useEffect(() => {
    // Check if setup is needed (no users exist)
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
        toast.success('Welcome to NIMNEX BRAND POS!');
      } else {
        await login(form.username, form.password);
        toast.success('Welcome back!');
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
    <div className="min-h-screen flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-electric-500 to-electric-700 shadow-glow-lg mb-4">
            <Sparkles className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            <span className="bg-gradient-to-r from-electric-400 to-electric-600 bg-clip-text text-transparent">
              NIMNEX
            </span>{' '}
            BRAND POS
          </h1>
          <p className="text-gray-400 mt-2 text-sm">
            {mode === 'register' ? 'Create your administrator account' : 'Sign in to your dashboard'}
          </p>
        </div>

        <div className="card p-8 animate-slide-up">
          {(showRegister || mode === 'register') && (
            <div className="flex gap-2 mb-6 bg-navy-900 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${
                  mode === 'login' ? 'bg-electric-500 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${
                  mode === 'register' ? 'bg-electric-500 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                First Setup
              </button>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="label">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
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
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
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
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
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

            <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
              {loading
                ? 'Please wait…'
                : mode === 'register'
                ? (
                  <>
                    <UserPlus className="w-4 h-4" /> Create Admin Account
                  </>
                )
                : 'Sign In'}
            </button>
          </form>

          {mode === 'register' && (
            <p className="text-xs text-gray-500 mt-4 text-center">
              This setup is only available when no users exist yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
