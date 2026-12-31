import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  Camera,
  Compass,
  FileText,
  FolderKanban,
  Home,
  Images,
  LayoutGrid,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  Newspaper,
  PlaySquare,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { EASE_PREMIUM, PageTransition, ScrollProgressBar } from './MotionPrimitives';
import { GlobalSearchModal } from './GlobalSearchModal';
import { CommunityAuthModal } from './CommunityAuthModal';
import { safeUrl } from '../lib/utils';
import { getCanonicalUrl } from '../lib/siteConfig';

interface NavEntry {
  to: string;
  label: string;
  matchPrefixes: string[];
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  desc?: string;
}

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings, locations, isStaff, navLabel, user, openCommunityAuth, logout } = usePortal();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();

  const portraitSrc = safeUrl(settings.portraitUrl);
  const logoSrc = safeUrl(settings.logoUrl);
  const avatarSrc = portraitSrc || logoSrc;
  const shortWordmark = settings.leaderName.replace(/^Hon\.\s*/i, '');
  const initials = shortWordmark
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const primaryNav: NavEntry[] = [
    { to: '/', label: navLabel('home') || 'Home', matchPrefixes: ['/'], icon: Home, desc: 'Platform showcase' },
    { to: '/feed', label: 'Feed', matchPrefixes: ['/feed', '/posts'], icon: LayoutGrid, desc: 'Community social stream' },
    { to: '/photos', label: 'Photos', matchPrefixes: ['/photos'], icon: Camera, desc: 'Photo posts & comments' },
    { to: '/videos', label: 'Videos', matchPrefixes: ['/videos', '/video-gallery'], icon: PlaySquare, desc: 'Speeches & clips' },
    { to: '/about', label: navLabel('about') || 'About', matchPrefixes: ['/about', '/leadership-journey'], icon: UserRound, desc: 'Profile & journey' },
    { to: '/vision', label: 'Vision & Agenda', matchPrefixes: ['/vision', '/development-agenda'], icon: Sparkles, desc: 'Priorities & proposals' },
    { to: '/news', label: navLabel('news') || 'News', matchPrefixes: ['/news'], icon: Newspaper, desc: 'Articles & updates' },
    { to: '/activities', label: navLabel('activities') || 'Activities', matchPrefixes: ['/activities'], icon: CalendarDays, desc: 'Community chronicle' },
    { to: '/projects', label: navLabel('projects') || 'Projects', matchPrefixes: ['/projects'], icon: FolderKanban, desc: 'Development register' },
    { to: '/locations', label: 'Locations', matchPrefixes: ['/locations', '/esise-ward'], icon: MapPin, desc: 'Esise Ward map & areas' },
    { to: '/polling-centres', label: 'Polling Centres', matchPrefixes: ['/polling-centres'], icon: Compass, desc: '23 electoral centres' },
    { to: '/gallery', label: 'Gallery', matchPrefixes: ['/gallery', '/photo-gallery'], icon: Images, desc: 'Classic archive grid' },
    { to: '/documents', label: 'Documents', matchPrefixes: ['/documents', '/reports'], icon: FileText, desc: 'Reports & exports' },
    { to: '/contact', label: navLabel('contact') || 'Contact', matchPrefixes: ['/contact'], icon: Mail, desc: 'Reach the office' },
  ];

  const mobileBottomTabs: NavEntry[] = [
    { to: '/', label: 'Home', matchPrefixes: ['/'], icon: Home },
    { to: '/feed', label: 'Feed', matchPrefixes: ['/feed', '/posts'], icon: LayoutGrid },
    { to: '/photos', label: 'Photos', matchPrefixes: ['/photos'], icon: Camera },
    { to: '/news', label: 'News', matchPrefixes: ['/news'], icon: Newspaper },
    { to: '/videos', label: 'Videos', matchPrefixes: ['/videos', '/video-gallery'], icon: PlaySquare },
  ];

  const isRouteActive = (entry: NavEntry) => {
    if (entry.to === '/') return location.pathname === '/';
    return entry.matchPrefixes.some(
      (prefix) => prefix !== '/' && (location.pathname === prefix || location.pathname.startsWith(`${prefix}/`))
    );
  };

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  useEffect(() => {
    const canonicalUrl = getCanonicalUrl(location.pathname);
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    const setMeta = (selector: string, attr: string, key: string, content: string) => {
      let tag = document.querySelector<HTMLMetaElement>(selector);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    const pageTitle = settings.seoTitle || settings.siteTitle;
    const pageDesc = settings.seoDescription || settings.tagline;
    if (pageTitle) {
      document.title = pageTitle;
      setMeta('meta[property="og:title"]', 'property', 'og:title', pageTitle);
      setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle);
    }
    if (pageDesc) {
      setMeta('meta[name="description"]', 'name', 'description', pageDesc);
      setMeta('meta[property="og:description"]', 'property', 'og:description', pageDesc);
      setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', pageDesc);
    }
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  }, [location.pathname, settings.seoTitle, settings.seoDescription, settings.siteTitle, settings.tagline]);

  if (settings.maintenanceMode && !isStaff) {
    return (
      <div className="min-h-[100svh] flex items-center justify-center surface-ig-hero text-white px-6 py-12">
        <div className="max-w-lg w-full rounded-3xl glass-card-dark p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ig-gradient text-white shadow-ig-glow">
            <Lock className="h-6 w-6" />
          </div>
          <p className="mt-5 text-xs font-semibold tracking-[0.18em] uppercase text-[#C6A46A]">
            Scheduled Portal Update
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
            {settings.leaderName}
          </h1>
          <p className="mt-3 text-sm text-white/75 leading-relaxed">
            {settings.maintenanceMessage ||
              'This public portal is currently undergoing scheduled updates. Please check back shortly.'}
          </p>
          <div className="mt-8 pt-6 border-t border-white/12">
            <Link
              to="/admin/login"
              className="text-sm font-semibold text-[#F4726B] hover:text-white transition-colors"
            >
              Administrator Sign In &rarr;
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const banner = settings.announcementBanner;
  const socialEntries = [
    { label: 'Facebook', url: safeUrl(settings.socialLinks?.facebook) },
    { label: 'X', url: safeUrl(settings.socialLinks?.twitter) },
    { label: 'YouTube', url: safeUrl(settings.socialLinks?.youtube) },
    { label: 'Instagram', url: safeUrl(settings.socialLinks?.instagram) },
    { label: 'WhatsApp', url: safeUrl(settings.socialLinks?.whatsapp) },
  ].filter((s) => Boolean(s.url));

  return (
    <div className="min-h-[100svh] flex bg-[#FAF9F6] text-[#111827]">
      <ScrollProgressBar tone="ig" />

      {/* Desktop Fixed Instagram-Inspired Left Sidebar */}
      <aside
        className="hidden lg:flex fixed top-0 left-0 bottom-0 w-[252px] z-40 bg-white border-r border-[#E5E7EB] flex-col px-3.5 py-5"
        aria-label="Primary Sidebar Navigation"
      >
        {/* Brand Identity + Profile Avatar with Story Ring */}
        <Link
          to="/"
          className="flex items-center gap-3 px-2.5 py-2 rounded-2xl hover:bg-[#F1F2F4]/80 transition-colors mb-4 group"
        >
          <span className="w-11 h-11 rounded-full p-[2.5px] story-ring shrink-0 group-hover:scale-105 transition-transform">
            <span className="w-full h-full rounded-full bg-white p-[1.5px] flex items-center justify-center overflow-hidden">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={settings.leaderName}
                  className="w-full h-full rounded-full object-cover object-top"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="w-full h-full rounded-full bg-[#111827] text-white text-xs font-bold flex items-center justify-center tracking-wide">
                  {initials || 'ES'}
                </span>
              )}
            </span>
          </span>
          <div className="min-w-0">
            <p className="font-display text-[15px] font-bold text-[#111827] leading-tight truncate">
              {shortWordmark}
            </p>
            <p className="text-[11px] text-[#6B7280] font-medium truncate mt-0.5">
              {settings.wardName}
            </p>
          </div>
        </Link>

        {/* Quick Global Search Trigger */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="mx-1 mb-3 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F1F2F4] hover:bg-[#E5E7EB]/80 text-[#6B7280] text-[13px] font-medium transition-colors"
        >
          <span className="inline-flex items-center gap-2.5">
            <Search className="w-4 h-4 text-[#6B7280]" strokeWidth={2} />
            <span>Search...</span>
          </span>
          <kbd className="text-[10px] font-mono-data px-1.5 py-0.5 rounded bg-white text-[#6B7280] border border-[#E5E7EB]">
            ⌘K
          </kbd>
        </button>

        {/* Icon-Based Navigation Links */}
        <nav className="flex-1 overflow-y-auto space-y-0.5 no-scrollbar px-0.5" aria-label="Main Menu">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] transition-all duration-200 group ${
                  active
                    ? 'text-[#111827] font-semibold bg-[#F1F2F4]'
                    : 'text-[#4B5563] font-medium hover:bg-[#F1F2F4]/70 hover:text-[#111827]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ duration: 0.24, ease: EASE_PREMIUM }}
                    className="absolute left-0 top-2 bottom-2 w-[3.5px] rounded-full ig-gradient"
                  />
                )}
                <Icon
                  className={`w-[19px] h-[19px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    active ? 'text-[#8B5CF6]' : 'text-[#6B7280] group-hover:text-[#111827]'
                  }`}
                  strokeWidth={active ? 2.3 : 1.8}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Community Account & Admin Portal Links */}
        <div className="pt-3 mt-2 border-t border-[#E5E7EB] space-y-1">
          {user ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-full bg-[#111827] text-white text-[10px] font-bold flex items-center justify-center shrink-0 overflow-hidden">
                  {safeUrl(user.photoURL || undefined) ? (
                    <img
                      src={safeUrl(user.photoURL || undefined)}
                      alt={user.displayName || 'Account'}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    (user.displayName || user.email || 'U').charAt(0).toUpperCase()
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#111827] truncate">
                    {user.displayName || user.email?.split('@')[0]}
                  </p>
                  {!user.emailVerified && (
                    <button
                      type="button"
                      onClick={() => openCommunityAuth('Please verify your email address.')}
                      className="text-[10px] font-semibold text-amber-600 hover:underline block"
                    >
                      Verify email
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                title="Sign out"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111827] shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openCommunityAuth('Sign in with Google or email to like and comment.')}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold text-[#8B5CF6] hover:bg-[#8B5CF6]/10 transition-colors"
            >
              <LogIn className="w-[18px] h-[18px] shrink-0" />
              <span className="truncate">Sign In / Join</span>
            </button>
          )}
          <Link
            to={isStaff ? '/admin/dashboard' : '/admin/login'}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium text-[#4B5563] hover:bg-[#F1F2F4] hover:text-[#111827] transition-colors"
          >
            <ShieldCheck className="w-[18px] h-[18px] text-[#3156A6] shrink-0" />
            <span className="truncate">{isStaff ? 'Admin Dashboard' : 'Admin Portal'}</span>
          </Link>
        </div>
      </aside>

      {/* Mobile Compact Translucent Top Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 pt-safe glass-light border-b border-[#E5E7EB]/80">
        <div className="h-[56px] px-4 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full p-[2px] story-ring shrink-0">
              <span className="w-full h-full rounded-full bg-white p-[1.5px] flex items-center justify-center overflow-hidden">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={settings.leaderName}
                    className="w-full h-full rounded-full object-cover object-top"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="w-full h-full rounded-full bg-[#111827] text-white text-[10px] font-bold flex items-center justify-center">
                    {initials || 'ES'}
                  </span>
                )}
              </span>
            </span>
            <div className="min-w-0">
              <p className="font-display text-[15px] font-bold text-[#111827] leading-tight truncate">
                {shortWordmark}
              </p>
              <p className="text-[10px] text-[#6B7280] font-medium truncate">
                {settings.wardName}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search portal"
              className="w-10 h-10 rounded-full flex items-center justify-center text-[#111827] hover:bg-[#F1F2F4] transition-colors"
            >
              <Search className="w-5 h-5" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="w-10 h-10 rounded-full flex items-center justify-center text-[#111827] hover:bg-[#F1F2F4] transition-colors"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Full Navigation Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.24, ease: EASE_PREMIUM }}
            className="lg:hidden fixed inset-0 z-[55] bg-white flex flex-col pt-safe pb-safe"
            role="dialog"
            aria-modal="true"
            aria-label="All Sections"
          >
            <div className="h-[56px] px-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <span className="font-display text-base font-bold text-[#111827]">Explore Portal</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#111827] hover:bg-[#F1F2F4]"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
              {primaryNav.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-3.5 px-3.5 py-3 rounded-2xl transition-colors min-h-[48px] ${
                      active ? 'ig-gradient-soft text-[#111827]' : 'hover:bg-[#F1F2F4] text-[#374151]'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? 'ig-gradient text-white shadow-sm' : 'bg-[#F1F2F4] text-[#4B5563]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${active ? 'font-bold text-[#111827]' : 'font-semibold text-[#111827]'}`}>
                        {item.label}
                      </p>
                      {item.desc && <p className="text-[11px] text-[#6B7280]">{item.desc}</p>}
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                  </Link>
                );
              })}

              <div className="pt-4 mt-3 border-t border-[#E5E7EB] space-y-2.5">
                {user ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      setMenuOpen(false);
                    }}
                    className="flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-[#F1F2F4] text-[#111827] text-sm font-semibold min-h-[48px]"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out ({user.displayName || user.email?.split('@')[0]})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      openCommunityAuth('Sign in with Google or email to like and comment.');
                    }}
                    className="flex items-center justify-center gap-2 w-full py-3 rounded-2xl ig-gradient text-white text-sm font-semibold min-h-[48px]"
                  >
                    <LogIn className="w-4 h-4" />
                    Sign In / Join Community
                  </button>
                )}
                <Link
                  to={isStaff ? '/admin/dashboard' : '/admin/login'}
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-[#111827] text-white text-sm font-semibold min-h-[48px]"
                >
                  <ShieldCheck className="w-4 h-4 text-[#C6A46A]" />
                  {isStaff ? 'Admin Dashboard' : 'Admin Portal'}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area (Offset by Fixed Sidebar on Desktop) */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-[252px] pt-[calc(56px+env(safe-area-inset-top,0px))] lg:pt-0 pb-[calc(68px+env(safe-area-inset-bottom,0px))] lg:pb-0">
        {banner?.enabled && banner.text && (
          <div className="bg-[#111827] text-white text-xs px-4 py-2.5 border-b border-white/10">
            <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
              <span className="inline-flex items-center gap-1.5 font-medium text-white/95">
                <Megaphone className="h-3.5 w-3.5 text-[#F4726B]" />
                {banner.text}
              </span>
              {banner.linkUrl && (
                <Link
                  to={banner.linkUrl}
                  className="inline-flex items-center gap-1 font-semibold text-[#C6A46A] hover:text-white underline-offset-2 hover:underline"
                >
                  {banner.linkLabel || 'Learn more'} <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </div>
        )}

        {settings.maintenanceMode && isStaff && (
          <div className="bg-[#C6A46A] text-[#111827] text-xs font-semibold px-4 py-1.5 text-center">
            Maintenance Mode is active — visible only to signed-in staff. Turn off in Website CMS when ready.
          </div>
        )}

        <main className="flex-1 w-full">
          <PageTransition routeKey={location.pathname}>{children}</PageTransition>
        </main>

        {/* Rich Editorial Footer */}
        <footer className="bg-white border-t border-[#E5E7EB] text-[#111827]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-14 pb-10">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-8 lg:gap-10 pb-10 border-b border-[#E5E7EB]">
              <div className="col-span-2 sm:col-span-4 lg:col-span-2 pr-4">
                <div className="flex items-center gap-3 mb-3">
                  <span className="w-10 h-10 rounded-full p-[2px] story-ring shrink-0">
                    <span className="w-full h-full rounded-full bg-white p-[1.5px] flex items-center justify-center overflow-hidden">
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={settings.leaderName}
                          className="w-full h-full rounded-full object-cover object-top"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="w-full h-full rounded-full bg-[#111827] text-white text-[10px] font-bold flex items-center justify-center">
                          {initials || 'ES'}
                        </span>
                      )}
                    </span>
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold tracking-tight text-[#111827]">
                      {settings.leaderName}
                    </p>
                    <p className="text-[11px] font-medium text-[#6B7280]">
                      {settings.position} · {settings.wardName}
                    </p>
                  </div>
                </div>
                <p className="text-[13px] text-[#6B7280] leading-relaxed mt-3 max-w-sm">
                  {settings.footerText ||
                    `Official leadership platform, interactive community feed, and verified public register serving ${settings.wardName}, ${settings.county}.`}
                </p>
                {socialEntries.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {socialEntries.map((s) => (
                      <a
                        key={s.label}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-full bg-[#F1F2F4] hover:bg-[#111827] hover:text-white text-xs font-semibold text-[#111827] transition-colors"
                      >
                        {s.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-bold text-[#111827] mb-3.5 uppercase tracking-wider">
                  Locations
                </h3>
                <ul className="space-y-2.5 text-[13px] text-[#6B7280]">
                  <li><Link to="/locations" className="hover:text-[#3156A6] transition-colors">All Locations &amp; Map</Link></li>
                  {locations.map((loc) => (
                    <li key={loc.id}>
                      <Link to={`/locations/${loc.slug}`} className="hover:text-[#3156A6] transition-colors">
                        {loc.name}
                      </Link>
                    </li>
                  ))}
                  <li><Link to="/polling-centres" className="hover:text-[#3156A6] transition-colors">Polling Centres</Link></li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold text-[#111827] mb-3.5 uppercase tracking-wider">
                  Updates
                </h3>
                <ul className="space-y-2.5 text-[13px] text-[#6B7280]">
                  <li><Link to="/news" className="hover:text-[#3156A6] transition-colors">News &amp; Articles</Link></li>
                  <li><Link to="/activities" className="hover:text-[#3156A6] transition-colors">Activities</Link></li>
                  <li><Link to="/projects" className="hover:text-[#3156A6] transition-colors">Projects</Link></li>
                  <li><Link to="/vision" className="hover:text-[#3156A6] transition-colors">Vision &amp; Agenda</Link></li>
                  <li><Link to="/documents" className="hover:text-[#3156A6] transition-colors">Documents &amp; Reports</Link></li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold text-[#111827] mb-3.5 uppercase tracking-wider">
                  Media &amp; Office
                </h3>
                <ul className="space-y-2.5 text-[13px] text-[#6B7280]">
                  <li><Link to="/feed" className="hover:text-[#3156A6] transition-colors">Community Feed</Link></li>
                  <li><Link to="/photos" className="hover:text-[#3156A6] transition-colors">Photo Feed</Link></li>
                  <li><Link to="/videos" className="hover:text-[#3156A6] transition-colors">Video Feed</Link></li>
                  <li><Link to="/gallery" className="hover:text-[#3156A6] transition-colors">Photo Gallery</Link></li>
                  <li><Link to="/about" className="hover:text-[#3156A6] transition-colors">About Elijah</Link></li>
                  <li><Link to="/contact" className="hover:text-[#3156A6] transition-colors">Contact Office</Link></li>
                  <li>
                    <Link
                      to={isStaff ? '/admin/dashboard' : '/admin/login'}
                      className="text-[#3156A6] hover:text-[#8B5CF6] transition-colors font-semibold"
                    >
                      {isStaff ? 'Admin Dashboard' : 'Admin Portal'}
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#6B7280]">
              <p>
                &copy; {new Date().getFullYear()} {settings.footerCopyright || `${settings.leaderName} — Official Platform`}. {settings.constituency}, {settings.county}.
              </p>
              <p>Preliminary geographical records marked pending official confirmation.</p>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Instagram-Inspired Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-xl border-t border-[#E5E7EB] pb-safe"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-5 h-[60px] px-1">
          {mobileBottomTabs.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item);
            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex flex-col items-center justify-center gap-1 relative min-h-[44px]"
              >
                {active && (
                  <motion.span
                    layoutId="mobile-tab-dot"
                    transition={{ duration: 0.22, ease: EASE_PREMIUM }}
                    className="absolute top-0 w-7 h-[2.5px] rounded-full ig-gradient"
                  />
                )}
                <Icon
                  className={`w-[21px] h-[21px] transition-colors ${
                    active ? 'text-[#8B5CF6]' : 'text-[#6B7280]'
                  }`}
                  strokeWidth={active ? 2.4 : 1.8}
                />
                <span
                  className={`text-[10px] font-medium leading-none ${
                    active ? 'text-[#111827] font-semibold' : 'text-[#6B7280]'
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <CommunityAuthModal />
    </div>
  );
};
