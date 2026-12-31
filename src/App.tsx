import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PortalProvider } from './contexts/PortalContext';
import { PublicLayout } from './components/PublicLayout';
import { HomePage } from './pages/HomePage';
import { EsiseWardPage } from './pages/EsiseWardPage';
import { LocationProfilePage } from './pages/LocationProfilePage';
import { AboutPage, DevelopmentAgendaPage, LeadershipJourneyPage } from './pages/AboutPages';
import { ProjectDetailPage, ProjectsPage } from './pages/ProjectsPage';
import { NewsDetailPage, NewsListPage } from './pages/NewsPage';
import { ActivitiesPage, ActivityDetailPage } from './pages/ActivitiesPage';
import { PollingCentresPage } from './pages/PollingCentresPage';
import { PhotoGalleryPage, VideoGalleryPage } from './pages/MediaPages';
import { CommunityFeedPage } from './pages/CommunityFeedPage';
import { PhotoFeedPage } from './pages/PhotoFeedPage';
import { VideoDetailPage } from './pages/VideoDetailPage';
import { PostDetailPage } from './pages/PostDetailPage';
import { PublisherProfilePage } from './pages/PublisherProfilePage';
import { ReportsPage } from './pages/ReportsPage';
import { ContactPage } from './pages/ContactPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';

function PublicPage({ children }: { children: React.ReactNode }) {
  return <PublicLayout>{children}</PublicLayout>;
}

export function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <PortalProvider>
          <BrowserRouter>
            <Routes>
            {/* Public Website Routes */}
            <Route path="/" element={<PublicPage><HomePage /></PublicPage>} />
            <Route path="/about" element={<PublicPage><AboutPage /></PublicPage>} />
            <Route path="/leadership-journey" element={<PublicPage><LeadershipJourneyPage /></PublicPage>} />
            <Route path="/vision" element={<PublicPage><DevelopmentAgendaPage /></PublicPage>} />
            <Route path="/development-agenda" element={<PublicPage><DevelopmentAgendaPage /></PublicPage>} />

            <Route path="/locations" element={<PublicPage><EsiseWardPage /></PublicPage>} />
            <Route path="/locations/:locationSlug" element={<PublicPage><LocationProfilePage /></PublicPage>} />
            <Route path="/locations/:locationSlug/:subLocationSlug" element={<PublicPage><LocationProfilePage /></PublicPage>} />

            <Route path="/esise-ward" element={<PublicPage><EsiseWardPage /></PublicPage>} />
            <Route path="/esise-ward/:locationSlug" element={<PublicPage><LocationProfilePage /></PublicPage>} />
            <Route path="/esise-ward/:locationSlug/:subLocationSlug" element={<PublicPage><LocationProfilePage /></PublicPage>} />

            <Route path="/polling-centres" element={<PublicPage><PollingCentresPage /></PublicPage>} />

            <Route path="/projects" element={<PublicPage><ProjectsPage /></PublicPage>} />
            <Route path="/projects/:projectId" element={<PublicPage><ProjectDetailPage /></PublicPage>} />

            <Route path="/news" element={<PublicPage><NewsListPage /></PublicPage>} />
            <Route path="/news/location/:locationSlug" element={<PublicPage><NewsListPage /></PublicPage>} />
            <Route path="/news/:slug" element={<PublicPage><NewsDetailPage /></PublicPage>} />

            <Route path="/activities" element={<PublicPage><ActivitiesPage /></PublicPage>} />
            <Route path="/activities/:slug" element={<PublicPage><ActivityDetailPage /></PublicPage>} />

            <Route path="/feed" element={<PublicPage><CommunityFeedPage /></PublicPage>} />
            <Route path="/profile" element={<PublicPage><PublisherProfilePage /></PublicPage>} />
            <Route path="/profile/:publisherSlug" element={<PublicPage><PublisherProfilePage /></PublicPage>} />
            <Route path="/photos" element={<PublicPage><PhotoFeedPage /></PublicPage>} />
            <Route path="/posts/:postId" element={<PublicPage><PostDetailPage /></PublicPage>} />

            <Route path="/gallery" element={<PublicPage><PhotoGalleryPage /></PublicPage>} />
            <Route path="/photo-gallery" element={<PublicPage><PhotoGalleryPage /></PublicPage>} />
            <Route path="/videos" element={<PublicPage><VideoGalleryPage /></PublicPage>} />
            <Route path="/videos/:videoId" element={<PublicPage><VideoDetailPage /></PublicPage>} />
            <Route path="/video-gallery" element={<PublicPage><VideoGalleryPage /></PublicPage>} />
            <Route path="/documents" element={<PublicPage><ReportsPage /></PublicPage>} />
            <Route path="/reports" element={<PublicPage><ReportsPage /></PublicPage>} />
            <Route path="/contact" element={<PublicPage><ContactPage /></PublicPage>} />

            {/* Administration Routes */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </PortalProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
