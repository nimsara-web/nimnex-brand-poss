import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

export const accentColors = [
  { name: 'Electric Blue', value: '#2563eb', hover: '#3b82f6' },
  { name: 'Emerald', value: '#10b981', hover: '#34d399' },
  { name: 'Purple', value: '#8b5cf6', hover: '#a78bfa' },
  { name: 'Rose', value: '#f43f5e', hover: '#fb7185' },
  { name: 'Amber', value: '#f59e0b', hover: '#fbbf24' },
  { name: 'Cyan', value: '#06b6d4', hover: '#22d3ee' },
];

export const ThemeProvider = ({ children }) => {
  const [mode, setMode] = useState(() => localStorage.getItem('nimnex_theme_mode') || 'dark');
  const [accent, setAccent] = useState(() => localStorage.getItem('nimnex_theme_accent') || '#2563eb');
  const [systemDark, setSystemDark] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Detect system theme changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Resolve final theme
  const resolvedTheme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  // Apply to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.style.setProperty('--accent', accent);
    // Compute hover (lighter) color
    const lighter = lightenColor(accent, 15);
    document.documentElement.style.setProperty('--accent-hover', lighter);
    document.documentElement.style.setProperty('--accent-light', lighter);
    document.documentElement.style.setProperty('--accent-glow', hexToRgba(accent, 0.35));

    // Also update meta theme-color
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedTheme === 'dark' ? '#0a1122' : '#f8fafc');
    }

    // Save
    localStorage.setItem('nimnex_theme_mode', mode);
    localStorage.setItem('nimnex_theme_accent', accent);
  }, [mode, accent, resolvedTheme]);

  // Helper functions
  function hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function lightenColor(hex, percent) {
    const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + percent);
    const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + percent);
    const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + percent);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }

  return (
    <ThemeContext.Provider value={{ mode, setMode, accent, setAccent, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};
