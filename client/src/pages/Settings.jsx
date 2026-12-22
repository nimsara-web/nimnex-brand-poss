import { useEffect, useState } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import {
  Save,
  Upload,
  Building2,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  FileText,
  Palette,
  X,
  Users as UsersIcon,
  Plus,
  Trash2,
} from 'lucide-react';

export default function Settings() {
  const [tab, setTab] = useState('business'); // business | receipt | users
  const [form, setForm] = useState({
    businessName: '',
    businessPhone: '',
    businessEmail: '',
    businessAddress: '',
    currency: 'KES',
    currencySymbol: 'KSh',
    receiptFooter: '',
    receiptBrandColor: '#1e40af',
    logoBase64: '',
    taxRate: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Users (admin only)
  const [users, setUsers] = useState([]);
  const [userModal, setUserModal] = useState(false);
  const [userForm, setUserForm] = useState({ name: '', username: '', password: '', role: 'cashier' });

  const load = async () => {
    setLoading(true);
    try {
      const [s, u] = await Promise.all([api.get('/settings'), api.get('/auth/users')]);
      setForm(s.data);
      setUsers(u.data);
    } catch {
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/settings', form);
      toast.success('Settings saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      toast.error('Logo must be under 500KB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, logoBase64: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const addUser = async (e) => {
    e.preventDefault();
    if (!userForm.name || !userForm.username || !userForm.password) {
      return toast.error('All fields required');
    }
    try {
      await api.post('/auth/users', userForm);
      toast.success('User created');
      setUserModal(false);
      setUserForm({ name: '', username: '', password: '', role: 'cashier' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  const deleteUser = async (id) => {
    if (!confirm('Delete this user?')) return;
    try {
      await api.delete(`/auth/users/${id}`);
      toast.success('User deleted');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h2 className="page-title">Settings</h2>
        <p className="text-gray-400 text-sm mt-1">Customize business info, receipts, and users</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-navy-800 p-1 rounded-xl border border-navy-600 w-fit flex-wrap">
        {[
          { v: 'business', l: 'Business', icon: Building2 },
          { v: 'receipt', l: 'Receipt', icon: FileText },
          { v: 'users', l: 'Users', icon: UsersIcon },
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

      {tab === 'business' && (
        <form onSubmit={save} className="card p-6 space-y-5">
          <div>
            <label className="label">
              <Building2 className="w-3.5 h-3.5 inline mr-1" /> Business Name
            </label>
            <input
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              placeholder="NIMNEX BRAND POS"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">
                <Phone className="w-3.5 h-3.5 inline mr-1" /> Phone
              </label>
              <input
                value={form.businessPhone}
                onChange={(e) => setForm({ ...form, businessPhone: e.target.value })}
                placeholder="+254 700 000 000"
              />
            </div>
            <div>
              <label className="label">
                <Mail className="w-3.5 h-3.5 inline mr-1" /> Email
              </label>
              <input
                type="email"
                value={form.businessEmail}
                onChange={(e) => setForm({ ...form, businessEmail: e.target.value })}
                placeholder="hello@nimnex.co"
              />
            </div>
          </div>

          <div>
            <label className="label">
              <MapPin className="w-3.5 h-3.5 inline mr-1" /> Address
            </label>
            <textarea
              rows="2"
              value={form.businessAddress}
              onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
              placeholder="123 Main Street, Nairobi"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">
                <DollarSign className="w-3.5 h-3.5 inline mr-1" /> Currency Code
              </label>
              <input
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                placeholder="KES"
              />
            </div>
            <div>
              <label className="label">Currency Symbol</label>
              <input
                value={form.currencySymbol}
                onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                placeholder="KSh"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save Business Info'}
          </button>
        </form>
      )}

      {tab === 'receipt' && (
        <form onSubmit={save} className="card p-6 space-y-5">
          <div>
            <label className="label">
              <Upload className="w-3.5 h-3.5 inline mr-1" /> Business Logo
            </label>
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              {form.logoBase64 && (
                <div className="relative">
                  <img
                    src={form.logoBase64}
                    alt="logo"
                    className="h-24 rounded-xl border border-navy-600 bg-white p-2"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, logoBase64: '' })}
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <label className="btn-secondary cursor-pointer">
                <Upload className="w-4 h-4" /> Upload Logo
                <input type="file" accept="image/*" onChange={handleLogo} className="hidden" />
              </label>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Stored securely in MongoDB. Recommended: PNG under 500KB.
            </p>
          </div>

          <div>
            <label className="label">
              <FileText className="w-3.5 h-3.5 inline mr-1" /> Receipt Footer Text
            </label>
            <textarea
              rows="2"
              value={form.receiptFooter}
              onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
              placeholder="Thank you for shopping with us!"
            />
          </div>

          <div>
            <label className="label">
              <Palette className="w-3.5 h-3.5 inline mr-1" /> Receipt Brand Color
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={form.receiptBrandColor}
                onChange={(e) => setForm({ ...form, receiptBrandColor: e.target.value })}
                className="w-14 h-10 !p-0 !bg-transparent border-0 cursor-pointer"
              />
              <input
                value={form.receiptBrandColor}
                onChange={(e) => setForm({ ...form, receiptBrandColor: e.target.value })}
                className="font-mono flex-1"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save Receipt Settings'}
          </button>
        </form>
      )}

      {tab === 'users' && (
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <UsersIcon className="w-5 h-5 text-electric-400" /> Users
            </h3>
            <button onClick={() => setUserModal(true)} className="btn-primary">
              <Plus className="w-4 h-4" /> Add User
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead className="bg-navy-900/60">
                <tr>
                  <th className="table-head">Name</th>
                  <th className="table-head">Username</th>
                  <th className="table-head">Role</th>
                  <th className="table-head text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id} className="border-t border-navy-700/50">
                    <td className="table-cell font-semibold">{u.name}</td>
                    <td className="table-cell font-mono text-xs">{u.username}</td>
                    <td className="table-cell">
                      <span
                        className={`badge ${
                          u.role === 'admin'
                            ? 'bg-electric-500/20 text-electric-400'
                            : 'bg-navy-700 text-gray-300'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="table-cell text-right">
                      <button
                        onClick={() => deleteUser(u._id)}
                        className="p-2 rounded-lg hover:bg-red-500/20 text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User modal */}
      {userModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-sm animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">Add User</h3>
              <button onClick={() => setUserModal(false)} className="p-1 hover:bg-navy-700 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={addUser} className="space-y-4">
              <div>
                <label className="label">Full Name *</label>
                <input
                  required
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Username *</label>
                <input
                  required
                  value={userForm.username}
                  onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Password *</label>
                <input
                  required
                  type="password"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Role</label>
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                >
                  <option value="cashier">Cashier</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModal(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
