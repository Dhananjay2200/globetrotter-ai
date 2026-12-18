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
  const [masked, setMasked] = useState('');
  const [code, setCode] = useState('');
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
      const data = await api.login(username.trim(), password, code);
      if (data.status === 'email_required') {
        setMasked(data.masked_email);
        return;
      }
      try {
        localStorage.removeItem(LOCKOUT_STORAGE_KEY);
      } catch {
        // Ignore
      }
      await onLoginSuccess(data);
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
    <div className="min-h-screen bg-[#0C171F] flex flex-col justify-center items-center p-4 sm:p-6 text-[#FFF6E9]">
      <div className="relative w-full max-w-md bg-[#13232F] border border-[#0E7C7B]/15 rounded-[14px] p-6 sm:p-8 shadow-[0_14px_38px_-14px_rgba(19,35,47,0.2)] space-y-6">
        {/* Header with logo-dark-transparent.svg */}
        <div className="text-center space-y-3">
          <div className="flex justify-center py-2">
            <img src="/brand/logo-dark-transparent.svg" alt="World Tourism" className="h-9 w-auto" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-bold text-[#FFF6E9] tracking-tight">
              World Tourism Admin
            </h1>
            <p className="text-xs text-[#FFF6E9]/65 mt-1">
              Editorial, Pipeline & Analytics Control Center
            </p>
          </div>
        </div>

        {/* 2-Minute Lockout Countdown Banner */}
        {isLocked && (
          <div className="p-3.5 rounded-[14px] bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center space-x-2.5">
              <Clock className="w-4 h-4 text-amber-600 flex-shrink-0 animate-pulse" />
              <span className="leading-tight font-medium">
                Too many failed attempts. Try again in:
              </span>
            </div>
            <span className="font-mono text-sm font-bold text-amber-900 bg-white px-2.5 py-1 rounded-lg border border-amber-300 shrink-0">
              {formatCountdown(lockoutSeconds)}
            </span>
          </div>
        )}

        {/* Error Banner */}
        {error && !isLocked && (
          <div className="p-3.5 rounded-[14px] bg-red-50 border border-red-200 text-red-800 text-xs flex items-center space-x-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span className="leading-tight font-medium">{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#FFF6E9] mb-1.5">
              Admin Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#FFF6E9]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                disabled={isLocked || loading}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter admin username"
                autoComplete="off"
                className="w-full bg-[#0C171F]/60 border border-[#0E7C7B]/20 rounded-[14px] pl-10 pr-4 py-2.5 text-sm text-[#FFF6E9] placeholder-[#FFF6E9]/45 focus:outline-none focus:border-[#0E7C7B] focus:bg-[#0C171F] transition-all disabled:opacity-50"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#FFF6E9] mb-1.5">
              Admin Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#FFF6E9]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                disabled={isLocked || loading}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                autoComplete="new-password"
                className="w-full bg-[#0C171F]/60 border border-[#0E7C7B]/20 rounded-[14px] pl-10 pr-10 py-2.5 text-sm text-[#FFF6E9] placeholder-[#FFF6E9]/45 focus:outline-none focus:border-[#0E7C7B] focus:bg-[#0C171F] transition-all disabled:opacity-50"
                required
              />
              <button
                type="button"
                disabled={isLocked}
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#FFF6E9]/50 hover:text-[#FFF6E9] disabled:opacity-50 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {masked && <div className="space-y-2 text-sm">
            <label>Code sent to {masked}
              <input value={code} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
                className="w-full rounded-xl border p-3 mt-2" autoComplete="one-time-code"
                onChange={e=>setCode(e.target.value)}/>
            </label>
            <button type="button" className="underline" onClick={()=>{setCode('');setMasked('');}}>Start again</button>
          </div>}
          <button
            type="submit"
            disabled={loading || isLocked}
            className="w-full min-h-[44px] py-2.5 rounded-[14px] bg-[#0E7C7B] hover:brightness-95 text-white font-semibold text-sm transition-all flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLocked ? (
              <span className="flex items-center space-x-2 font-mono">
                <Clock className="w-4 h-4" />
                <span>Locked ({formatCountdown(lockoutSeconds)})</span>
              </span>
            ) : loading ? (
              <span className="flex items-center space-x-2">
                <img src="/brand/loader.svg" alt="" className="w-5 h-5" />
                <span>Verifying Credentials...</span>
              </span>
            ) : (
              <span className="flex items-center space-x-2">
                <Lock className="w-4 h-4" />
                <span>{masked?'Verify email code':'Sign In'}</span>
              </span>
            )}
          </button>
        </form>

        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-semibold text-[#3CC4BF] hover:underline transition-colors inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Public Travel Blog</span>
          </button>
        </div>
      </div>
    </div>
  );
}
