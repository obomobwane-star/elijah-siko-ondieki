import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  X,
} from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { EASE_PREMIUM } from './MotionPrimitives';

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const raw = err instanceof Error ? err.message : String(err || '');
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  if (raw === 'ACCOUNT_SUSPENDED') {
    return 'This account has been suspended. Please contact the portal administrator.';
  }
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Google sign-in is blocked for "${host}". Please add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not yet enabled in Firebase Console → Authentication → Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In instead.';
    case 'auth/account-exists-with-different-credential':
      return 'An account with this email already exists using another sign-in method. Try signing in with email and password.';
    case 'auth/weak-password':
      return 'Please choose a password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window was closed before completing.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Please allow pop-ups for this site or sign in with email.';
    case 'auth/web-storage-unsupported':
      return 'Your browser is blocking storage needed for Google sign-in. Allow cookies for this site or try email sign-in.';
    case 'auth/network-request-failed':
      return 'Network error during sign-in. Please check your internet connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/internal-error':
      return `Google sign-in failed due to a configuration or browser issue (${code}). Confirm "${host}" is in Firebase Authorized domains, or sign in with email.`;
    default:
      break;
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return `Google sign-in is blocked for "${host}". Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Google sign-in is not yet enabled in Firebase Console → Authentication → Sign-in method.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Pop-up was blocked by your browser. Please allow pop-ups or sign in with email.';
  }
  if (raw.includes('auth/popup-closed-by-user') || raw.includes('auth/cancelled-popup-request')) {
    return 'Sign-in window was closed before completing.';
  }
  return code
    ? `Could not complete sign-in (${code}). Please try email sign-in or check your connection.`
    : 'Could not complete sign-in. Please check your connection and try again.';
}

export const CommunityAuthModal: React.FC = () => {
  const {
    user,
    communityAuthOpen,
    communityAuthReason,
    closeCommunityAuth,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    reloadAuthUser,
    logout,
    settings,
  } = usePortal();

  const [mode, setMode] = useState<'signin' | 'register' | 'reset'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const needsVerification = Boolean(user && !user.emailVerified);

  useEffect(() => {
    if (!communityAuthOpen) return;
    setError(null);
    setInfo(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCommunityAuth();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [communityAuthOpen, closeCommunityAuth]);

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await signInWithGoogle();
      closeCommunityAuth();
    } catch (err) {
      console.error('[auth] Google sign-in error:', err);
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'reset') {
        await sendPasswordReset(email.trim());
        setInfo('Password reset link sent. Please check your email inbox.');
      } else if (mode === 'register') {
        if (displayName.trim().length < 2) {
          setError('Please enter your name so community members recognize you.');
          setBusy(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        await registerWithEmail(displayName.trim(), email.trim(), password);
        setInfo('Account created! Please click the verification link we emailed you.');
      } else {
        if (!password) {
          setError('Please enter your password.');
          setBusy(false);
          return;
        }
        await signInWithEmail(email.trim(), password, true);
        closeCommunityAuth();
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await resendVerificationEmail();
      setInfo('Verification email sent. Check your inbox and spam folder.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const ok = await reloadAuthUser();
      if (ok) {
        closeCommunityAuth();
      } else {
        setError('Your email is not verified yet. Click the link in your inbox, then try again.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {communityAuthOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[150] bg-[#111827]/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="community-auth-title"
          onClick={closeCommunityAuth}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: EASE_PREMIUM }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-3xl shadow-2xl border border-[#E5E7EB] overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-[#F1F2F4]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8B5CF6]">
                  {settings.wardName} Community
                </p>
                <h2
                  id="community-auth-title"
                  className="font-display text-2xl font-bold text-[#111827] mt-1 leading-tight"
                >
                  {needsVerification
                    ? 'Verify your email'
                    : mode === 'register'
                      ? 'Create an account'
                      : mode === 'reset'
                        ? 'Reset password'
                        : 'Join the conversation'}
                </h2>
                {communityAuthReason && !needsVerification && (
                  <p className="text-xs text-[#6B7280] mt-1 leading-relaxed">
                    {communityAuthReason}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeCommunityAuth}
                aria-label="Close sign-in modal"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#6B7280] hover:bg-[#F1F2F4] hover:text-[#111827] transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              {error && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {info && (
                <div
                  role="status"
                  className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs leading-relaxed"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{info}</span>
                </div>
              )}

              {needsVerification ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E5E7EB] flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#8B5CF6]/10 text-[#8B5CF6] flex items-center justify-center shrink-0">
                      <MailCheck className="w-5 h-5" />
                    </div>
                    <div className="text-xs text-[#374151] leading-relaxed">
                      <p className="font-semibold text-[#111827] mb-0.5">
                        One quick step before posting
                      </p>
                      <p>
                        We sent a verification link to{' '}
                        <span className="font-semibold text-[#111827]">{user?.email}</span>. Click it
                        to unlock commenting, replies, and likes.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCheckVerified}
                    className="w-full min-h-[44px] rounded-xl ig-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    I&apos;ve verified my email
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleResend}
                      className="text-xs font-semibold text-[#3156A6] hover:text-[#8B5CF6] transition-colors"
                    >
                      Resend verification email
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        await logout();
                        closeCommunityAuth();
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#111827] transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign out
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Google Sign-In */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogle}
                    className="w-full min-h-[44px] px-4 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] text-[#111827] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    Continue with Google
                  </button>

                  <div className="my-4 flex items-center gap-3">
                    <span className="h-px flex-1 bg-[#E5E7EB]" />
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#9CA3AF]">
                      or email
                    </span>
                    <span className="h-px flex-1 bg-[#E5E7EB]" />
                  </div>

                  {/* Email Form */}
                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    {mode === 'register' && (
                      <div>
                        <label
                          htmlFor="community-display-name"
                          className="block text-xs font-semibold text-[#374151] mb-1"
                        >
                          Full Name
                        </label>
                        <input
                          id="community-display-name"
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="e.g. Mary Moraa"
                          maxLength={80}
                          autoComplete="name"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#D1D5DB] text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40 focus:border-[#8B5CF6]"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="community-email"
                        className="block text-xs font-semibold text-[#374151] mb-1"
                      >
                        Email Address
                      </label>
                      <input
                        id="community-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#D1D5DB] text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40 focus:border-[#8B5CF6]"
                      />
                    </div>

                    {mode !== 'reset' && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label
                            htmlFor="community-password"
                            className="block text-xs font-semibold text-[#374151]"
                          >
                            Password
                          </label>
                          {mode === 'signin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setMode('reset');
                                setError(null);
                                setInfo(null);
                              }}
                              className="text-[11px] font-medium text-[#3156A6] hover:text-[#8B5CF6]"
                            >
                              Forgot?
                            </button>
                          )}
                        </div>
                        <input
                          id="community-password"
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter password'}
                          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#D1D5DB] text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40 focus:border-[#8B5CF6]"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[44px] rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                      {mode === 'register'
                        ? 'Create Community Account'
                        : mode === 'reset'
                          ? 'Send Reset Link'
                          : 'Sign In'}
                    </button>
                  </form>

                  <div className="mt-4 text-center text-xs text-[#6B7280]">
                    {mode === 'signin' && (
                      <p>
                        New here?{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setMode('register');
                            setError(null);
                            setInfo(null);
                          }}
                          className="font-semibold text-[#8B5CF6] hover:underline"
                        >
                          Create an account
                        </button>
                      </p>
                    )}
                    {mode === 'register' && (
                      <p>
                        Already have an account?{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setMode('signin');
                            setError(null);
                            setInfo(null);
                          }}
                          className="font-semibold text-[#8B5CF6] hover:underline"
                        >
                          Sign in
                        </button>
                      </p>
                    )}
                    {mode === 'reset' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          setError(null);
                          setInfo(null);
                        }}
                        className="font-semibold text-[#8B5CF6] hover:underline"
                      >
                        Back to sign in
                      </button>
                    )}
                  </div>

                  <p className="mt-4 text-[11px] text-[#9CA3AF] text-center leading-relaxed">
                    Community accounts can like, comment, and reply on public posts. Staff and admin
                    access is managed separately.
                  </p>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
