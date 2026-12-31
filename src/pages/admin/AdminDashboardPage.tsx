import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { doc, writeBatch } from 'firebase/firestore';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Cloud,
  Database,
  FileText,
  FolderKanban,
  Image,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  MapPin,
  Menu,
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
      <div className="min-h-screen bg-[#F5F7FC] flex items-center justify-center text-sm text-[#68738A]">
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
                <p className="text-xs uppercase tracking-[0.16em] text-[#E6007E] font-semibold mb-1">
                  Role: {effectiveRole?.replace('_', ' ')}
                </p>
                <h1 className="font-serif-display text-3xl md:text-4xl font-semibold text-[#071B63]">
                  Administration Overview
                </h1>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTab('pageBuilder')}
                  className="px-4 py-2 rounded-lg bg-[#071B63] text-white text-xs font-semibold hover:bg-[#1554C7] transition-colors whitespace-nowrap"
                >
                  Open Page Builder
                </button>
                <Link
                  to="/"
                  className="px-4 py-2 rounded-lg border border-[#1554C7] text-[#1554C7] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap"
                >
                  View Public Portal
                </Link>
              </div>
            </div>

            {isSuperAdmin && !locationsFromDb && (
              <div className="bg-navy-gradient text-white rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-[#FF8ACA] font-semibold mb-1">
                    One-Time Database Setup
                  </p>
                  <p className="text-sm text-white/90">
                    Import the preliminary Esise Ward geographical hierarchy (3 Locations, 6 Sub-locations, and 23 Polling Centres) into Firestore so every record can be edited, verified, and assigned GPS coordinates.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleImportDirectory}
                  className="px-5 py-2.5 rounded-lg bg-[#E6007E] text-white text-xs font-semibold hover:bg-[#C8006D] transition-colors whitespace-nowrap shrink-0 shadow-sm"
                >
                  {importing ? 'Importing...' : 'Import Preliminary Directory'}
                </button>
              </div>
            )}

            {dataError && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm flex flex-wrap items-center justify-between gap-3">
                <span>{dataError}</span>
                <button
                  type="button"
                  onClick={() => void refreshData()}
                  className="px-3 py-1 rounded-md border border-amber-400 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Retry Load
                </button>
              </div>
            )}

            {importMsg && (
              <div
                className={`p-4 rounded-xl border text-sm ${
                  importMsg.tone === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-300 text-red-900'
                }`}
              >
                {importMsg.text}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {kpis.map((k) => (
                <div key={k.label} className="bg-white border border-[#E4E9F2] rounded-xl p-5 hover:border-[#1554C7]/40 transition-colors">
                  <p className="font-mono-data text-3xl font-semibold text-[#071B63] tabular-nums">
                    <AnimatedCounter value={k.val} />
                  </p>
                  <p className="text-xs text-[#68738A] mt-1 font-medium">{k.label}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#E4E9F2] rounded-xl p-5">
                <p className="text-xs uppercase tracking-wider text-[#E6007E] font-semibold mb-2">Page Builder</p>
                <p className="text-xs text-[#17213A] mb-3 leading-relaxed">
                  Reorder sections, adjust banners, preview Desktop &amp; Mobile layouts, and publish snapshots.
                </p>
                <button type="button" onClick={() => setTab('pageBuilder')} className="text-xs font-semibold text-[#1554C7] hover:underline">
                  Launch Builder &rarr;
                </button>
              </div>
              <div className="bg-white border border-[#E4E9F2] rounded-xl p-5">
                <p className="text-xs uppercase tracking-wider text-[#7025D6] font-semibold mb-2">Publishing Studio</p>
                <p className="text-xs text-[#17213A] mb-3 leading-relaxed">
                  Compose 30-field posts with scheduling, revisions, hashtags, GPS, SEO, and CSV export.
                </p>
                <button type="button" onClick={() => setTab('news')} className="text-xs font-semibold text-[#1554C7] hover:underline">
                  Open Studio &rarr;
                </button>
              </div>
              <div className="bg-white border border-[#E4E9F2] rounded-xl p-5">
                <p className="text-xs uppercase tracking-wider text-[#1554C7] font-semibold mb-2">Geography</p>
                <p className="text-xs text-[#17213A] mb-3 leading-relaxed tabular-nums">
                  {locations.length} Locations · {subLocations.length} Sub-locations · {pollingCentres.length} Polling Centres
                </p>
                <button type="button" onClick={() => setTab('pollingCentres')} className="text-xs font-semibold text-[#1554C7] hover:underline">
                  Manage Centres &rarr;
                </button>
              </div>
              <div className="bg-white border border-[#E4E9F2] rounded-xl p-5">
                <p className="text-xs uppercase tracking-wider text-[#071B63] font-semibold mb-2">Website CMS</p>
                <p className="text-xs text-[#17213A] mb-3 leading-relaxed">
                  Edit brand colors, typography, navigation labels, banners, FAQs, footer, and SEO defaults.
                </p>
                <button type="button" onClick={() => setTab('settings')} className="text-xs font-semibold text-[#1554C7] hover:underline">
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
    <div className="min-h-screen bg-[#F5F7FC] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#041142]/50 z-40 lg:hidden backdrop-blur-xs"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#071B63] text-white flex flex-col transition-transform ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-white/12 flex items-center justify-between">
          <Link to="/" className="font-serif-display text-xl font-semibold text-white truncate">
            Esise Ward CMS
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-white/80 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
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
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-colors ${
                  active
                    ? 'bg-[#1554C7] text-white font-semibold shadow-sm'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/12 text-xs bg-[#041142]/45">
          <p className="text-white/95 font-medium truncate">{user?.email}</p>
          <p className="text-[#FF8ACA] uppercase tracking-wider font-semibold mt-0.5 mb-3">
            {effectiveRole?.replace('_', ' ')}
          </p>
          <button
            type="button"
            onClick={() => void logout().then(() => navigate('/'))}
            className="w-full py-2 rounded-lg border border-white/25 text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center gap-2 font-medium"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#E4E9F2] px-5 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#071B63] rounded-lg hover:bg-[#F5F7FC]"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-xs uppercase tracking-[0.14em] text-[#68738A] truncate">
              Administration / <span className="text-[#071B63] font-semibold">{NAV_ITEMS.find((i) => i.id === tab)?.label}</span>
            </p>
          </div>
          <Link to="/" className="text-xs font-semibold text-[#1554C7] hover:text-[#E6007E] whitespace-nowrap transition-colors">
            Public Website &rarr;
          </Link>
        </header>

        <main className="flex-1 p-5 md:p-8 max-w-[1360px] w-full">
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
