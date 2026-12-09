import React, { useEffect, useState } from 'react';
import { ShieldCheck, Lock, User, Eye, EyeOff, ArrowLeft, AlertTriangle, Clock } from 'lucide-react';
import { api } from '../services/api';

const LOCKOUT_STORAGE_KEY = 'globetrotter_admin_lockout_until';

function formatCountdown(totalSec) {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function AdminLoginView({ onLoginSuccess, onCancel }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(() => {
    try {
      const until = Number(localStorage.getItem(LOCKOUT_STORAGE_KEY) || 0);
      const rem = Math.ceil((until - Date.now()) / 1000);
      return rem > 0 ? rem : 0;
    } catch {
      return 0;
    }
  });

  const applyLockout = (seconds) => {
    const cleanSec = Math.max(1, Math.ceil(Number(seconds) || 120));
    setLockoutSeconds(cleanSec);
    try {
      localStorage.setItem(LOCKOUT_STORAGE_KEY, String(Date.now() + cleanSec * 1000));
    } catch {
      // Ignore storage quota errors
    }
  };

  // Sync lockout timer with backend on mount so page refresh cannot bypass 2-min lock
  useEffect(() => {
    let active = true;
    api
      .getAuthLockoutStatus()
      .then((res) => {
        if (!active) return;
        if (res?.locked && res.retry_after > 0) {
          applyLockout(res.retry_after);
        } else {
          setLockoutSeconds(0);
          try {
            localStorage.removeItem(LOCKOUT_STORAGE_KEY);
          } catch {
            // Ignore
          }
        }
      })
      .catch(() => {
        // Keep local countdown if status check fails
      });
    return () => {
      active = false;
    };
  }, []);

  // Tick 1-second countdown whenever locked
  useEffect(() => {
    if (lockoutSeconds <= 0) return undefined;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          try {
            localStorage.removeItem(LOCKOUT_STORAGE_KEY);
          } catch {
            // Ignore
          }
          setError(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds > 0]);

  const isLocked = lockoutSeconds > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLocked) return;

    if (!username.trim() || !password) {
      setError('Please provide both username and password.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await api.login(username.trim(), password);
      try {
        localStorage.removeItem(LOCKOUT_STORAGE_KEY);
      } catch {
        // Ignore
      }
      onLoginSuccess(data);
    } catch (err) {
      if (err?.status === 429 || err?.retryAfter > 0) {
        applyLockout(err.retryAfter || 120);
        setError(err.message || 'Too many failed login attempts. Login locked for 2 minutes.');
      } else {
        setError(err.message || 'Authentication failed. Please verify your .env credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 sm:p-6 text-slate-100">
      
      {/* Background Ambient Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
            <ShieldCheck className="w-8 h-8 text-slate-950 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              GlobeTrotter <span className="text-amber-400">Admin</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Restricted Editorial & Automation Control Center
            </p>
          </div>
        </div>

        {/* 2-Minute Lockout Countdown Banner */}
        {isLocked && (
          <div className="p-3.5 rounded-xl bg-amber-950/70 border border-amber-500/50 text-amber-200 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center space-x-2.5">
              <Clock className="w-4 h-4 text-amber-400 flex-shrink-0 animate-pulse" />
              <span className="leading-tight">
                Too many failed attempts. Try again in:
              </span>
            </div>
            <span className="font-mono text-sm font-black text-amber-300 bg-slate-950/80 px-2.5 py-1 rounded-lg border border-amber-500/40 shrink-0">
              {formatCountdown(lockoutSeconds)}
            </span>
          </div>
        )}

        {/* Error Banner */}
        {error && !isLocked && (
          <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs flex items-center space-x-2.5 animate-fadeIn">
            <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span className="leading-tight">{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          
          {/* Username Field */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Admin Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                disabled={isLocked || loading}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter admin username"
                autoComplete="off"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all font-mono disabled:opacity-50"
                required
              />
            </div>
          </div>

          {/* Password Field */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Admin Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                disabled={isLocked || loading}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                autoComplete="new-password"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all font-mono disabled:opacity-50"
                required
              />
              <button
                type="button"
                disabled={isLocked}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white disabled:opacity-50"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading || isLocked}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLocked ? (
              <span className="flex items-center space-x-2 font-mono">
                <Clock className="w-4 h-4" />
                <span>Locked ({formatCountdown(lockoutSeconds)})</span>
              </span>
            ) : loading ? (
              <span className="flex items-center space-x-2">
                <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                <span>Verifying Credentials...</span>
              </span>
            ) : (
              <span className="flex items-center space-x-2">
                <Lock className="w-4 h-4" />
                <span>Sign In to Admin Portal</span>
              </span>
            )}
          </button>
        </form>

        {/* Back to Blog Action */}
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={onCancel}
            className="text-xs text-slate-400 hover:text-teal-300 transition-colors inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Public Travel Blog</span>
          </button>
        </div>

      </div>
    </div>
  );
}
