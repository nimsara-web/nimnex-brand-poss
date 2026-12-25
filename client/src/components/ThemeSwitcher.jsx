import { useEffect, useRef, useState } from 'react';
import { Sun, Moon, Monitor, Palette, Check } from 'lucide-react';
import { useTheme, accentColors } from '../context/ThemeContext';

export default function ThemeSwitcher() {
  const { mode, setMode, accent, setAccent, resolvedTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const modes = [
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="p-2 rounded-lg hover:bg-navy-700 text-gray-300 relative"
        title="Change theme"
      >
        {resolvedTheme === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 bg-navy-800 border border-navy-600 rounded-2xl shadow-2xl z-50 animate-slide-up p-4">
          {/* Mode selector */}
          <div className="mb-4">
            <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold mb-2">
              Theme Mode
            </p>
            <div className="grid grid-cols-3 gap-2">
              {modes.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => setMode(value)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition ${
                    mode === value
                      ? 'bg-electric-500 border-electric-500 text-white'
                      : 'bg-navy-900 border-navy-700 text-gray-300 hover:border-electric-500/50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Accent color */}
          <div>
            <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold mb-2 flex items-center gap-1">
              <Palette className="w-3 h-3" /> Accent Color
            </p>
            <div className="grid grid-cols-3 gap-2 mb-2">
              {accentColors.map((c) => (
                <button
                  key={c.value}
                  onClick={() => setAccent(c.value)}
                  className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition ${
                    accent === c.value
                      ? 'border-electric-500 bg-navy-700'
                      : 'border-navy-700 hover:border-navy-500'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0"
                    style={{ background: c.value }}
                  />
                  <span className="text-gray-300 truncate">{c.name}</span>
                  {accent === c.value && <Check className="w-3 h-3 text-electric-400 ml-auto" />}
                </button>
              ))}
            </div>
            {/* Custom color */}
            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-navy-700">
              <label className="text-xs text-gray-400">Custom:</label>
              <input
                type="color"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className="w-10 h-8 !p-0 !bg-transparent border-0 cursor-pointer"
              />
              <span className="text-xs font-mono text-gray-400">{accent}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
