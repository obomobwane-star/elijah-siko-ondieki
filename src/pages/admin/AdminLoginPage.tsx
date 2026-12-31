import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { SUPER_ADMIN_EMAIL } from '../../lib/types';
import { safeUrl } from '../../lib/utils';
import { EASE_PREMIUM } from '../../components/MotionPrimitives';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 60;
const RATE_LIMIT_KEY = 'esise_admin_login_guard';

interface RateLimitState {
  attempts: number;
  lockUntil: number;
}

function readRateLimit(): RateLimitState {
  try {
    const raw = sessionStorage.getItem(RATE_LIMIT_KEY);
    if (!raw) return { attempts: 0, lockUntil: 0 };
    const parsed = JSON.parse(raw) as Partial<RateLimitState>;
    return {
      attempts: typeof parsed.attempts === 'number' ? parsed.attempts : 0,
      lockUntil: typeof parsed.lockUntil === 'number' ? parsed.lockUntil : 0,
    };
  } catch {
    return { attempts: 0, lockUntil: 0 };
  }
}

function writeRateLimit(state: RateLimitState) {
  try {
    sessionStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(state));
  } catch {
    // ignore storage restrictions
  }
}

function clearRateLimit() {
  try {
    sessionStorage.removeItem(RATE_LIMIT_KEY);
  } catch {
    // ignore storage restrictions
  }
}

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : '';

  if (msg === 'ACCOUNT_SUSPENDED') {
    return 'This administrator account has been suspended. Contact the Super Administrator for assistance.';
  }

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please verify your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts detected. Access is temporarily restricted — please wait a few minutes or reset your password.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in the Firebase Console for this project. Enable it under Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection and try again.';
    default:
      return msg && !msg.includes('Firebase:')
        ? msg
        : 'Unable to sign in right now. Please check your credentials and try again.';
  }
}

export const AdminLoginPage: React.FC = () => {
  const {
    authReady,
    user,
    isStaff,
    effectiveRole,
    accountSuspended,
    signInWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    reloadAuthUser,
    logout,
    settings,
  } = usePortal();

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [remainingLock, setRemainingLock] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (authReady && isStaff) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [authReady, isStaff, navigate]);

  useEffect(() => {
    const syncCountdown = () => {
      const state = readRateLimit();
      const left = Math.max(0, Math.ceil((state.lockUntil - Date.now()) / 1000));
      setRemainingLock(left);
    };
    syncCountdown();
    const timer = window.setInterval(syncCountdown, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const isLocked = remainingLock > 0;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid administrator email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Please enter your password (at least 6 characters).');
      return;
    }

    const currentGuard = readRateLimit();
    if (currentGuard.lockUntil > Date.now()) {
      const left = Math.ceil((currentGuard.lockUntil - Date.now()) / 1000);
      setRemainingLock(left);
      setError(`Too many failed attempts. Please wait ${left}s before trying again.`);
      return;
    }

    setBusy(true);
    try {
      await signInWithEmail(trimmedEmail, password, rememberSession);
      clearRateLimit();
      setRemainingLock(0);
      setPassword('');
    } catch (err) {
      const nextAttempts = currentGuard.attempts + 1;
      if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
        const lockUntil = Date.now() + LOCKOUT_SECONDS * 1000;
        writeRateLimit({ attempts: 0, lockUntil });
        setRemainingLock(LOCKOUT_SECONDS);
        setError(
          `Too many unsuccessful sign-in attempts. For security, login is paused for ${LOCKOUT_SECONDS} seconds.`
        );
      } else {
        writeRateLimit({ attempts: nextAttempts, lockUntil: 0 });
        setError(mapAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter the email address associated with your administrator account.');
      return;
    }

    setBusy(true);
    try {
      await sendPasswordReset(trimmedEmail);
      setInfoMsg(
        'If an administrator account exists for that email address, a password reset link has been sent. Please check your inbox and spam folder.'
      );
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
        setInfoMsg(
          'If an administrator account exists for that email address, a password reset link has been sent. Please check your inbox and spam folder.'
        );
      } else {
        setError(mapAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      await resendVerificationEmail();
      setInfoMsg('Verification email sent. Open the link in your inbox, then click “I’ve Verified My Email”.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerification = async () => {
    setError(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const verified = await reloadAuthUser();
      if (!verified) {
        setError('Your email address is not yet verified. Please click the verification link sent to your inbox and try again.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const renderAuthenticatedGate = () => {
    if (!user) return null;

    if (!user.emailVerified) {
      return (
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-sm">
            <p className="font-semibold flex items-center gap-2 mb-1">
              <Mail className="w-4 h-4 text-amber-700" />
              Verify Your Email Address
            </p>
            <p className="text-xs leading-relaxed text-amber-900">
              Signed in as <strong>{user.email}</strong>. Database security rules require a verified email address before granting access to the Administration Dashboard.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleResendVerification()}
            className="w-full py-3 rounded-full ig-gradient text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity inline-flex items-center justify-center gap-2 min-h-[44px]"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            Send Verification Email
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCheckVerification()}
            className="w-full py-3 rounded-full border border-[#E5E7EB] text-[#111827] text-sm font-medium hover:bg-[#F1F2F4] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" /> I’ve Verified My Email
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full py-3 rounded-full border border-[#E5E7EB] text-[#6B7280] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#F1F2F4] hover:text-[#111827] transition-colors min-h-[44px]"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      );
    }

    if (accountSuspended) {
      return (
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-sm">
            <p className="font-semibold mb-1">Account Suspended</p>
            <p className="text-xs leading-relaxed">
              Your account (<strong>{user.email}</strong>) is currently suspended. Contact the Super Administrator ({SUPER_ADMIN_EMAIL}) to restore access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full py-3 rounded-full border border-[#E5E7EB] text-[#111827] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#F1F2F4] transition-colors min-h-[44px]"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="p-4 rounded-2xl bg-[#F1F2F4] border border-[#E5E7EB] text-[#111827] text-sm">
          <p className="font-semibold text-[#111827] mb-1">Access Not Yet Assigned</p>
          <p className="text-xs text-[#6B7280] leading-relaxed">
            Signed in as <strong className="text-[#111827]">{user.email}</strong>, which does not currently hold an active editorial role. Share your UID below with the Super Administrator ({SUPER_ADMIN_EMAIL}) so they can assign your role in Users &amp; Permissions.
          </p>
          <p className="font-mono-data text-[11px] mt-2.5 break-all text-[#3156A6]">
            UID: {user.uid}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full py-3 rounded-full border border-[#E5E7EB] text-[#111827] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#F1F2F4] transition-colors min-h-[44px]"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    );
  };

  const logoSrc = safeUrl(settings.logoUrl);

  return (
    <div className="surface-ig-hero min-h-[100svh] flex items-center justify-center p-5 sm:p-8 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#3156A6]/35 blur-3xl animate-float-slow"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#F4726B]/28 blur-3xl animate-float-delayed"
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_PREMIUM }}
        className="relative w-full max-w-[440px] bg-white rounded-3xl p-8 sm:p-10 shadow-2xl"
      >
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] mb-7 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Return to Public Portal
        </Link>

        {/* Platform Brand Identity */}
        <div className="flex items-center gap-3.5 mb-7 pb-6 border-b border-[#E5E7EB]">
          {logoSrc ? (
            <div className="story-ring rounded-2xl p-[2px] shrink-0">
              <img
                src={logoSrc}
                alt={settings.leaderName}
                className="h-11 w-11 rounded-[14px] object-contain bg-white p-1"
              />
            </div>
          ) : (
            <div className="w-12 h-12 rounded-2xl ig-gradient text-white flex items-center justify-center shrink-0 shadow-ig-glow">
              <ShieldCheck className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="font-semibold text-[15px] text-[#111827] leading-tight truncate tracking-tight">
              {settings.leaderName}
            </p>
            <p className="text-[11px] text-[#8B5CF6] uppercase tracking-[0.14em] font-semibold truncate mt-0.5">
              {settings.wardName} · {settings.constituency}
            </p>
          </div>
        </div>

        <h1 className="type-editorial-serif text-3xl text-[#111827] mb-2 tracking-tight">
          {mode === 'forgot' ? 'Reset Password' : 'Administrator Login'}
        </h1>
        <p className="text-sm text-[#6B7280] leading-relaxed mb-6">
          {mode === 'forgot'
            ? 'Enter your administrator email address to receive a secure password reset link.'
            : 'Sign in with your authorized email and password to manage platform content, locations, projects, and reports.'}
        </p>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key="err"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              role="alert"
              className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs mb-5 leading-relaxed"
            >
              {error}
            </motion.div>
          )}
          {infoMsg && (
            <motion.div
              key="info"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              role="status"
              className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs mb-5 leading-relaxed flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              <span>{infoMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {user && !effectiveRole ? (
          renderAuthenticatedGate()
        ) : mode === 'forgot' ? (
          <form onSubmit={handlePasswordReset} className="space-y-4" noValidate>
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-[#111827] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-4 py-3 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#8B5CF6] transition-colors min-h-[44px]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full ig-gradient text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity inline-flex items-center justify-center gap-2 min-h-[46px] shadow-ig-glow"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Sending Reset Link...
                </>
              ) : (
                'Send Password Reset Link'
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfoMsg(null);
              }}
              className="w-full py-2 text-xs font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors"
            >
              &larr; Back to Administrator Login
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4" noValidate>
            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-[#111827] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter administrator email"
                  className="w-full pl-10 pr-4 py-3 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#8B5CF6] transition-colors min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="admin-password" className="block text-xs font-semibold text-[#111827]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError(null);
                    setInfoMsg(null);
                  }}
                  className="text-xs font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-11 py-3 bg-[#F1F2F4] border border-transparent rounded-xl text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#8B5CF6] transition-colors min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#9CA3AF] hover:text-[#111827] rounded-lg"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#6B7280] cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
                className="rounded border-[#E5E7EB] text-[#8B5CF6] focus:ring-[#8B5CF6]"
              />
              Remember session on this device
            </label>

            <button
              type="submit"
              disabled={busy || !authReady || isLocked}
              className="w-full py-3 rounded-full ig-gradient text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity inline-flex items-center justify-center gap-2 min-h-[46px] shadow-ig-glow"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Signing In...
                </>
              ) : isLocked ? (
                `Temporarily Locked (${remainingLock}s)`
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        )}

        <p className="text-[11px] text-[#9CA3AF] mt-7 leading-relaxed border-t border-[#E5E7EB] pt-5">
          Protected by Firebase Authentication and database security rules. Public visitors cannot access administrative functions or assign themselves privileges.
        </p>
      </motion.div>
    </div>
  );
};
