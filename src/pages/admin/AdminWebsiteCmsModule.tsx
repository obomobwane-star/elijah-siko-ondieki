import React, { useEffect, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import {
  FileText,
  Globe,
  HelpCircle,
  Lock,
  Megaphone,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { db } from '../../lib/firebase';
import {
  DEFAULT_NAV_LABELS,
  DEFAULT_PAGE_TEXTS,
  DEFAULT_THEME_COLORS,
  PAGE_TEXT_GROUPS,
} from '../../lib/baselineData';
import { formatFirebaseError, makeDocId, normalizeWhatsAppUrl, safeUrl } from '../../lib/utils';
import { PRODUCTION_SITE_URL } from '../../lib/siteConfig';
import { MediaUploadInput } from '../../components/MediaUploadInput';
import type { SiteSettings, TypographySettings } from '../../lib/types';

const inputCls =
  'w-full px-3 py-2 border border-[#E4E9F2] rounded-[2px] text-sm bg-white text-[#17213A] focus:outline-none focus:border-[#1554C7] focus:ring-2 focus:ring-[#1554C7]/15';
const labelCls = 'block text-[11px] font-semibold uppercase tracking-wider text-[#68738A] mb-1';

type CmsTab = 'brand' | 'page_texts' | 'theme' | 'nav_footer' | 'banner' | 'profile' | 'faq_quotes' | 'seo';

const CMS_TABS: Array<{ id: CmsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'brand', label: 'Brand & Hero', icon: Globe },
  { id: 'page_texts', label: 'Page Text & Copy', icon: FileText },
  { id: 'theme', label: 'Theme & Fonts', icon: Palette },
  { id: 'nav_footer', label: 'Nav & Footer', icon: FileText },
  { id: 'banner', label: 'Banner & Status', icon: Megaphone },
  { id: 'profile', label: 'Bio & Priorities', icon: FileText },
  { id: 'faq_quotes', label: 'FAQs & Quotes', icon: HelpCircle },
  { id: 'seo', label: 'SEO Defaults', icon: Search },
];

export const AdminWebsiteCmsModule: React.FC = () => {
  const { settings, isSuperAdmin, refreshData, logAudit } = usePortal();
  const [form, setForm] = useState<SiteSettings>(settings);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<CmsTab>('brand');
  const [copySearch, setCopySearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!dirty) setForm(settings);
  }, [settings, dirty]);

  if (!isSuperAdmin) {
    return (
      <div className="border border-[#E4E9F2] bg-white rounded-[2px] p-6 text-sm text-[#68738A]">
        Only Super Admins can modify global Website CMS settings, branding, theme colors, or maintenance mode.
      </div>
    );
  }

  const updateForm = (patch: Partial<SiteSettings>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const theme = { ...DEFAULT_THEME_COLORS, ...(form.themeColors || {}) };
  const typography: TypographySettings = {
    headingFont: form.typography?.headingFont || 'Cormorant Garamond',
    bodyFont: form.typography?.bodyFont || 'DM Sans',
  };
  const navLabels = { ...DEFAULT_NAV_LABELS, ...(form.navLabels || {}) };
  const pageTexts: Record<string, string> = { ...DEFAULT_PAGE_TEXTS, ...(form.pageTexts || {}) };
  const socialLinks = form.socialLinks || {};
  const banner = form.announcementBanner || { enabled: false, text: '', linkLabel: 'Learn more', linkUrl: '/news' };

  const persistSettings = async () => {
    const cleanTitle = form.siteTitle.trim();
    const cleanLeader = form.leaderName.trim();
    const cleanPosition = form.position.trim();
    if (!cleanTitle || !cleanLeader || !cleanPosition) {
      setMsg({ tone: 'err', text: 'Site Title, Leader Name, and Official Position are required.' });
      return;
    }

    setSaving(true);
    setMsg(null);

    const sanitizedPageTexts: Record<string, string> = {};
    for (const [k, v] of Object.entries(pageTexts)) {
      if (k.length <= 80 && typeof v === 'string') {
        sanitizedPageTexts[k] = v.slice(0, 600);
      }
    }

    const payload: SiteSettings = {
      siteTitle: cleanTitle.slice(0, 120),
      leaderName: cleanLeader.slice(0, 120),
      position: cleanPosition.slice(0, 120),
      wardName: (form.wardName || '').slice(0, 80),
      constituency: (form.constituency || '').slice(0, 80),
      county: (form.county || '').slice(0, 80),
      tagline: (form.tagline || '').slice(0, 240),
      biography: (form.biography || '').slice(0, 6000),
      leadershipJourney: (form.leadershipJourney || '').slice(0, 6000),
      vision: (form.vision || '').slice(0, 2000),
      mission: (form.mission || '').slice(0, 2000),
      portraitUrl: safeUrl(form.portraitUrl),
      heroImageUrl: safeUrl(form.heroImageUrl),
      logoUrl: safeUrl(form.logoUrl),
      faviconUrl: safeUrl(form.faviconUrl),
      heroPrimaryCtaLabel: (form.heroPrimaryCtaLabel || 'Explore Esise Ward Map').slice(0, 60),
      heroPrimaryCtaUrl: (form.heroPrimaryCtaUrl || '/esise-ward').slice(0, 200),
      heroSecondaryCtaLabel: (form.heroSecondaryCtaLabel || 'Development Agenda').slice(0, 60),
      heroSecondaryCtaUrl: (form.heroSecondaryCtaUrl || '/development-agenda').slice(0, 200),
      contactEmail: (form.contactEmail || '').slice(0, 160),
      contactPhone: (form.contactPhone || '').slice(0, 60),
      officeLocation: (form.officeLocation || '').slice(0, 240),
      footerText: (form.footerText || '').slice(0, 500),
      footerCopyright: (form.footerCopyright || '').slice(0, 180),
      navLabels,
      pageTexts: sanitizedPageTexts,
      socialLinks: {
        facebook: safeUrl(socialLinks.facebook),
        twitter: safeUrl(socialLinks.twitter),
        youtube: safeUrl(socialLinks.youtube),
        instagram: safeUrl(socialLinks.instagram),
        whatsapp: normalizeWhatsAppUrl(socialLinks.whatsapp),
      },
      announcementBanner: {
        enabled: Boolean(banner.enabled),
        text: (banner.text || '').slice(0, 220),
        linkLabel: (banner.linkLabel || '').slice(0, 40),
        linkUrl: (banner.linkUrl || '/news').slice(0, 200),
      },
      themeColors: theme,
      typography,
      seoTitle: (form.seoTitle || '').slice(0, 160),
      seoDescription: (form.seoDescription || '').slice(0, 320),
      maintenanceMode: Boolean(form.maintenanceMode),
      maintenanceMessage: (form.maintenanceMessage || '').slice(0, 400),
      priorities: (form.priorities || []).slice(0, 12),
      faqs: (form.faqs || []).slice(0, 30),
      testimonials: (form.testimonials || []).slice(0, 20),
      directoryImported: Boolean(form.directoryImported),
      updatedAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'settings', 'site'), payload);
      await logAudit('update', 'settings', 'site', `Updated Website CMS settings (${tab} tab)`);
      await refreshData();
      setDirty(false);
      setMsg({ tone: 'ok', text: 'Website CMS settings saved to Firestore and applied live.' });
    } catch (err) {
      setMsg({ tone: 'err', text: formatFirebaseError(err, 'saving Website CMS settings') });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistSettings();
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border border-[#E4E9F2] bg-white p-5 rounded-[2px]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#E6007E]">
            Complete Website CMS
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[#071B63]">
            Site Content, Brand Identity & Settings
          </h2>
          <p className="text-xs text-[#68738A] mt-0.5">
            Edit navigation labels, page copy, banners, theme colors, typography, FAQs, footer, and SEO defaults without touching code.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {dirty && (
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
              Unsaved changes
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-accent-gradient px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:opacity-95 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save & Publish Settings'}
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-[2px] border px-4 py-2.5 text-xs font-medium ${
            msg.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <span>{msg.text}</span>
          {msg.tone === 'err' && (
            <button
              type="button"
              onClick={() => void persistSettings()}
              className="rounded-[2px] border border-red-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-800 hover:bg-red-100"
            >
              Retry Save
            </button>
          )}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E4E9F2] pb-2">
        {CMS_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-[2px] px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#071B63] text-white'
                  : 'border border-[#E4E9F2] bg-white text-[#17213A] hover:bg-[#F5F7FC]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="border border-[#E4E9F2] bg-white rounded-[2px] p-6 space-y-5">
        {tab === 'brand' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className={labelCls}>Site Title *</label><input required className={inputCls} value={form.siteTitle} onChange={(e) => updateForm({ siteTitle: e.target.value })} /></div>
              <div><label className={labelCls}>Leader Name *</label><input required className={inputCls} value={form.leaderName} onChange={(e) => updateForm({ leaderName: e.target.value })} /></div>
              <div><label className={labelCls}>Official Position *</label><input required className={inputCls} value={form.position} onChange={(e) => updateForm({ position: e.target.value })} /></div>
              <div><label className={labelCls}>Ward Name</label><input className={inputCls} value={form.wardName} onChange={(e) => updateForm({ wardName: e.target.value })} /></div>
              <div><label className={labelCls}>Constituency</label><input className={inputCls} value={form.constituency} onChange={(e) => updateForm({ constituency: e.target.value })} /></div>
              <div><label className={labelCls}>County</label><input className={inputCls} value={form.county} onChange={(e) => updateForm({ county: e.target.value })} /></div>
            </div>
            <div><label className={labelCls}>Hero Tagline</label><textarea rows={2} className={inputCls} value={form.tagline || ''} onChange={(e) => updateForm({ tagline: e.target.value })} /></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#E4E9F2]">
              <MediaUploadInput
                label="Brand Logo (optional)"
                value={form.logoUrl || ''}
                onChange={(url) => updateForm({ logoUrl: url })}
                folder="branding"
                placeholder="Leave blank for clean typographic wordmark"
                maxMb={5}
              />
              <MediaUploadInput
                label="Favicon (optional)"
                value={form.faviconUrl || ''}
                onChange={(url) => updateForm({ faviconUrl: url })}
                folder="branding"
                placeholder="https://.../favicon.png"
                maxMb={2}
              />
              <MediaUploadInput
                label="Official Leader Portrait"
                value={form.portraitUrl || ''}
                onChange={(url) => updateForm({ portraitUrl: url })}
                folder="branding"
                showPresets
                maxMb={10}
              />
              <MediaUploadInput
                label="Hero Banner Background Image"
                value={form.heroImageUrl || ''}
                onChange={(url) => updateForm({ heroImageUrl: url })}
                folder="images"
                showPresets
                maxMb={10}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-3 border-t border-[#E4E9F2]">
              <div><label className={labelCls}>Hero Primary Button</label><input className={inputCls} value={form.heroPrimaryCtaLabel || ''} onChange={(e) => updateForm({ heroPrimaryCtaLabel: e.target.value })} /></div>
              <div><label className={labelCls}>Primary Button Link</label><input className={inputCls} value={form.heroPrimaryCtaUrl || ''} onChange={(e) => updateForm({ heroPrimaryCtaUrl: e.target.value })} /></div>
              <div><label className={labelCls}>Hero Secondary Button</label><input className={inputCls} value={form.heroSecondaryCtaLabel || ''} onChange={(e) => updateForm({ heroSecondaryCtaLabel: e.target.value })} /></div>
              <div><label className={labelCls}>Secondary Button Link</label><input className={inputCls} value={form.heroSecondaryCtaUrl || ''} onChange={(e) => updateForm({ heroSecondaryCtaUrl: e.target.value })} /></div>
            </div>
          </>
        )}

        {tab === 'page_texts' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4E9F2] pb-3">
              <div>
                <h3 className="font-serif text-xl text-[#071B63]">Editable Public Page Copy</h3>
                <p className="text-xs text-[#68738A]">
                  Edit headings, intro paragraphs, button labels, and empty states across every public page. Click <strong>Save &amp; Publish Settings</strong> above to persist to Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateForm({ pageTexts: { ...DEFAULT_PAGE_TEXTS } })}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#E4E9F2] px-3 py-1.5 text-xs font-semibold text-[#071B63] hover:bg-[#F5F7FC] shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset All Copy
              </button>
            </div>
            <div className="relative max-w-md">
              <Search className="h-3.5 w-3.5 text-[#68738A] absolute left-3 top-2.5" />
              <input
                value={copySearch}
                onChange={(e) => setCopySearch(e.target.value)}
                placeholder="Search any heading, page, or label..."
                className={`${inputCls} pl-8 text-xs`}
              />
            </div>
            <div className="space-y-6">
              {PAGE_TEXT_GROUPS.map((group) => {
                const q = copySearch.trim().toLowerCase();
                const visibleFields = group.fields.filter(
                  (f) =>
                    !q ||
                    group.page.toLowerCase().includes(q) ||
                    f.label.toLowerCase().includes(q) ||
                    (pageTexts[f.key] || '').toLowerCase().includes(q)
                );
                if (visibleFields.length === 0) return null;
                return (
                  <div key={group.page} className="border border-[#E4E9F2] rounded-[2px] p-4 space-y-3 bg-[#F5F7FC]/40">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#071B63] border-b border-[#E4E9F2] pb-2">
                      {group.page}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {visibleFields.map((field) => (
                        <div key={field.key} className={field.multiline ? 'md:col-span-2' : ''}>
                          <label className={labelCls}>{field.label}</label>
                          {field.multiline ? (
                            <textarea
                              rows={2}
                              className={inputCls}
                              value={pageTexts[field.key] ?? ''}
                              onChange={(e) =>
                                updateForm({
                                  pageTexts: { ...pageTexts, [field.key]: e.target.value },
                                })
                              }
                            />
                          ) : (
                            <input
                              className={inputCls}
                              value={pageTexts[field.key] ?? ''}
                              onChange={(e) =>
                                updateForm({
                                  pageTexts: { ...pageTexts, [field.key]: e.target.value },
                                })
                              }
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'theme' && (
          <>
            <div className="flex items-center justify-between border-b border-[#E4E9F2] pb-3">
              <div>
                <h3 className="font-serif text-xl text-[#071B63]">Brand Color Palette</h3>
                <p className="text-xs text-[#68738A]">Changes apply to buttons, gradients, headers, and accents across the platform.</p>
              </div>
              <button
                type="button"
                onClick={() => updateForm({ themeColors: { ...DEFAULT_THEME_COLORS } })}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#E4E9F2] px-3 py-1.5 text-xs font-semibold text-[#071B63] hover:bg-[#F5F7FC]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Official Palette
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {([
                ['primary', 'Royal Blue (Primary)'],
                ['navy', 'Deep Navy (Headers)'],
                ['deepNavy', 'Deepest Navy (Hero/Footer)'],
                ['magenta', 'Vibrant Magenta (Actions)'],
                ['purple', 'Purple (Gradients)'],
                ['surface', 'Light Surface Background'],
              ] as const).map(([key, label]) => (
                <div key={key} className="rounded-[2px] border border-[#E4E9F2] p-3 flex items-center gap-3">
                  <input
                    type="color"
                    value={theme[key]}
                    onChange={(e) => updateForm({ themeColors: { ...theme, [key]: e.target.value } })}
                    className="h-10 w-12 cursor-pointer rounded-[2px] border border-[#E4E9F2] bg-white p-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#071B63]">{label}</p>
                    <input
                      value={theme[key]}
                      onChange={(e) => updateForm({ themeColors: { ...theme, [key]: e.target.value } })}
                      className="mt-1 w-full rounded-[2px] border border-[#E4E9F2] px-2 py-0.5 font-mono-data text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#E4E9F2]">
              <div>
                <label className={labelCls}>Display / Heading Font</label>
                <select
                  className={inputCls}
                  value={typography.headingFont}
                  onChange={(e) =>
                    updateForm({
                      typography: { ...typography, headingFont: e.target.value as TypographySettings['headingFont'] },
                    })
                  }
                >
                  <option value="Cormorant Garamond">Cormorant Garamond (Official Editorial Serif)</option>
                  <option value="Playfair Display">Playfair Display (Classic Serif)</option>
                  <option value="Merriweather">Merriweather (Institutional Serif)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Body Font</label>
                <select
                  className={inputCls}
                  value={typography.bodyFont}
                  onChange={(e) =>
                    updateForm({
                      typography: { ...typography, bodyFont: e.target.value as TypographySettings['bodyFont'] },
                    })
                  }
                >
                  <option value="DM Sans">DM Sans (Official Sans)</option>
                  <option value="Inter">Inter (Crisp Modern Sans)</option>
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans (Warm Geometric Sans)</option>
                </select>
              </div>
            </div>
          </>
        )}

        {tab === 'nav_footer' && (
          <>
            <div>
              <h3 className="font-serif text-xl text-[#071B63] mb-3">Navigation Menu Labels</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {Object.keys(DEFAULT_NAV_LABELS).map((key) => (
                  <div key={key}>
                    <label className={labelCls}>{key}</label>
                    <input
                      className={inputCls}
                      value={navLabels[key]}
                      onChange={(e) =>
                        updateForm({ navLabels: { ...navLabels, [key]: e.target.value } })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E4E9F2] space-y-4">
              <h3 className="font-serif text-xl text-[#071B63]">Footer & Office Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div><label className={labelCls}>Office Email</label><input className={inputCls} value={form.contactEmail || ''} onChange={(e) => updateForm({ contactEmail: e.target.value })} /></div>
                <div><label className={labelCls}>Office Phone</label><input className={inputCls} value={form.contactPhone || ''} onChange={(e) => updateForm({ contactPhone: e.target.value })} /></div>
                <div><label className={labelCls}>Office Address</label><input className={inputCls} value={form.officeLocation || ''} onChange={(e) => updateForm({ officeLocation: e.target.value })} /></div>
              </div>
              <div><label className={labelCls}>Footer Description</label><textarea rows={2} className={inputCls} value={form.footerText || ''} onChange={(e) => updateForm({ footerText: e.target.value })} /></div>
              <div><label className={labelCls}>Copyright Line</label><input className={inputCls} value={form.footerCopyright || ''} onChange={(e) => updateForm({ footerCopyright: e.target.value })} /></div>
            </div>

            <div className="pt-4 border-t border-[#E4E9F2]">
              <h3 className="font-serif text-xl text-[#071B63] mb-3">Official Social Channels</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {(['facebook', 'twitter', 'youtube', 'instagram', 'whatsapp'] as const).map((net) => (
                  <div key={net}>
                    <label className={labelCls}>{net}</label>
                    <input
                      className={inputCls}
                      placeholder={net === 'whatsapp' ? 'https://wa.me/... or +2547...' : 'https://...'}
                      value={socialLinks[net] || ''}
                      onChange={(e) =>
                        updateForm({ socialLinks: { ...socialLinks, [net]: e.target.value } })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'banner' && (
          <>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-xl text-[#071B63]">Top Announcement Banner</h3>
                  <p className="text-xs text-[#68738A]">Display an official notice strip at the top of public pages.</p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#071B63]">
                  <input
                    type="checkbox"
                    checked={Boolean(banner.enabled)}
                    onChange={(e) =>
                      updateForm({ announcementBanner: { ...banner, enabled: e.target.checked } })
                    }
                  />
                  Enabled
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className={labelCls}>Banner Message</label>
                  <input
                    className={inputCls}
                    placeholder="e.g. Public participation schedule now published..."
                    value={banner.text}
                    onChange={(e) =>
                      updateForm({ announcementBanner: { ...banner, text: e.target.value } })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Link Label</label>
                  <input
                    className={inputCls}
                    value={banner.linkLabel || ''}
                    onChange={(e) =>
                      updateForm({ announcementBanner: { ...banner, linkLabel: e.target.value } })
                    }
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Link Destination</label>
                <input
                  className={inputCls}
                  value={banner.linkUrl || ''}
                  onChange={(e) =>
                    updateForm({ announcementBanner: { ...banner, linkUrl: e.target.value } })
                  }
                />
              </div>
            </div>

            <div className="pt-5 border-t border-[#E4E9F2] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-xl text-[#071B63]">Maintenance Mode</h3>
                  <p className="text-xs text-[#68738A]">Temporarily show an update notice to public visitors while staff keep full access.</p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#E6007E]">
                  <input
                    type="checkbox"
                    checked={Boolean(form.maintenanceMode)}
                    onChange={(e) => updateForm({ maintenanceMode: e.target.checked })}
                  />
                  Maintenance Active
                </label>
              </div>
              <textarea
                rows={2}
                className={inputCls}
                value={form.maintenanceMessage || ''}
                onChange={(e) => updateForm({ maintenanceMessage: e.target.value })}
              />
            </div>

            <div className="rounded-[2px] border border-[#1554C7]/20 bg-[#F5F7FC] p-4 flex items-start gap-3 text-xs text-[#071B63]">
              <Lock className="h-4 w-4 shrink-0 mt-0.5 text-[#1554C7]" />
              <p>
                <strong>Protected Technical Settings:</strong> Authentication rules, Super Admin bootstrap access, RBAC policies, and immutable audit logs are locked at the security-rules layer and cannot be bypassed from the CMS.
              </p>
            </div>
          </>
        )}

        {tab === 'profile' && (
          <div className="space-y-4">
            <div><label className={labelCls}>Verified Biography</label><textarea rows={4} className={inputCls} value={form.biography || ''} onChange={(e) => updateForm({ biography: e.target.value })} /></div>
            <div><label className={labelCls}>Leadership Journey</label><textarea rows={4} className={inputCls} value={form.leadershipJourney || ''} onChange={(e) => updateForm({ leadershipJourney: e.target.value })} /></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className={labelCls}>Vision</label><textarea rows={3} className={inputCls} value={form.vision || ''} onChange={(e) => updateForm({ vision: e.target.value })} /></div>
              <div><label className={labelCls}>Mission</label><textarea rows={3} className={inputCls} value={form.mission || ''} onChange={(e) => updateForm({ mission: e.target.value })} /></div>
            </div>

            <div className="pt-4 border-t border-[#E4E9F2] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl text-[#071B63]">Development Priority Items</h3>
                <button
                  type="button"
                  onClick={() =>
                    updateForm({
                      priorities: [
                        ...(form.priorities || []),
                        { id: makeDocId('prio'), sector: 'Community', title: 'New Priority Area', summary: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-[2px] bg-[#1554C7] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Priority
                </button>
              </div>
              {(form.priorities || []).map((prio, idx) => (
                <div key={prio.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 border border-[#E4E9F2] rounded-[2px] p-3">
                  <input
                    className={`${inputCls} md:col-span-2`}
                    placeholder="Sector"
                    value={prio.sector}
                    onChange={(e) => {
                      const next = [...(form.priorities || [])];
                      next[idx] = { ...prio, sector: e.target.value };
                      updateForm({ priorities: next });
                    }}
                  />
                  <input
                    className={`${inputCls} md:col-span-3`}
                    placeholder="Title"
                    value={prio.title}
                    onChange={(e) => {
                      const next = [...(form.priorities || [])];
                      next[idx] = { ...prio, title: e.target.value };
                      updateForm({ priorities: next });
                    }}
                  />
                  <input
                    className={`${inputCls} md:col-span-6`}
                    placeholder="Summary description"
                    value={prio.summary}
                    onChange={(e) => {
                      const next = [...(form.priorities || [])];
                      next[idx] = { ...prio, summary: e.target.value };
                      updateForm({ priorities: next });
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateForm({
                        priorities: (form.priorities || []).filter((p) => p.id !== prio.id),
                      })
                    }
                    className="md:col-span-1 flex items-center justify-center text-red-600 hover:bg-red-50 rounded-[2px]"
                    title="Remove priority"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'faq_quotes' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-xl text-[#071B63]">Frequently Asked Questions</h3>
                  <p className="text-xs text-[#68738A]">Displayed automatically inside FAQ sections and the Contact / Agenda pages.</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateForm({
                      faqs: [...(form.faqs || []), { id: makeDocId('faq'), question: '', answer: '' }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-[2px] bg-[#1554C7] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Add FAQ
                </button>
              </div>
              {(form.faqs || []).length === 0 && (
                <p className="text-xs text-[#68738A] italic">No FAQs added yet.</p>
              )}
              {(form.faqs || []).map((faq, idx) => (
                <div key={faq.id} className="space-y-2 border border-[#E4E9F2] rounded-[2px] p-3">
                  <div className="flex items-center gap-2">
                    <input
                      className={inputCls}
                      placeholder="Question"
                      value={faq.question}
                      onChange={(e) => {
                        const next = [...(form.faqs || [])];
                        next[idx] = { ...faq, question: e.target.value };
                        updateForm({ faqs: next });
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateForm({ faqs: (form.faqs || []).filter((f) => f.id !== faq.id) })
                      }
                      className="p-2 text-red-600 hover:bg-red-50 rounded-[2px]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    className={inputCls}
                    placeholder="Verified answer"
                    value={faq.answer}
                    onChange={(e) => {
                      const next = [...(form.faqs || [])];
                      next[idx] = { ...faq, answer: e.target.value };
                      updateForm({ faqs: next });
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="pt-5 border-t border-[#E4E9F2] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-xl text-[#071B63]">Verified Community Remarks / Testimonials</h3>
                  <p className="text-xs text-[#68738A]">Leave empty until you have genuine, consented quotes from real residents.</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateForm({
                      testimonials: [
                        ...(form.testimonials || []),
                        { id: makeDocId('quote'), quote: '', author: '', role: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-[2px] border border-[#1554C7] px-3 py-1.5 text-xs font-semibold text-[#1554C7]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Genuine Quote
                </button>
              </div>
              {(form.testimonials || []).length === 0 && (
                <p className="text-xs text-[#68738A] italic">No testimonials published (none are fabricated).</p>
              )}
              {(form.testimonials || []).map((t, idx) => (
                <div key={t.id} className="space-y-2 border border-[#E4E9F2] rounded-[2px] p-3">
                  <textarea
                    rows={2}
                    className={inputCls}
                    placeholder="Exact verified quote"
                    value={t.quote}
                    onChange={(e) => {
                      const next = [...(form.testimonials || [])];
                      next[idx] = { ...t, quote: e.target.value };
                      updateForm({ testimonials: next });
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <input
                      className={inputCls}
                      placeholder="Author name"
                      value={t.author}
                      onChange={(e) => {
                        const next = [...(form.testimonials || [])];
                        next[idx] = { ...t, author: e.target.value };
                        updateForm({ testimonials: next });
                      }}
                    />
                    <input
                      className={inputCls}
                      placeholder="Role / Location"
                      value={t.role}
                      onChange={(e) => {
                        const next = [...(form.testimonials || [])];
                        next[idx] = { ...t, role: e.target.value };
                        updateForm({ testimonials: next });
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateForm({
                          testimonials: (form.testimonials || []).filter((item) => item.id !== t.id),
                        })
                      }
                      className="p-2 text-red-600 hover:bg-red-50 rounded-[2px]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'seo' && (
          <div className="space-y-4">
            <div><label className={labelCls}>Default Meta Title</label><input className={inputCls} value={form.seoTitle || ''} onChange={(e) => updateForm({ seoTitle: e.target.value })} /></div>
            <div><label className={labelCls}>Default Meta Description</label><textarea rows={3} className={inputCls} value={form.seoDescription || ''} onChange={(e) => updateForm({ seoDescription: e.target.value })} /></div>
            <div className="rounded-[2px] border border-[#E4E9F2] bg-[#F5F7FC] p-4 max-w-2xl">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#68738A] mb-2">
                Search Snippet Preview
              </p>
              <p className="text-lg text-[#1554C7] font-medium leading-snug">
                {form.seoTitle || form.siteTitle}
              </p>
              <p className="text-xs text-emerald-700 mt-0.5">{PRODUCTION_SITE_URL}/</p>
              <p className="text-xs text-[#68738A] mt-1 leading-relaxed">
                {form.seoDescription || form.tagline}
              </p>
            </div>
          </div>
        )}
      </div>
    </form>
  );
};
