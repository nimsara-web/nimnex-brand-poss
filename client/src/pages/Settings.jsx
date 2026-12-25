import { useEffect, useState, useRef } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { useTheme, accentColors } from '../context/ThemeContext';
import {
  Save, Upload, Building2, Phone, Mail, MapPin, DollarSign, FileText, Palette,
  X, Users as UsersIcon, Plus, Trash2, Database, Download, UploadCloud, AlertTriangle,
  Sun, Moon, Monitor,
} from 'lucide-react';

const emptyForm = {
  businessName: '', businessTagline: '', businessPhone: '', businessEmail: '', businessAddress: '', businessWebsite: '',
  currency: 'LKR', currencySymbol: 'Rs.',
  receiptFooter: '', receiptBrandColor: '#1e40af',
  invoiceThankYou: 'Thank You!', invoiceThankYouSub: 'For shopping with us',
  logoBase64: '', taxRate: 0,
};

export default function Settings() {
  const { mode, setMode, accent, setAccent } = useTheme();
  const [tab, setTab] = useState('business');
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState([]);
  const [userModal, setUserModal] = useState(false);
  const [userForm, setUserForm] = useState({ name: '', username: '', password: '', role: 'cashier' });

  const [backingUp, setBackingUp] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const fileRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const [s, u] = await Promise.all([api.get('/settings'), api.get('/auth/users')]);
      setForm({ ...emptyForm, ...s.data });
      setUsers(u.data);
    } catch { toast.error('Failed to load settings'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try { await api.put('/settings', form); toast.success('Settings saved'); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed to save'); }
    finally { setSaving(false); }
  };

  const handleLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) { toast.error('Logo must be under 500KB'); return; }
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, logoBase64: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const addUser = async (e) => {
    e.preventDefault();
    if (!userForm.name || !userForm.username || !userForm.password) return toast.error('All fields required');
    try {
      await api.post('/auth/users', userForm);
      toast.success('User created');
      setUserModal(false);
      setUserForm({ name: '', username: '', password: '', role: 'cashier' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const deleteUser = async (id) => {
    if (!confirm('Delete this user?')) return;
    try { await api.delete(`/auth/users/${id}`); toast.success('User deleted'); load(); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const downloadBackup = async () => {
    setBackingUp(true);
    try {
      const res = await api.get('/backup/export', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      const filename = `nimnex-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Backup downloaded');
    } catch (err) { toast.error('Backup failed'); }
    finally { setBackingUp(false); }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm('⚠️ This will REPLACE all existing data with the backup. Continue?')) {
      e.target.value = '';
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      const res = await api.post('/backup/import', backup);
      setImportResult(res.data);
      toast.success('Backup restored!');
      load();
      setTimeout(() => { setImportResult(null); }, 8000);
    } catch (err) { toast.error(err.response?.data?.message || 'Import failed'); }
    finally { setImporting(false); e.target.value = ''; }
  };

  if (loading) return <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" /></div>;

  return (
    <div className="space-y-5 animate-fade-in">
      <div><h2 className="page-title">Settings</h2><p className="text-gray-400 text-sm mt-1">Business, receipts, users, theme and backup</p></div>

      <div className="flex gap-2 bg-navy-800 p-1 rounded-xl border border-navy-600 w-fit flex-wrap">
        {[
          { v: 'business', l: 'Business', icon: Building2 },
          { v: 'receipt', l: 'Receipt', icon: FileText },
          { v: 'appearance', l: 'Appearance', icon: Palette },
          { v: 'users', l: 'Users', icon: UsersIcon },
          { v: 'backup', l: 'Backup', icon: Database },
        ].map(({ v, l, icon: Icon }) => (
          <button key={v} onClick={() => setTab(v)} className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${tab === v ? 'bg-electric-500 text-white shadow-glow' : 'text-gray-400 hover:text-white'}`}>
            <Icon className="w-4 h-4" /> {l}
          </button>
        ))}
      </div>

      {tab === 'business' && (
        <form onSubmit={save} className="card p-6 space-y-5">
          <div><label className="label"><Building2 className="w-3.5 h-3.5 inline mr-1" /> Business Name</label><input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} /></div>
          <div><label className="label">Tagline</label><input value={form.businessTagline} onChange={(e) => setForm({ ...form, businessTagline: e.target.value })} placeholder="Your tagline" /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label"><Phone className="w-3.5 h-3.5 inline mr-1" /> Phone</label><input value={form.businessPhone} onChange={(e) => setForm({ ...form, businessPhone: e.target.value })} /></div>
            <div><label className="label"><Mail className="w-3.5 h-3.5 inline mr-1" /> Email</label><input type="email" value={form.businessEmail} onChange={(e) => setForm({ ...form, businessEmail: e.target.value })} /></div>
          </div>
          <div><label className="label"><MapPin className="w-3.5 h-3.5 inline mr-1" /> Address</label><textarea rows="2" value={form.businessAddress} onChange={(e) => setForm({ ...form, businessAddress: e.target.value })} /></div>
          <div><label className="label">Website</label><input value={form.businessWebsite} onChange={(e) => setForm({ ...form, businessWebsite: e.target.value })} /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label"><DollarSign className="w-3.5 h-3.5 inline mr-1" /> Currency Code</label><input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} /></div>
            <div><label className="label">Currency Symbol</label><input value={form.currencySymbol} onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })} /></div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary"><Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save Business Info'}</button>
        </form>
      )}

      {tab === 'receipt' && (
        <form onSubmit={save} className="card p-6 space-y-5">
          <div>
            <label className="label"><Upload className="w-3.5 h-3.5 inline mr-1" /> Business Logo</label>
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              {form.logoBase64 && (
                <div className="relative"><img src={form.logoBase64} alt="logo" className="h-24 rounded-xl border border-navy-600 bg-white p-2" /><button type="button" onClick={() => setForm({ ...form, logoBase64: '' })} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 flex items-center justify-center"><X className="w-3 h-3" /></button></div>
              )}
              <label className="btn-secondary cursor-pointer"><Upload className="w-4 h-4" /> Upload Logo<input type="file" accept="image/*" onChange={handleLogo} className="hidden" /></label>
            </div>
          </div>
          <div><label className="label"><FileText className="w-3.5 h-3.5 inline mr-1" /> Receipt Footer Text</label><textarea rows="2" value={form.receiptFooter} onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })} /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label">Thank You Script</label><input value={form.invoiceThankYou} onChange={(e) => setForm({ ...form, invoiceThankYou: e.target.value })} /></div>
            <div><label className="label">Thank You Sub-text</label><input value={form.invoiceThankYouSub} onChange={(e) => setForm({ ...form, invoiceThankYouSub: e.target.value })} /></div>
          </div>
          <div>
            <label className="label"><Palette className="w-3.5 h-3.5 inline mr-1" /> Receipt Brand Color</label>
            <div className="flex items-center gap-3">
              <input type="color" value={form.receiptBrandColor} onChange={(e) => setForm({ ...form, receiptBrandColor: e.target.value })} className="w-14 h-10 !p-0 !bg-transparent border-0 cursor-pointer" />
              <input value={form.receiptBrandColor} onChange={(e) => setForm({ ...form, receiptBrandColor: e.target.value })} className="font-mono flex-1" />
            </div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary"><Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save Receipt Settings'}</button>
        </form>
      )}

      {/* ✅ APPEARANCE TAB */}
      {tab === 'appearance' && (
        <div className="space-y-5">
          {/* Theme mode */}
          <div className="card p-6">
            <h3 className="font-bold text-lg mb-1 flex items-center gap-2">
              <Palette className="w-5 h-5 text-electric-400" /> Theme Mode
            </h3>
            <p className="text-sm text-gray-400 mb-4">Choose how NIMNEX POS looks</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { v: 'dark', l: 'Dark', icon: Moon, desc: 'Navy + blue' },
                { v: 'light', l: 'Light', icon: Sun, desc: 'White + blue' },
                { v: 'system', l: 'System', icon: Monitor, desc: 'Follow OS' },
              ].map(({ v, l, icon: Icon, desc }) => (
                <button
                  key={v}
                  onClick={() => setMode(v)}
                  className={`p-4 rounded-2xl border-2 transition text-left ${
                    mode === v
                      ? 'border-electric-500 bg-electric-500/10 shadow-glow'
                      : 'border-navy-700 hover:border-navy-500 bg-navy-900/40'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl mb-3 flex items-center justify-center ${mode === v ? 'bg-electric-500 text-white' : 'bg-navy-700 text-gray-400'}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <p className="font-bold text-sm">{l}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Accent color */}
          <div className="card p-6">
            <h3 className="font-bold text-lg mb-1 flex items-center gap-2">
              <Palette className="w-5 h-5 text-electric-400" /> Accent Color
            </h3>
            <p className="text-sm text-gray-400 mb-4">Pick your brand accent</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
              {accentColors.map((c) => (
                <button
                  key={c.value}
                  onClick={() => setAccent(c.value)}
                  className={`p-3 rounded-xl border-2 flex items-center gap-3 transition ${
                    accent === c.value
                      ? 'border-electric-500 bg-navy-800'
                      : 'border-navy-700 hover:border-navy-500'
                  }`}
                >
                  <span className="w-8 h-8 rounded-lg shrink-0 shadow-lg" style={{ background: c.value }} />
                  <div className="text-left min-w-0">
                    <p className="font-semibold text-sm truncate">{c.name}</p>
                    <p className="text-xs text-gray-500 font-mono">{c.value}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-navy-700">
              <label className="label">Custom Accent Color</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={accent}
                  onChange={(e) => setAccent(e.target.value)}
                  className="w-16 h-12 !p-0 !bg-transparent border-0 cursor-pointer rounded"
                />
                <input
                  value={accent}
                  onChange={(e) => setAccent(e.target.value)}
                  className="font-mono flex-1"
                  placeholder="#2563eb"
                />
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Any hex color — buttons, links, glows all update automatically
              </p>
            </div>
          </div>

          {/* Preview */}
          <div className="card p-6">
            <h3 className="font-bold text-sm mb-3 text-gray-400 uppercase tracking-wider">Live Preview</h3>
            <div className="flex flex-wrap gap-3">
              <button className="btn-primary">Primary Button</button>
              <button className="btn-secondary">Secondary</button>
              <span className="badge bg-electric-500/20 text-electric-400">Accent Badge</span>
              <div className="w-3 h-3 rounded-full" style={{ background: accent }} />
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2"><UsersIcon className="w-5 h-5 text-electric-400" /> Users</h3>
            <button onClick={() => setUserModal(true)} className="btn-primary"><Plus className="w-4 h-4" /> Add User</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead className="bg-navy-900/60"><tr><th className="table-head">Name</th><th className="table-head">Username</th><th className="table-head">Role</th><th className="table-head text-right">Actions</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id} className="border-t border-navy-700/50">
                    <td className="table-cell font-semibold">{u.name}</td>
                    <td className="table-cell font-mono text-xs">{u.username}</td>
                    <td className="table-cell"><span className={`badge ${u.role === 'admin' ? 'bg-electric-500/20 text-electric-400' : 'bg-navy-700 text-gray-300'}`}>{u.role}</span></td>
                    <td className="table-cell text-right"><button onClick={() => deleteUser(u._id)} className="p-2 rounded-lg hover:bg-red-500/20 text-red-400"><Trash2 className="w-4 h-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'backup' && (
        <div className="space-y-5">
          <div className="card p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0"><Download className="w-6 h-6 text-emerald-400" /></div>
              <div className="flex-1">
                <h3 className="text-lg font-bold mb-1">Export Backup</h3>
                <p className="text-sm text-gray-400 mb-4">Download complete JSON backup of all data</p>
                <button onClick={downloadBackup} disabled={backingUp} className="btn-primary"><Download className="w-4 h-4" /> {backingUp ? 'Preparing…' : 'Download Backup (.json)'}</button>
              </div>
            </div>
          </div>

          <div className="card p-6 border-yellow-500/40">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center shrink-0"><UploadCloud className="w-6 h-6 text-yellow-400" /></div>
              <div className="flex-1">
                <h3 className="text-lg font-bold mb-1 flex items-center gap-2">Restore from Backup <span className="badge bg-red-500/20 text-red-400"><AlertTriangle className="w-3 h-3" /> Destructive</span></h3>
                <p className="text-sm text-gray-400 mb-4"><b className="text-red-400">⚠️ Warning:</b> This will delete all current data and replace with backup</p>
                <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />
                <button onClick={() => fileRef.current?.click()} disabled={importing} className="btn-danger"><UploadCloud className="w-4 h-4" /> {importing ? 'Restoring…' : 'Upload Backup File'}</button>
                {importResult && (
                  <div className="mt-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/40">
                    <p className="text-sm font-semibold text-emerald-400 mb-2">✅ Restored successfully</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      {Object.entries(importResult.results || {}).map(([k, v]) => (
                        <div key={k} className="flex justify-between bg-navy-900/60 rounded px-2 py-1"><span className="text-gray-400">{k}</span><span className="font-bold">{v}</span></div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {userModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 w-full max-w-sm animate-slide-up">
            <div className="flex items-center justify-between mb-5"><h3 className="text-xl font-bold">Add User</h3><button onClick={() => setUserModal(false)} className="p-1 hover:bg-navy-700 rounded-lg"><X className="w-5 h-5" /></button></div>
            <form onSubmit={addUser} className="space-y-4">
              <div><label className="label">Full Name *</label><input required value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} /></div>
              <div><label className="label">Username *</label><input required value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} /></div>
              <div><label className="label">Password *</label><input required type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} /></div>
              <div><label className="label">Role</label><select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}><option value="cashier">Cashier</option><option value="admin">Admin</option></select></div>
              <div className="flex gap-3 pt-2"><button type="button" onClick={() => setUserModal(false)} className="btn-secondary flex-1">Cancel</button><button type="submit" className="btn-primary flex-1">Create</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
