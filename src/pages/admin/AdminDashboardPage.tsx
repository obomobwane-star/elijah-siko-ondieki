import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { doc, writeBatch } from 'firebase/firestore';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Cloud,
  Database,
  FileText,
  Flame,
  FolderKanban,
  Image,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  MessageSquare,
  Newspaper,
  ScrollText,
  Settings,
  Shield,
  Users,
  Video,
  X,
} from 'lucide-react';
import { usePortal } from '../../contexts/PortalContext';
import { db } from '../../lib/firebase';
import { formatFirebaseError } from '../../lib/utils';
import {
  DEFAULT_SITE_SETTINGS,
  PRELIMINARY_LOCATIONS,
  PRELIMINARY_POLLING_CENTRES,
  PRELIMINARY_SUB_LOCATIONS,
} from '../../lib/baselineData';
import { AnimatedCounter, EASE_PREMIUM } from '../../components/MotionPrimitives';
import {
  AdminActivitiesModule,
  AdminLocationsModule,
  AdminMediaModule,
  AdminPollingCentresModule,
  AdminProjectsModule,
  AdminReportsModule,
  AdminSubLocationsModule,
} from './AdminCrudModules';
import { AdminPublishingStudio } from './AdminPublishingStudio';
import { AdminPageBuilderModule } from './AdminPageBuilderModule';
import { AdminWebsiteCmsModule } from './AdminWebsiteCmsModule';
import { AdminMediaManagerModule } from './AdminMediaManagerModule';
import { AdminCommentsModule } from './AdminCommentsModule';
import { AdminStoriesEngagementModule } from './AdminStoriesEngagementModule';
import {
  AdminAuditModule,
  AdminMessagesModule,
  AdminUsersModule,
} from './AdminSystemModules';

type AdminTab =
  | 'dashboard'
  | 'pageBuilder'
  | 'projects'
  | 'news'
  | 'activities'
  | 'locations'
  | 'subLocations'
  | 'pollingCentres'
  | 'mediaManager'
  | 'photos'
  | 'videos'
  | 'reports'
  | 'documents'
  | 'comments'
  | 'stories'
  | 'messages'
  | 'users'
  | 'settings'
  | 'audit';

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pageBuilder', label: 'Visual Page Builder', icon: LayoutTemplate },
  { id: 'news', label: 'Publishing Studio', icon: Newspaper },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'activities', label: 'Community Activities', icon: Activity },
  { id: 'locations', label: 'Locations', icon: MapPin },
  { id: 'subLocations', label: 'Sub-locations', icon: MapPin },
  { id: 'pollingCentres', label: 'Polling Centres', icon: Shield },
  { id: 'mediaManager', label: 'Media Manager (R2)', icon: Cloud },
  { id: 'photos', label: 'Photo Gallery', icon: Image },
  { id: 'videos', label: 'Video Gallery', icon: Video },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'documents', label: 'Documents', icon: ScrollText },
  { id: 'stories', label: 'Stories & Engagement', icon: Flame },
  { id: 'comments', label: 'Comment Moderation', icon: MessageCircle },
  { id: 'messages', label: 'Contact Messages', icon: MessageSquare },
  { id: 'users', label: 'Users & Permissions', icon: Users },
  { id: 'settings', label: 'Website CMS', icon: Settings },
  { id: 'audit', label: 'Audit Logs', icon: Database },
];

export const AdminDashboardPage: React.FC = () => {
  const {
    authReady,
    user,
    effectiveRole,
    isStaff,
    isSuperAdmin,
    logout,
    projects,
    newsArticles,
    activities,
    locations,
    subLocations,
    pollingCentres,
    mediaItems,
    r2Assets,
    pageLayouts,
    locationsFromDb,
    settings,
    dataError,
    refreshData,
    logAudit,
  } = usePortal();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (authReady && !isStaff) {
      navigate('/admin/login', { replace: true });
    }
  }, [authReady, isStaff, navigate]);

  if (!authReady || !isStaff) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-sm text-[#6B7280]">
        Verifying administrator session...
      </div>
    );
  }

  const handleImportDirectory = async () => {
    if (!isSuperAdmin) return;
    setImporting(true);
    setImportMsg(null);
    try {
      const batch = writeBatch(db);
      const now = new Date().toISOString();

      PRELIMINARY_LOCATIONS.forEach((loc) => {
        batch.set(doc(db, 'locations', loc.id), {
          name: loc.name,
          slug: loc.slug,
          wardName: loc.wardName,
          constituency: loc.constituency,
          county: loc.county,
          description: loc.description || '',
          imageUrl: loc.imageUrl || '',
          verified: false,
          lat: null,
          lng: null,
          order: loc.order,
          createdAt: now,
          updatedAt: now,
        });
      });

      PRELIMINARY_SUB_LOCATIONS.forEach((sub) => {
        batch.set(doc(db, 'subLocations', sub.id), {
          name: sub.name,
          slug: sub.slug,
          locationId: sub.locationId,
          locationSlug: sub.locationSlug,
          description: sub.description || '',
          verified: false,
          lat: null,
          lng: null,
          createdAt: now,
          updatedAt: now,
        });
      });

      PRELIMINARY_POLLING_CENTRES.forEach((pc) => {
        batch.set(doc(db, 'pollingCentres', pc.id), {
          name: pc.name,
          code: pc.code || '',
          locationId: '',
          locationSlug: '',
          subLocationId: '',
          subLocationSlug: '',
          centreType: pc.centreType,
          verified: false,
          coordinatesVerified: false,
          lat: null,
          lng: null,
          notes: pc.notes || '',
          createdAt: now,
          updatedAt: now,
        });
      });

      batch.set(doc(db, 'settings', 'site'), {
        ...DEFAULT_SITE_SETTINGS,
        ...settings,
        directoryImported: true,
        updatedAt: now,
      });

      await batch.commit();
      await logAudit('import_directory', 'geography', 'esise-ward', 'Imported 3 locations, 6 sub-locations, and 23 preliminary polling centres');
      await refreshData();
      setImportMsg({
        tone: 'ok',
        text: 'Preliminary Esise Ward directory imported cleanly into the database (3 locations, 6 sub-locations, 23 polling centres).',
      });
    } catch (err) {
      setImportMsg({
        tone: 'err',
        text: formatFirebaseError(err, 'importing the Esise Ward directory'),
      });
    } finally {
      setImporting(false);
    }
  };

  const renderContent = () => {
    switch (tab) {
      case 'pageBuilder': return <AdminPageBuilderModule />;
      case 'projects': return <AdminProjectsModule />;
      case 'news': return <AdminPublishingStudio />;
      case 'activities': return <AdminActivitiesModule />;
      case 'locations': return <AdminLocationsModule />;
      case 'subLocations': return <AdminSubLocationsModule />;
      case 'pollingCentres': return <AdminPollingCentresModule />;
      case 'mediaManager': return <AdminMediaManagerModule />;
      case 'photos': return <AdminMediaModule filterType="photo" />;
      case 'videos': return <AdminMediaModule filterType="video" />;
      case 'reports': return <AdminReportsModule defaultType="annual" />;
      case 'documents': return <AdminReportsModule defaultType="document" />;
      case 'stories': return <AdminStoriesEngagementModule />;
      case 'comments': return <AdminCommentsModule />;
      case 'messages': return <AdminMessagesModule />;
      case 'users': return <AdminUsersModule />;
      case 'settings': return <AdminWebsiteCmsModule />;
      case 'audit': return <AdminAuditModule />;
      default: {
        const kpis = [
          { label: 'Total Projects', val: projects.length },
          { label: 'Completed Projects', val: projects.filter((p) => p.status === 'completed').length },
          { label: 'Ongoing Projects', val: projects.filter((p) => p.status === 'ongoing').length },
          { label: 'Published News', val: newsArticles.filter((n) => n.status === 'published').length },
          { label: 'Scheduled Posts', val: newsArticles.filter((n) => n.status === 'scheduled').length },
          { label: 'Pending Review', val: newsArticles.filter((n) => n.status === 'pending_review').length },
          { label: 'Draft / Archived', val: newsArticles.filter((n) => n.status === 'draft' || n.status === 'archived').length },
          { label: 'Activities Logged', val: activities.length },
          { label: 'Managed Pages', val: pageLayouts.length },
          { label: 'Media Uploads', val: mediaItems.length + r2Assets.length },
        ];
        return (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#8B5CF6] font-semibold mb-1.5">
                  Role: {effectiveRole?.replace('_', ' ')}
                </p>
                <h1 className="type-section font-semibold text-[#111827]">
                  Administration Overview
                </h1>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setTab('pageBuilder')}
                  className="px-5 py-2.5 rounded-full ig-gradient text-white text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shadow-ig-glow min-h-[40px]"
                >
                  Open Page Builder
                </button>
                <Link
                  to="/"
                  className="px-5 py-2.5 rounded-full border border-[#E5E7EB] bg-white text-[#111827] text-xs font-semibold hover:border-[#8B5CF6]/40 transition-colors whitespace-nowrap min-h-[40px] inline-flex items-center"
                >
                  View Public Portal
                </Link>
              </div>
            </div>

            {isSuperAdmin && !locationsFromDb && (
              <div className="surface-ig-hero text-white rounded-3xl p-7 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-lg">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#F5ECD9] font-semibold mb-1.5">
                    One-Time Database Setup
                  </p>
                  <p className="text-sm text-white/85 leading-relaxed max-w-2xl">
                    Import the preliminary Esise Ward geographical hierarchy (3 Locations, 6 Sub-locations, and 23 Polling Centres) into Firestore so every record can be edited, verified, and assigned GPS coordinates.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleImportDirectory}
                  className="px-6 py-3 rounded-full bg-white text-[#111827] text-xs font-semibold hover:bg-[#FAF9F6] transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
                >
                  {importing ? 'Importing...' : 'Import Preliminary Directory'}
                </button>
              </div>
            )}

            {dataError && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-sm flex flex-wrap items-center justify-between gap-3">
                <span>{dataError}</span>
                <button
                  type="button"
                  onClick={() => void refreshData()}
                  className="px-3.5 py-1.5 rounded-full border border-amber-300 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Retry Load
                </button>
              </div>
            )}

            {importMsg && (
              <div
                className={`p-4 rounded-2xl border text-sm ${
                  importMsg.tone === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {importMsg.text}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {kpis.map((k, idx) => {
                const accents = ['#111827', '#3156A6', '#8B5CF6', '#F4726B', '#C6A46A'];
                return (
                  <div
                    key={k.label}
                    className="bg-white border border-[#E5E7EB] rounded-2xl p-5 card-ig-hover relative overflow-hidden"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-0 right-0 h-[3px]"
                      style={{ backgroundColor: accents[idx % accents.length] }}
                    />
                    <p className="font-mono-data text-3xl font-semibold text-[#111827] tabular-nums">
                      <AnimatedCounter value={k.val} />
                    </p>
                    <p className="text-xs text-[#6B7280] mt-1.5 font-medium">{k.label}</p>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between card-ig-hover">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#3156A6] font-semibold mb-2">Page Builder</p>
                  <p className="text-xs text-[#6B7280] mb-5 leading-relaxed">
                    Reorder sections, adjust banners, preview Desktop &amp; Mobile layouts, and publish snapshots.
                  </p>
                </div>
                <button type="button" onClick={() => setTab('pageBuilder')} className="text-xs font-semibold text-[#3156A6] hover:text-[#8B5CF6] text-left transition-colors">
                  Launch Builder &rarr;
                </button>
              </div>
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between card-ig-hover">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#8B5CF6] font-semibold mb-2">Publishing Studio</p>
                  <p className="text-xs text-[#6B7280] mb-5 leading-relaxed">
                    Compose 30-field posts with scheduling, revisions, hashtags, GPS, SEO, and CSV export.
                  </p>
                </div>
                <button type="button" onClick={() => setTab('news')} className="text-xs font-semibold text-[#8B5CF6] hover:text-[#F4726B] text-left transition-colors">
                  Open Studio &rarr;
                </button>
              </div>
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between card-ig-hover">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#F4726B] font-semibold mb-2">Geography</p>
                  <p className="text-xs text-[#6B7280] mb-5 leading-relaxed tabular-nums">
                    {locations.length} Locations · {subLocations.length} Sub-locations · {pollingCentres.length} Polling Centres
                  </p>
                </div>
                <button type="button" onClick={() => setTab('pollingCentres')} className="text-xs font-semibold text-[#F4726B] hover:text-[#111827] text-left transition-colors">
                  Manage Centres &rarr;
                </button>
              </div>
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between card-ig-hover">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#9A7B42] font-semibold mb-2">Website CMS</p>
                  <p className="text-xs text-[#6B7280] mb-5 leading-relaxed">
                    Edit brand colors, typography, navigation labels, banners, FAQs, footer, and SEO defaults.
                  </p>
                </div>
                <button type="button" onClick={() => setTab('settings')} className="text-xs font-semibold text-[#9A7B42] hover:text-[#111827] text-left transition-colors">
                  Customize Site &rarr;
                </button>
              </div>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#111827]/45 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Instagram-inspired SaaS Sidebar */}
      <aside
        className={`fixed lg:sticky lg:top-0 lg:h-screen inset-y-0 left-0 z-50 w-64 bg-white border-r border-[#E5E7EB] flex flex-col transition-transform ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-[60px] px-5 border-b border-[#E5E7EB] flex items-center justify-between">
          <Link to="/" className="font-semibold text-[15px] text-[#111827] tracking-tight truncate">
            Esise Ward <span className="ig-gradient-text font-bold">CMS</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-[#6B7280] hover:text-[#111827] p-1.5 rounded-lg"
            aria-label="Close admin menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5 no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] text-left transition-colors ${
                  active
                    ? 'bg-[#F1F2F4] text-[#111827] font-semibold'
                    : 'text-[#6B7280] hover:bg-[#F1F2F4]/70 hover:text-[#111827]'
                }`}
              >
                {active && (
                  <span aria-hidden="true" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full ig-gradient" />
                )}
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#8B5CF6]' : 'text-[#9CA3AF]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5E7EB] text-xs bg-[#FAF9F6]">
          <p className="text-[#111827] font-medium truncate">{user?.email}</p>
          <p className="text-[#8B5CF6] uppercase tracking-[0.14em] font-semibold mt-0.5 mb-3 text-[10px]">
            {effectiveRole?.replace('_', ' ')}
          </p>
          <button
            type="button"
            onClick={() => void logout().then(() => navigate('/'))}
            className="w-full py-2.5 rounded-full border border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#F1F2F4] transition-colors inline-flex items-center justify-center gap-2 font-medium min-h-[38px]"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Enterprise Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-[60px] bg-white/85 backdrop-blur-md border-b border-[#E5E7EB] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#111827] rounded-xl hover:bg-[#F1F2F4]"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-xs text-[#6B7280] truncate">
              Administration <span className="mx-1.5 text-[#D1D5DB]">/</span>{' '}
              <span className="text-[#111827] font-semibold">{NAV_ITEMS.find((i) => i.id === tab)?.label}</span>
            </p>
          </div>
          <Link to="/" className="text-xs font-semibold text-[#3156A6] hover:text-[#8B5CF6] whitespace-nowrap transition-colors">
            Public Website &rarr;
          </Link>
        </header>

        <main className="flex-1 p-5 sm:p-7 lg:p-9 max-w-[1380px] w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: EASE_PREMIUM }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
