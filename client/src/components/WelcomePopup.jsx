import { useEffect, useRef, useState } from 'react';
import { Sparkles, X, Volume2, VolumeX, ArrowRight } from 'lucide-react';

export default function WelcomePopup({ user, onClose, autoHide = 4500 }) {
  const [visible, setVisible] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [progress, setProgress] = useState(100);
  const audioRef = useRef(null);
  const intervalRef = useRef(null);

  // ===== Sound play on mount =====
  useEffect(() => {
    if (!soundEnabled) return;
    try {
      // Try MP3 file first
      const audio = new Audio('/sounds/welcome.mp3');
      audio.volume = 0.6;
      audioRef.current = audio;
      audio.play().catch(() => {
        // Fallback: Web Audio API chime (no file needed)
        playChime();
      });
    } catch {
      playChime();
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [soundEnabled]);

  // Web Audio API chime fallback — C5 → E5 → G5
  const playChime = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const playNote = (freq, start, duration) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = 'sine';
        gain.gain.setValueAtTime(0, ctx.currentTime + start);
        gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + duration);
      };
      playNote(523.25, 0.0, 0.25);
      playNote(659.25, 0.15, 0.25);
      playNote(783.99, 0.3, 0.5);
    } catch (err) {
      console.log('Audio not supported');
    }
  };

  // ===== Auto-hide + progress bar =====
  useEffect(() => {
    const start = Date.now();
    intervalRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      const remaining = Math.max(0, 100 - (elapsed / autoHide) * 100);
      setProgress(remaining);
      if (remaining <= 0) {
        clearInterval(intervalRef.current);
        handleClose();
      }
    }, 50);
    return () => clearInterval(intervalRef.current);
  }, [autoHide]);

  const handleClose = () => {
    setVisible(false);
    clearInterval(intervalRef.current);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setTimeout(() => onClose?.(), 350);
  };

  if (!visible) return null;

  const userName = user?.name || 'Admin';
  const greeting = user?.role === 'admin' ? 'Welcome back' : 'Welcome';
  const initials = userName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md animate-[welcomeFadeIn_0.3s_ease-out]"
        style={{ animationFillMode: 'forwards' }}
      />

      {/* Popup card */}
      <div className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none">
        <div
          className="pointer-events-auto relative w-full max-w-md rounded-3xl overflow-hidden"
          style={{
            animation: 'welcomeSlideIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
            background: 'linear-gradient(135deg, var(--bg-secondary) 0%, var(--bg-elevated) 100%)',
            border: '1px solid var(--accent-glow)',
            boxShadow: '0 0 60px var(--accent-glow), 0 20px 60px rgba(0, 0, 0, 0.5)',
          }}
        >
          {/* Animated glow rings */}
          <div
            className="absolute -top-20 -right-20 w-60 h-60 rounded-full opacity-30"
            style={{
              background: 'radial-gradient(circle, var(--accent), transparent 70%)',
              animation: 'welcomePulse 2s ease-in-out infinite',
            }}
          />
          <div
            className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full opacity-20"
            style={{
              background: 'radial-gradient(circle, var(--accent-hover), transparent 70%)',
              animation: 'welcomePulse 2s ease-in-out infinite 1s',
            }}
          />

          {/* Diagonal stripes */}
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(45deg, #fff, #fff 8px, transparent 8px, transparent 16px)',
            }}
          />

          {/* Content */}
          <div className="relative p-6 sm:p-8">
            {/* Close + mute */}
            <div className="absolute top-4 right-4 flex gap-2 z-10">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSoundEnabled((v) => !v);
                  if (audioRef.current) {
                    if (soundEnabled) audioRef.current.pause();
                    else audioRef.current.play().catch(() => {});
                  }
                }}
                className="btn-icon"
                title={soundEnabled ? 'Mute' : 'Unmute'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button onClick={handleClose} className="btn-icon">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Avatar with spinning ring */}
            <div className="flex justify-center mb-5 mt-2">
              <div className="relative">
                <div
                  className="absolute inset-0 rounded-full"
                  style={{
                    background: 'conic-gradient(from 0deg, var(--accent), var(--accent-hover), var(--accent))',
                    animation: 'welcomeSpin 3s linear infinite',
                    filter: 'blur(2px)',
                  }}
                />
                <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-electric-500 to-electric-700 flex items-center justify-center text-white text-2xl font-bold shadow-glow-lg border-4 border-navy-900">
                  {initials}
                </div>
                <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-yellow-400 flex items-center justify-center shadow-lg animate-pulse">
                  <Sparkles className="w-4 h-4 text-yellow-900" />
                </div>
              </div>
            </div>

            {/* Greeting */}
            <div className="text-center space-y-2">
              <p className="text-xs uppercase tracking-[0.3em] text-electric-400 font-bold">
                {greeting}
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                <span className="bg-gradient-to-r from-white via-electric-400 to-white bg-clip-text text-transparent">
                  {userName}
                </span>
              </h2>
              <p className="text-sm text-gray-400 max-w-xs mx-auto">
                Welcome to <span className="font-bold text-white">NIMNEX BRAND POS</span>
                <br />
                Let's make today a great sales day! 🚀
              </p>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-2 my-5">
              <div className="flex-1 h-px bg-gradient-to-r from-transparent via-electric-500/50 to-transparent" />
              <Sparkles className="w-4 h-4 text-electric-400" />
              <div className="flex-1 h-px bg-gradient-to-r from-transparent via-electric-500/50 to-transparent" />
            </div>

            {/* Session info */}
            <div className="flex items-center justify-center gap-2 text-xs text-gray-400 mb-5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Session started — {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>

            {/* ✅ Premium CTA button */}
            <button
              onClick={handleClose}
              className="btn-primary w-full text-base py-3 group"
            >
              Let's Go!
              <Sparkles className="w-4 h-4 group-hover:rotate-45 group-hover:scale-125 transition-all duration-300" />
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          {/* Progress bar */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-navy-900/50">
            <div
              className="h-full bg-gradient-to-r from-electric-400 to-electric-600"
              style={{ width: `${progress}%`, transition: 'width 0.05s linear' }}
            />
          </div>
        </div>
      </div>

      {/* Keyframes */}
      <style>{`
        @keyframes welcomeFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes welcomeSlideIn {
          from {
            opacity: 0;
            transform: translateY(40px) scale(0.85);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        @keyframes welcomePulse {
          0%, 100% { transform: scale(1); opacity: 0.3; }
          50% { transform: scale(1.2); opacity: 0.5; }
        }
        @keyframes welcomeSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
}
