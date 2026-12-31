import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  db,
  GoogleAuthProvider,
  handleFirestoreError,
  OperationType,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from '../lib/firebase';
import {
  DEFAULT_NAV_LABELS,
  DEFAULT_PAGE_LAYOUTS,
  DEFAULT_PAGE_TEXTS,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_THEME_COLORS,
  PRELIMINARY_LOCATIONS,
  PRELIMINARY_POLLING_CENTRES,
  PRELIMINARY_SUB_LOCATIONS,
} from '../lib/baselineData';
import { formatFirebaseError, makeDocId } from '../lib/utils';
import {
  SUPER_ADMIN_EMAIL,
  type ActivityRecord,
  type AuditLogRecord,
  type LocationRecord,
  type MediaItemRecord,
  type NewsArticleRecord,
  type PageLayoutRecord,
  type PollingCentreRecord,
  type ProjectRecord,
  type ProjectUpdateRecord,
  type R2MediaAssetRecord,
  type ReportRecord,
  type SiteSettings,
  type SubLocationRecord,
  type UserAccount,
  type UserRole,
} from '../lib/types';

export function isArticlePubliclyVisible(article: NewsArticleRecord): boolean {
  if (article.status !== 'published') return false;
  if (article.visibility === 'staff_only') return false;
  if (article.scheduledAt) {
    const schedTime = Date.parse(article.scheduledAt);
    if (!Number.isNaN(schedTime) && schedTime > Date.now()) return false;
  }
  return true;
}

interface PortalContextValue {
  authReady: boolean;
  user: User | null;
  userAccount: UserAccount | null;
  accountSuspended: boolean;
  effectiveRole: UserRole | null;
  roleSource: 'bootstrap' | 'claim' | 'firestore' | 'none';
  tokenEmailVerified: boolean | null;
  isSuperAdmin: boolean;
  isEditor: boolean;
  isStaff: boolean;
  loadingData: boolean;
  dataError: string | null;
  settings: SiteSettings;
  pageLayouts: PageLayoutRecord[];
  locations: LocationRecord[];
  subLocations: SubLocationRecord[];
  pollingCentres: PollingCentreRecord[];
  projects: ProjectRecord[];
  projectUpdates: ProjectUpdateRecord[];
  newsArticles: NewsArticleRecord[];
  activities: ActivityRecord[];
  mediaItems: MediaItemRecord[];
  r2Assets: R2MediaAssetRecord[];
  reports: ReportRecord[];
  locationsFromDb: boolean;
  signInWithEmail: (email: string, password: string, rememberSession: boolean) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (displayName: string, email: string, password: string) => Promise<void>;
  communityAuthOpen: boolean;
  communityAuthReason: string | null;
  openCommunityAuth: (reason?: string) => void;
  closeCommunityAuth: () => void;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadAuthUser: () => Promise<boolean>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  logAudit: (action: string, entityType: string, entityId: string, summary: string) => Promise<void>;
  getPageLayout: (id: string) => PageLayoutRecord | undefined;
  navLabel: (key: string) => string;
  pageText: (key: string, fallback?: string) => string;
  locationNameBySlug: (slug?: string) => string;
  subLocationNameBySlug: (slug?: string) => string;
  pollingCentreNameById: (id?: string) => string;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [tokenRole, setTokenRole] = useState<UserRole | null>(null);
  const [tokenEmailVerified, setTokenEmailVerified] = useState<boolean | null>(null);
  const [accountSuspended, setAccountSuspended] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [communityAuthOpen, setCommunityAuthOpen] = useState(false);
  const [communityAuthReason, setCommunityAuthReason] = useState<string | null>(null);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [pageLayouts, setPageLayouts] = useState<PageLayoutRecord[]>(DEFAULT_PAGE_LAYOUTS);
  const [locations, setLocations] = useState<LocationRecord[]>(PRELIMINARY_LOCATIONS);
  const [subLocations, setSubLocations] = useState<SubLocationRecord[]>(PRELIMINARY_SUB_LOCATIONS);
  const [pollingCentres, setPollingCentres] = useState<PollingCentreRecord[]>(
    PRELIMINARY_POLLING_CENTRES
  );
  const [locationsFromDb, setLocationsFromDb] = useState(false);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [projectUpdates, setProjectUpdates] = useState<ProjectUpdateRecord[]>([]);
  const [newsArticles, setNewsArticles] = useState<NewsArticleRecord[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItemRecord[]>([]);
  const [r2Assets, setR2Assets] = useState<R2MediaAssetRecord[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);

  const isBootstrapSuperAdmin = Boolean(
    user?.email &&
      user.emailVerified &&
      user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
  );

  const { effectiveRole, roleSource } = useMemo((): {
    effectiveRole: UserRole | null;
    roleSource: 'bootstrap' | 'claim' | 'firestore' | 'none';
  } => {
    if (isBootstrapSuperAdmin) return { effectiveRole: 'super_admin', roleSource: 'bootstrap' };
    if (user?.emailVerified && tokenRole === 'super_admin') {
      return { effectiveRole: 'super_admin', roleSource: 'claim' };
    }
    if (user?.emailVerified && userAccount && userAccount.active) {
      return { effectiveRole: userAccount.role, roleSource: 'firestore' };
    }
    if (user?.emailVerified && tokenRole && !accountSuspended) {
      return { effectiveRole: tokenRole, roleSource: 'claim' };
    }
    return { effectiveRole: null, roleSource: 'none' };
  }, [isBootstrapSuperAdmin, user?.emailVerified, tokenRole, userAccount, accountSuspended]);

  const isSuperAdmin = effectiveRole === 'super_admin';
  const isEditor = effectiveRole === 'super_admin' || effectiveRole === 'editor';
  const isStaff =
    effectiveRole === 'super_admin' ||
    effectiveRole === 'editor' ||
    effectiveRole === 'contributor';

  // Dynamically apply theme colors, typography, title, SEO description, and favicon from CMS
  useEffect(() => {
    const root = document.documentElement;
    const colors = { ...DEFAULT_THEME_COLORS, ...(settings.themeColors || {}) };
    root.style.setProperty('--brand-royal', colors.primary);
    root.style.setProperty('--brand-navy', colors.navy);
    root.style.setProperty('--brand-navy-deep', colors.deepNavy);
    root.style.setProperty('--brand-magenta', colors.magenta);
    root.style.setProperty('--brand-purple', colors.purple);
    root.style.setProperty('--surface-light', colors.surface);

    const heading = settings.typography?.headingFont || 'Cormorant Garamond';
    const body = settings.typography?.bodyFont || 'DM Sans';
    root.style.setProperty('--font-heading', `'${heading}', Georgia, serif`);
    root.style.setProperty('--font-body', `'${body}', system-ui, -apple-system, sans-serif`);

    if (settings.seoTitle || settings.siteTitle) {
      document.title = settings.seoTitle || settings.siteTitle;
    }
    if (settings.seoDescription) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', settings.seoDescription);
    }
    if (settings.faviconUrl) {
      let link = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = settings.faviconUrl;
    }
  }, [settings]);

  const readTokenRole = useCallback(async (nextUser: User, forceRefresh = false): Promise<UserRole | null> => {
    try {
      const tokenResult = await nextUser.getIdTokenResult(forceRefresh);
      setTokenEmailVerified(tokenResult.claims.email_verified === true);
      const claimRole = tokenResult.claims.role;
      if (claimRole === 'super_admin' || claimRole === 'editor' || claimRole === 'contributor') {
        setTokenRole(claimRole);
        return claimRole;
      }
      setTokenRole(null);
      return null;
    } catch {
      setTokenRole(null);
      setTokenEmailVerified(null);
      return null;
    }
  }, []);

  const loadUserAccount = useCallback(async (nextUser: User, forceTokenRefresh = false) => {
    const claimRole = await readTokenRole(nextUser, forceTokenRefresh);
    if (!nextUser.emailVerified) {
      setUserAccount(null);
      setAccountSuspended(false);
      return null;
    }
    try {
      const snap = await getDoc(doc(db, 'users', nextUser.uid));
      if (snap.exists()) {
        const acct = snap.data() as UserAccount;
        const isProtectedSuper =
          nextUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() ||
          claimRole === 'super_admin';
        if (!acct.active && !isProtectedSuper) {
          setUserAccount(acct);
          setAccountSuspended(true);
          return acct;
        }
        setUserAccount(acct);
        setAccountSuspended(false);
        return acct;
      }
      setUserAccount(null);
      setAccountSuspended(false);
      return null;
    } catch {
      setUserAccount(null);
      setAccountSuspended(false);
      return null;
    }
  }, [readTokenRole]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setUserAccount(null);
        setTokenRole(null);
        setTokenEmailVerified(null);
        setAccountSuspended(false);
        setAuthReady(true);
        return;
      }
      await loadUserAccount(nextUser, true);
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserAccount]);

  const refreshData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    const readFailures: string[] = [];
    const safeRead = async <T,>(label: string, fn: () => Promise<T>): Promise<T | null> => {
      try {
        return await fn();
      } catch (err) {
        readFailures.push(`${label}: ${formatFirebaseError(err)}`);
        return null;
      }
    };
    try {
      const settingsSnap = await safeRead('settings', () => getDoc(doc(db, 'settings', 'site')));
      if (settingsSnap && settingsSnap.exists()) {
        const incoming = settingsSnap.data() as SiteSettings;
        setSettings({
          ...DEFAULT_SITE_SETTINGS,
          ...incoming,
          navLabels: { ...DEFAULT_NAV_LABELS, ...(incoming.navLabels || {}) },
          socialLinks: { ...(DEFAULT_SITE_SETTINGS.socialLinks || {}), ...(incoming.socialLinks || {}) },
          announcementBanner: {
            enabled: Boolean(incoming.announcementBanner?.enabled),
            text: incoming.announcementBanner?.text || '',
            linkLabel: incoming.announcementBanner?.linkLabel || 'Learn more',
            linkUrl: incoming.announcementBanner?.linkUrl || '/news',
          },
          themeColors: { ...DEFAULT_THEME_COLORS, ...(incoming.themeColors || {}) },
          typography: {
            headingFont: incoming.typography?.headingFont || 'Cormorant Garamond',
            bodyFont: incoming.typography?.bodyFont || 'DM Sans',
          },
          faqs: Array.isArray(incoming.faqs) ? incoming.faqs : [],
          testimonials: Array.isArray(incoming.testimonials) ? incoming.testimonials : [],
          pageTexts: { ...DEFAULT_PAGE_TEXTS, ...(incoming.pageTexts || {}) },
        });
      } else {
        setSettings(DEFAULT_SITE_SETTINGS);
      }

      const [locSnap, subSnap, pcSnap] = await Promise.all([
        getDocs(query(collection(db, 'locations'), where('wardName', '==', 'Esise Ward'), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'subLocations'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'pollingCentres'), limit(150))).catch(() => null),
      ]);

      if (locSnap && !locSnap.empty) {
        const loadedLocs = locSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LocationRecord, 'id'>) }))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setLocations(loadedLocs);
        setLocationsFromDb(true);
      } else {
        setLocations(PRELIMINARY_LOCATIONS);
        setLocationsFromDb(false);
      }

      if (subSnap && !subSnap.empty) {
        setSubLocations(
          subSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubLocationRecord, 'id'>) }))
        );
      } else {
        setSubLocations(PRELIMINARY_SUB_LOCATIONS);
      }

      if (pcSnap && !pcSnap.empty) {
        setPollingCentres(
          pcSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<PollingCentreRecord, 'id'>) }))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      } else {
        setPollingCentres(PRELIMINARY_POLLING_CENTRES);
      }

      const staffMode = isStaff;

      const [projSnap, updSnap, newsSnap, actSnap, mediaSnap, r2Snap, repSnap, layoutSnap] =
        await Promise.all([
          safeRead('projects', () =>
            getDocs(
              staffMode
                ? query(collection(db, 'projects'), limit(200))
                : query(collection(db, 'projects'), where('isPublished', '==', true), limit(200))
            )
          ),
          safeRead('projectUpdates', () => getDocs(query(collection(db, 'projectUpdates'), limit(200)))),
          safeRead('newsArticles', () =>
            getDocs(
              staffMode
                ? query(collection(db, 'newsArticles'), limit(200))
                : query(collection(db, 'newsArticles'), where('status', '==', 'published'), limit(200))
            )
          ),
          safeRead('activities', () =>
            getDocs(
              staffMode
                ? query(collection(db, 'activities'), limit(200))
                : query(collection(db, 'activities'), where('isPublished', '==', true), limit(200))
            )
          ),
          safeRead('mediaItems', () =>
            getDocs(
              staffMode
                ? query(collection(db, 'mediaItems'), limit(250))
                : query(collection(db, 'mediaItems'), where('isPublished', '==', true), limit(250))
            )
          ),
          safeRead('r2MediaAssets', () =>
            getDocs(
              staffMode
                ? query(collection(db, 'r2MediaAssets'), limit(250))
                : query(
                    collection(db, 'r2MediaAssets'),
                    where('visibility', '==', 'public'),
                    where('status', '==', 'ready'),
                    limit(150)
                  )
            )
          ),
          safeRead('reports', () =>
            getDocs(
              staffMode
                ? query(collection(db, 'reports'), limit(150))
                : query(collection(db, 'reports'), where('isPublished', '==', true), limit(150))
            )
          ),
          safeRead('pageLayouts', () =>
            getDocs(
              staffMode
                ? query(collection(db, 'pageLayouts'), limit(25))
                : query(collection(db, 'pageLayouts'), where('status', '==', 'published'), limit(25))
            )
          ),
        ]);

      if (layoutSnap && !layoutSnap.empty) {
        const fromDb = layoutSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PageLayoutRecord, 'id'>),
        }));
        const merged = new Map<string, PageLayoutRecord>();
        for (const def of DEFAULT_PAGE_LAYOUTS) merged.set(def.id, def);
        for (const item of fromDb) merged.set(item.id, item);
        setPageLayouts(Array.from(merged.values()));
      } else {
        setPageLayouts(DEFAULT_PAGE_LAYOUTS);
      }

      setProjects(
        projSnap
          ? projSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectRecord, 'id'>) }))
              .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
          : []
      );
      setProjectUpdates(
        updSnap
          ? updSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectUpdateRecord, 'id'>) }))
              .sort((a, b) => (b.updateDate || '').localeCompare(a.updateDate || ''))
          : []
      );
      setNewsArticles(
        newsSnap
          ? newsSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticleRecord, 'id'>) }))
              .sort((a, b) => {
                if ((b.isPinned ? 1 : 0) !== (a.isPinned ? 1 : 0)) {
                  return (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
                }
                return (b.publishedAt || b.createdAt || '').localeCompare(
                  a.publishedAt || a.createdAt || ''
                );
              })
          : []
      );
      setActivities(
        actSnap
          ? actSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityRecord, 'id'>) }))
              .sort((a, b) => (b.activityDate || '').localeCompare(a.activityDate || ''))
          : []
      );
      setMediaItems(
        mediaSnap
          ? mediaSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<MediaItemRecord, 'id'>) }))
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          : []
      );
      setR2Assets(
        r2Snap
          ? r2Snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<R2MediaAssetRecord, 'id'>) }))
              .sort((a, b) => (b.uploadedAt || b.createdAt || '').localeCompare(a.uploadedAt || a.createdAt || ''))
          : []
      );
      setReports(
        repSnap
          ? repSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<ReportRecord, 'id'>) }))
              .sort((a, b) =>
                (b.publishedAt || b.createdAt || '').localeCompare(a.publishedAt || a.createdAt || '')
              )
          : []
      );
      if (readFailures.length > 0 && staffMode) {
        setDataError(`Some collections failed to load: ${readFailures[0]}`);
      }
    } catch (error) {
      setDataError(formatFirebaseError(error, 'Unable to load portal records.'));
    } finally {
      setLoadingData(false);
    }
  }, [isStaff]);

  useEffect(() => {
    if (!authReady) return;
    void refreshData();
  }, [authReady, isStaff, refreshData]);

  const signInWithEmail = useCallback(
    async (email: string, password: string, rememberSession: boolean) => {
      await setPersistence(
        auth,
        rememberSession ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        const acct = await loadUserAccount(cred.user, true);
        const tokenResult = await cred.user.getIdTokenResult(false).catch(() => null);
        const isProtectedSuper =
          cred.user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() ||
          tokenResult?.claims.role === 'super_admin';
        if (acct && !acct.active && !isProtectedSuper) {
          await signOut(auth);
          throw new Error('ACCOUNT_SUSPENDED');
        }
      }
    },
    [loadUserAccount]
  );

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    provider.setCustomParameters({ prompt: 'select_account' });
    // Call signInWithPopup immediately inside the user click gesture (avoiding async work before it prevents iframe popup blocking)
    const cred = await signInWithPopup(auth, provider);
    setUser(cred.user);
    if (cred.user.emailVerified) {
      const acct = await loadUserAccount(cred.user, true);
      const tokenResult = await cred.user.getIdTokenResult(false).catch(() => null);
      const isProtectedSuper =
        cred.user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() ||
        tokenResult?.claims.role === 'super_admin';
      if (acct && !acct.active && !isProtectedSuper) {
        await signOut(auth);
        throw new Error('ACCOUNT_SUSPENDED');
      }
    }
  }, [loadUserAccount]);

  const registerWithEmail = useCallback(
    async (displayName: string, email: string, password: string) => {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanedName = displayName.trim().slice(0, 80);
      if (cleanedName) {
        await updateProfile(cred.user, { displayName: cleanedName });
      }
      await sendEmailVerification(cred.user);
      setUser(cred.user);
    },
    []
  );

  const openCommunityAuth = useCallback((reason?: string) => {
    setCommunityAuthReason(reason || null);
    setCommunityAuthOpen(true);
  }, []);

  const closeCommunityAuth = useCallback(() => {
    setCommunityAuthOpen(false);
    setCommunityAuthReason(null);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error('No active session.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const reloadAuthUser = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const refreshed = auth.currentUser;
    setUser(refreshed);
    if (refreshed.emailVerified) {
      await loadUserAccount(refreshed, true);
      return true;
    }
    return false;
  }, [loadUserAccount]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUserAccount(null);
    setTokenRole(null);
    setTokenEmailVerified(null);
    setAccountSuspended(false);
  }, []);

  const logAudit = useCallback(
    async (action: string, entityType: string, entityId: string, summary: string) => {
      if (!user || !isStaff) return;
      const logId = makeDocId('log');
      const payload: Omit<AuditLogRecord, 'id'> = {
        actorUid: user.uid,
        actorEmail: user.email || 'unknown',
        action: action.slice(0, 60),
        entityType: entityType.slice(0, 60),
        entityId: entityId.slice(0, 128),
        summary: summary.slice(0, 400),
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'auditLogs', logId), payload);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, `auditLogs/${logId}`);
        } catch {
          // Non-blocking audit log error
        }
      }
    },
    [user, isStaff]
  );

  const getPageLayout = useCallback(
    (id: string) => pageLayouts.find((p) => p.id === id),
    [pageLayouts]
  );

  const navLabel = useCallback(
    (key: string) => settings.navLabels?.[key] || DEFAULT_NAV_LABELS[key] || key,
    [settings.navLabels]
  );

  const pageText = useCallback(
    (key: string, fallback?: string) =>
      settings.pageTexts?.[key]?.trim() ||
      DEFAULT_PAGE_TEXTS[key] ||
      fallback ||
      key,
    [settings.pageTexts]
  );

  const locationNameBySlug = useCallback(
    (slug?: string) => {
      if (!slug) return 'Unassigned / Ward-wide';
      if (slug === 'ward-wide') return 'Esise Ward (All Locations)';
      return locations.find((l) => l.slug === slug)?.name || slug;
    },
    [locations]
  );

  const subLocationNameBySlug = useCallback(
    (slug?: string) => {
      if (!slug) return '';
      return subLocations.find((s) => s.slug === slug)?.name || slug;
    },
    [subLocations]
  );

  const pollingCentreNameById = useCallback(
    (id?: string) => {
      if (!id) return '';
      return pollingCentres.find((p) => p.id === id)?.name || '';
    },
    [pollingCentres]
  );

  return (
    <PortalContext.Provider
      value={{
        authReady,
        user,
        userAccount,
        accountSuspended,
        effectiveRole,
        roleSource,
        tokenEmailVerified,
        isSuperAdmin,
        isEditor,
        isStaff,
        loadingData,
        dataError,
        settings,
        pageLayouts,
        locations,
        subLocations,
        pollingCentres,
        projects,
        projectUpdates,
        newsArticles,
        activities,
        mediaItems,
        r2Assets,
        reports,
        locationsFromDb,
        signInWithEmail,
        signInWithGoogle,
        registerWithEmail,
        communityAuthOpen,
        communityAuthReason,
        openCommunityAuth,
        closeCommunityAuth,
        sendPasswordReset,
        resendVerificationEmail,
        reloadAuthUser,
        logout,
        refreshData,
        logAudit,
        getPageLayout,
        navLabel,
        pageText,
        locationNameBySlug,
        subLocationNameBySlug,
        pollingCentreNameById,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
};

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used inside PortalProvider');
  return ctx;
}
