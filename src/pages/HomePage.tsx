import React from 'react';
import { DEFAULT_HOME_PAGE_SECTIONS } from '../lib/baselineData';
import { usePortal } from '../contexts/PortalContext';
import { SectionRenderer } from '../components/SectionRenderer';

export const HomePage: React.FC = () => {
  const { getPageLayout } = usePortal();
  const homeLayout = getPageLayout('home');
  const sections =
    homeLayout && homeLayout.publishedSections && homeLayout.publishedSections.length > 0
      ? homeLayout.publishedSections
      : DEFAULT_HOME_PAGE_SECTIONS;

  return <SectionRenderer sections={sections} />;
};
