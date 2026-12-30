import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, LogOut } from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { SUPER_ADMIN_EMAIL } from '../../lib/types';

export const AdminLoginPage: React.FC = () => {
  const { authReady, user, isStaff, effectiveRole, signInWithGoogle, logout, settings } =
    usePortal();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (authReady && isStaff) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [authReady, isStaff, navigate]);

  const handleLogin = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-gradient flex items-center justify-center p-5 relative overflow-hidden">
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#E6007E]/20 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#7025D6]/25 blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md bg-white border border-[#E4E9F2] rounded-2xl p-8 md:p-10 shadow-2xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#1554C7] hover:text-[#E6007E] font-semibold mb-8 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Return to Public Portal
        </Link>

        <div className="w-12 h-12 rounded-xl bg-brand-gradient text-white flex items-center justify-center mb-5 shadow-md">
          <Lock className="w-5 h-5" />
        </div>

        <h1 className="font-serif-display text-3xl font-semibold text-[#071B63] mb-2">
          Administration Login
        </h1>
        <p className="text-sm text-[#68738A] leading-relaxed mb-6">
          Sign in securely with an authorized Google account to manage {settings.wardName} records, locations, news, projects, media, and reports.
        </p>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs mb-5">
            {error}
          </div>
        )}

        {user && !effectiveRole ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#F5F7FC] border border-[#E4E9F2] text-[#17213A] text-sm">
              <p className="font-semibold text-[#071B63] mb-1">Access Not Yet Assigned</p>
              <p className="text-xs text-[#68738A] leading-relaxed">
                Signed in as <strong className="text-[#17213A]">{user.email}</strong>, which does not currently hold an active editorial role. Ask the Super Admin ({SUPER_ADMIN_EMAIL}) to assign your account UID in Users &amp; Permissions.
              </p>
              <p className="font-mono-data text-[11px] mt-2 break-all text-[#1554C7]">
                UID: {user.uid}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full py-2.5 rounded-lg border border-[#E4E9F2] text-[#071B63] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#F5F7FC] transition-colors"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy || !authReady}
            onClick={handleLogin}
            className="w-full py-3 rounded-lg bg-[#1554C7] text-white text-sm font-semibold hover:bg-[#071B63] disabled:opacity-60 transition-colors shadow-sm"
          >
            {busy ? 'Signing in...' : 'Sign In with Google'}
          </button>
        )}

        <p className="text-[11px] text-[#68738A] mt-6 leading-relaxed">
          Role-based access control is enforced by database security rules. Public visitors never receive administrative privileges.
        </p>
      </div>
    </div>
  );
};
