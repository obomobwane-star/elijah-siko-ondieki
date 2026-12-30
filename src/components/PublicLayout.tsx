import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronDown, Lock, Megaphone, Menu, X } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { EASE_PREMIUM, PageTransition } from './MotionPrimitives';
import { safeUrl } from '../lib/utils';
import { getCanonicalUrl } from '../lib/siteConfig';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings, locations, isStaff, navLabel } = usePortal();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  const moreLinks = [
    { to: '/about', label: navLabel('about') },
    { to: '/leadership-journey', label: navLabel('journey') },
    { to: '/development-agenda', label: navLabel('agenda') },
    { to: '/photo-gallery', label: navLabel('photos') },
    { to: '/video-gallery', label: navLabel('videos') },
    { to: '/reports', label: navLabel('reports') },
  ];

  const allMobileLinks = [
    { to: '/', label: navLabel('home') },
    { to: '/about', label: navLabel('about') },
    { to: '/leadership-journey', label: navLabel('journey') },
    { to: '/esise-ward', label: navLabel('ward') },
    { to: '/projects', label: navLabel('projects') },
    { to: '/news', label: navLabel('news') },
    { to: '/activities', label: navLabel('activities') },
    { to: '/development-agenda', label: navLabel('agenda') },
    { to: '/photo-gallery', label: navLabel('photos') },
    { to: '/video-gallery', label: navLabel('videos') },
    { to: '/reports', label: navLabel('reports') },
    { to: '/contact', label: navLabel('contact') },
  ];

  useEffect(() => {
    setMenuOpen(false);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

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

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Maintenance gate for non-staff public visitors
  if (settings.maintenanceMode && !isStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FC] px-6 py-12">
        <div className="max-w-lg w-full rounded-[4px] border border-[#E4E9F2] bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#071B63] text-white">
            <Lock className="h-5 w-5" />
          </div>
          <p className="mt-5 text-[11px] uppercase tracking-[0.22em] font-semibold text-[#E6007E]">
            Scheduled Portal Update
          </p>
          <h1 className="mt-2 font-serif-display text-3xl font-semibold text-[#071B63]">
            {settings.leaderName}
          </h1>
          <p className="mt-3 text-sm text-[#68738A] leading-relaxed">
            {settings.maintenanceMessage ||
              'This public portal is currently undergoing scheduled updates. Please check back shortly.'}
          </p>
          <div className="mt-7 pt-5 border-t border-[#E4E9F2]">
            <Link
              to="/admin/login"
              className="text-xs font-semibold uppercase tracking-wider text-[#1554C7] hover:text-[#E6007E]"
            >
              Administrator Sign In &rarr;
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navLinkClass = (path: string) =>
    `text-sm whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
      location.pathname === path || (path !== '/' && location.pathname.startsWith(path))
        ? 'text-[#1554C7] font-semibold border-b-2 border-[#E6007E]'
        : 'text-[#17213A]/80 hover:text-[#1554C7] font-medium'
    }`;

  const banner = settings.announcementBanner;
  const socialEntries = [
    { label: 'Facebook', url: safeUrl(settings.socialLinks?.facebook) },
    { label: 'X / Twitter', url: safeUrl(settings.socialLinks?.twitter) },
    { label: 'YouTube', url: safeUrl(settings.socialLinks?.youtube) },
    { label: 'Instagram', url: safeUrl(settings.socialLinks?.instagram) },
    { label: 'WhatsApp', url: safeUrl(settings.socialLinks?.whatsapp) },
  ].filter((s) => Boolean(s.url));

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#17213A]">
      {banner?.enabled && banner.text && (
        <div className="bg-navy-gradient text-white text-xs px-4 py-2">
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Megaphone className="h-3.5 w-3.5 text-[#FF8ACA]" />
              {banner.text}
            </span>
            {banner.linkUrl && (
              <Link
                to={banner.linkUrl}
                className="inline-flex items-center gap-1 font-semibold text-[#FF8ACA] hover:text-white underline underline-offset-2"
              >
                {banner.linkLabel || 'Learn more'} <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>
      )}

      {settings.maintenanceMode && isStaff && (
        <div className="bg-amber-500 text-[#041142] text-xs font-semibold px-4 py-1.5 text-center">
          Maintenance Mode is active — visible only to signed-in staff. Turn off in Website CMS when ready.
        </div>
      )}

      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E4E9F2]">
        <div className="h-[3px] bg-gradient-to-r from-[#071B63] via-[#1554C7] to-[#E6007E]" />
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 h-16 md:h-[70px] flex items-center justify-between gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-serif-display text-xl md:text-2xl font-bold tracking-tight text-[#071B63] hover:text-[#1554C7] transition-colors whitespace-nowrap shrink-0"
          >
            {settings.logoUrl ? (
              <img
                src={safeUrl(settings.logoUrl)}
                alt={settings.leaderName}
                className="h-9 w-auto object-contain"
              />
            ) : null}
            <span>{settings.leaderName}</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7" aria-label="Primary Navigation">
            <Link to="/esise-ward" className={navLinkClass('/esise-ward')}>
              {navLabel('ward')}
            </Link>
            <Link to="/projects" className={navLinkClass('/projects')}>
              {navLabel('projects')}
            </Link>
            <Link to="/news" className={navLinkClass('/news')}>
              {navLabel('news')}
            </Link>
            <Link to="/activities" className={navLinkClass('/activities')}>
              {navLabel('activities')}
            </Link>

            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className="flex items-center gap-1 text-sm font-medium text-[#17213A]/80 hover:text-[#1554C7] whitespace-nowrap shrink-0 transition-colors"
                aria-expanded={moreOpen}
              >
                {navLabel('explore')}
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {moreOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: EASE_PREMIUM }}
                    className="absolute right-0 mt-3 w-64 bg-white border border-[#E4E9F2] rounded-xl shadow-xl shadow-[#071B63]/8 py-2 z-50"
                  >
                    {moreLinks.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        className="block px-4 py-2.5 text-sm text-[#17213A] hover:bg-[#F5F7FC] hover:text-[#1554C7] transition-colors"
                      >
                        {item.label}
                      </Link>
                    ))}
                    <div className="my-1.5 border-t border-[#E4E9F2]" />
                    <Link
                      to={isStaff ? '/admin/dashboard' : '/admin/login'}
                      className="block px-4 py-2.5 text-sm font-semibold text-[#E6007E] hover:bg-[#F5F7FC] transition-colors"
                    >
                      {isStaff ? 'Admin Dashboard' : 'Admin Portal'}
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/contact"
              className="hidden sm:inline-flex items-center px-5 py-2.5 rounded-lg bg-[#E6007E] text-white text-xs font-semibold tracking-wide hover:bg-[#C8006D] transition-colors whitespace-nowrap shrink-0 shadow-sm"
            >
              {navLabel('contact')}
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#071B63] hover:bg-[#F5F7FC] transition-colors"
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE_PREMIUM }}
              className="lg:hidden bg-white border-b border-[#E4E9F2] max-h-[80vh] overflow-y-auto shadow-lg overflow-hidden"
            >
              <nav className="max-w-[1280px] mx-auto px-5 py-4 grid grid-cols-1 divide-y divide-[#E4E9F2]/70">
                {allMobileLinks.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="py-3 text-sm font-medium text-[#17213A] hover:text-[#1554C7] min-h-[44px] flex items-center"
                  >
                    {item.label}
                  </Link>
                ))}
                <Link
                  to={isStaff ? '/admin/dashboard' : '/admin/login'}
                  className="py-3 text-sm font-semibold text-[#E6007E] min-h-[44px] flex items-center"
                >
                  {isStaff ? 'Admin Dashboard' : 'Admin Login'}
                </Link>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1 bg-white">
        <PageTransition routeKey={location.pathname}>{children}</PageTransition>
      </main>

      <footer className="bg-[#071B63] text-white">
        <div className="h-[3px] bg-gradient-to-r from-[#1554C7] via-[#7025D6] to-[#E6007E]" />
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/12">
            <div className="lg:col-span-1">
              <p className="font-serif-display text-2xl font-semibold text-white mb-2">
                {settings.leaderName}
              </p>
              <p className="text-sm text-[#FF7EC3] font-medium mb-4">{settings.position}</p>
              <p className="text-sm text-white/75 leading-relaxed">
                {settings.footerText ||
                  `${settings.constituency}, ${settings.county}. Official public information and geographical development register for ${settings.wardName}.`}
              </p>
              {socialEntries.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {socialEntries.map((s) => (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-[2px] border border-white/25 px-2.5 py-1 text-[11px] font-medium text-white/85 hover:bg-white/10 hover:text-white"
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs uppercase tracking-[0.16em] text-[#9AC0FF] font-sans font-semibold mb-4">
                Esise Ward Locations
              </h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li>
                  <Link to="/esise-ward" className="hover:text-white transition-colors">
                    Esise Ward Overview &amp; Map
                  </Link>
                </li>
                {locations.map((loc) => (
                  <li key={loc.id}>
                    <Link
                      to={`/esise-ward/${loc.slug}`}
                      className="hover:text-white transition-colors"
                    >
                      {loc.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs uppercase tracking-[0.16em] text-[#9AC0FF] font-sans font-semibold mb-4">
                Public Portal
              </h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li><Link to="/projects" className="hover:text-white transition-colors">{navLabel('projects')}</Link></li>
                <li><Link to="/news" className="hover:text-white transition-colors">{navLabel('news')}</Link></li>
                <li><Link to="/activities" className="hover:text-white transition-colors">{navLabel('activities')}</Link></li>
                <li><Link to="/development-agenda" className="hover:text-white transition-colors">{navLabel('agenda')}</Link></li>
                <li><Link to="/reports" className="hover:text-white transition-colors">{navLabel('reports')}</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs uppercase tracking-[0.16em] text-[#9AC0FF] font-sans font-semibold mb-4">
                Information &amp; Media
              </h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li><Link to="/about" className="hover:text-white transition-colors">{navLabel('about')}</Link></li>
                <li><Link to="/leadership-journey" className="hover:text-white transition-colors">{navLabel('journey')}</Link></li>
                <li><Link to="/photo-gallery" className="hover:text-white transition-colors">{navLabel('photos')}</Link></li>
                <li><Link to="/video-gallery" className="hover:text-white transition-colors">{navLabel('videos')}</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">{navLabel('contact')}</Link></li>
                <li>
                  <Link
                    to={isStaff ? '/admin/dashboard' : '/admin/login'}
                    className="text-[#FF7EC3] hover:text-white transition-colors font-medium"
                  >
                    {isStaff ? 'Admin Dashboard' : 'Administration Login'}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/65">
            <p>
              &copy; {new Date().getFullYear()} {settings.footerCopyright || `${settings.leaderName} — Official Leadership Portfolio`}. {settings.wardName}, {settings.constituency}.
            </p>
            <p>
              Preliminary geographical data marked as unverified pending official confirmation.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
