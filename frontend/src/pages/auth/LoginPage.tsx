import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../../components/ui/BrandLogo';

export const LoginPage: React.FC = () => {
  const { login, isLoading, authError, clearAuthError } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pos_remember_me') === 'true';
    } catch {
      return false;
    }
  });
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem('pos_remember_username');
      if (savedUser) {
        setUsername(savedUser);
      }
    } catch {
      // Ignored in restricted environments
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setLocalError('Harap isi username dan password');
      return;
    }

    try {
      if (rememberMe) {
        localStorage.setItem('pos_remember_me', 'true');
        localStorage.setItem('pos_remember_username', trimmedUsername);
      } else {
        localStorage.removeItem('pos_remember_me');
        localStorage.removeItem('pos_remember_username');
      }
    } catch {
      // Storage access safety
    }

    await login(trimmedUsername, password);
  };

  const activeError = authError || localError;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 bg-canvas text-ink antialiased">
      <div className="w-full max-w-[380px] sm:max-w-md bg-surface border border-border rounded-2xl p-6 sm:p-8 shadow-md space-y-6">
        {/* Brand Header with Custom Logo */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-1">
            <BrandLogo size={60} rounded="rounded-2xl" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
              Ayam Cabe Ijo Semesta
            </h1>
            <p className="text-xs text-ink-secondary mt-1">
              Sistem Kasir & Operasional Toko
            </p>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-username" className="block font-medium text-ink-secondary text-xs mb-1.5">
              Username
            </label>
            <input
              id="login-username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="Masukkan username"
              required
              autoComplete="username"
              className="w-full px-3.5 py-2.5 bg-subtle border border-border rounded-xl text-xs sm:text-sm text-ink placeholder:text-ink-tertiary focus:bg-surface focus:border-accent focus:outline-hidden transition"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block font-medium text-ink-secondary text-xs mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="Masukkan password"
                required
                autoComplete="current-password"
                className="w-full px-3.5 pr-10 py-2.5 bg-subtle border border-border rounded-xl text-xs sm:text-sm font-mono text-ink placeholder:text-ink-tertiary focus:bg-surface focus:border-accent focus:outline-hidden transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary hover:text-ink p-1.5 cursor-pointer rounded-lg hover:bg-border/30 transition-colors"
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Remember Me Checklist */}
          <div className="flex items-center justify-between pt-0.5">
            <label htmlFor="remember-me" className="flex items-center gap-2.5 text-xs text-ink-secondary hover:text-ink cursor-pointer select-none">
              <input
                id="remember-me"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-border text-accent focus:ring-accent cursor-pointer accent-[#14532D]"
              />
              <span className="font-medium">Ingat Saya (Remember Me)</span>
            </label>
          </div>

          {activeError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{activeError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="btn-touch w-full py-3 bg-accent hover:bg-accent-hover text-white rounded-xl font-bold text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition active:scale-[0.99]"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{isLoading ? 'Memverifikasi...' : 'Masuk ke Kasir POS'}</span>
          </button>
        </form>

        <p className="text-[10px] text-center text-ink-tertiary pt-1 border-t border-border/60">
          © 2026 Ayam Semesta Cabe Ijo • Sistem Operasional Kasir
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
