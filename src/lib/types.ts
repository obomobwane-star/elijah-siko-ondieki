export type UserRole = 'super_admin' | 'editor' | 'contributor';

export type ProjectStatus =
  | 'proposed'
  | 'planned'
  | 'ongoing'
  | 'completed'
  | 'stalled'
  | 'suspended';

export type OwnershipType =
  | 'personally_initiated'
  | 'personally_supported'
  | 'participated'
  | 'government'
  | 'community_led'
  | 'future_proposal';

export type NewsStatus =
  | 'draft'
  | 'pending_review'
  | 'scheduled'
  | 'published'
  | 'archived'
  | 'rejected';

export type NewsVisibility = 'public' | 'unlisted' | 'staff_only';

export type CentreType = 'primary_school' | 'tea_buying_centre' | 'other';

export type SubmissionType = 'message' | 'suggestion' | 'concern' | 'observation';

export interface PriorityItem {
  id: string;
  title: string;
  summary: string;
  sector: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface TestimonialItem {
  id: string;
  quote: string;
  author: string;
  role: string;
}

export interface SocialLinks {
  facebook?: string;
  twitter?: string;
  youtube?: string;
  instagram?: string;
  whatsapp?: string;
}

export interface AnnouncementBanner {
  enabled: boolean;
  text: string;
  linkLabel?: string;
  linkUrl?: string;
}

export interface ThemeColors {
  primary: string;
  navy: string;
  deepNavy: string;
  magenta: string;
  purple: string;
  surface: string;
}

export interface TypographySettings {
  headingFont: 'Cormorant Garamond' | 'Playfair Display' | 'Merriweather';
  bodyFont: 'DM Sans' | 'Inter' | 'Plus Jakarta Sans';
}

export interface SiteSettings {
  siteTitle: string;
  leaderName: string;
  position: string;
  wardName: string;
  constituency: string;
  county: string;
  tagline?: string;
  biography?: string;
  leadershipJourney?: string;
  vision?: string;
  mission?: string;
  portraitUrl?: string;
  heroImageUrl?: string;
  logoUrl?: string;
  faviconUrl?: string;
  heroPrimaryCtaLabel?: string;
  heroPrimaryCtaUrl?: string;
  heroSecondaryCtaLabel?: string;
  heroSecondaryCtaUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  officeLocation?: string;
  footerText?: string;
  footerCopyright?: string;
  navLabels?: Record<string, string>;
  socialLinks?: SocialLinks;
  announcementBanner?: AnnouncementBanner;
  themeColors?: ThemeColors;
  typography?: TypographySettings;
  seoTitle?: string;
  seoDescription?: string;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  priorities?: PriorityItem[];
  faqs?: FaqItem[];
  testimonials?: TestimonialItem[];
  pageTexts?: Record<string, string>;
  directoryImported?: boolean;
  defaultLikesBaseline?: number;
  defaultLovesBaseline?: number;
  storyExpiryHours?: number;
  showBaselineCounters?: boolean;
  updatedAt?: string;
}

export type PageSectionType =
  | 'hero'
  | 'stats'
  | 'bio'
  | 'map'
  | 'projects'
  | 'news_activities'
  | 'priorities'
  | 'gallery'
  | 'reports_contact'
  | 'banner'
  | 'rich_text'
  | 'faq'
  | 'cta'
  | 'testimonials';

export type PageSectionBackground =
  | 'white'
  | 'light'
  | 'navy'
  | 'brand_gradient'
  | 'accent_gradient'
  | 'image';

export interface PageSection {
  id: string;
  type: PageSectionType;
  visible: boolean;
  kicker?: string;
  heading?: string;
  subheading?: string;
  body?: string;
  background?: PageSectionBackground;
  imageUrl?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryCtaLabel?: string;
  secondaryCtaUrl?: string;
  align?: 'left' | 'center';
}

export interface PageLayoutVersion {
  id: string;
  label: string;
  savedAt: string;
  savedBy: string;
  sections: PageSection[];
}

export interface PageLayoutRecord {
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'published';
  seoTitle?: string;
  seoDescription?: string;
  draftSections: PageSection[];
  publishedSections: PageSection[];
  versions: PageLayoutVersion[];
  updatedAt: string;
  updatedBy: string;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LocationRecord {
  id: string;
  name: string;
  slug: string;
  wardName: string;
  constituency: string;
  county: string;
  description?: string;
  imageUrl?: string;
  verified: boolean;
  lat?: number | null;
  lng?: number | null;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubLocationRecord {
  id: string;
  name: string;
  slug: string;
  locationId: string;
  locationSlug: string;
  description?: string;
  verified: boolean;
  lat?: number | null;
  lng?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PollingCentreRecord {
  id: string;
  name: string;
  code?: string;
  locationId?: string;
  locationSlug?: string;
  subLocationId?: string;
  subLocationSlug?: string;
  centreType: CentreType;
  verified: boolean;
  coordinatesVerified: boolean;
  lat?: number | null;
  lng?: number | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord {
  id: string;
  refNumber: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  locationSlug: string;
  subLocationSlug?: string;
  pollingCentreId?: string;
  coordinatesVerified?: boolean;
  lat?: number | null;
  lng?: number | null;
  startDate?: string;
  completionDate?: string;
  status: ProjectStatus;
  ownershipType: OwnershipType;
  responsibleOrg?: string;
  myRole?: string;
  verifiedCost?: string;
  fundingSource?: string;
  beneficiaryInfo?: string;
  coverImageUrl?: string;
  beforeImageUrls?: string[];
  duringImageUrls?: string[];
  afterImageUrls?: string[];
  documentUrls?: string[];
  isPublished: boolean;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectUpdateRecord {
  id: string;
  projectId: string;
  title: string;
  summary: string;
  status: ProjectStatus;
  updateDate: string;
  authorId: string;
  createdAt: string;
}

export interface GalleryMediaItem {
  objectKey: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  sortOrder: number;
  assetId?: string;
  storageProvider?: StorageProviderType;
  uploadedAt?: string;
}

export interface NewsArticleRecord {
  id: string;
  title: string;
  slug: string;
  caption?: string;
  summary: string;
  content: string;
  category: string;
  subCategory?: string;
  hashtags?: string[];
  tags?: string[];
  locationSlugs?: string[];
  primaryLocationSlug: string;
  county?: string;
  subCounty?: string;
  townVillage?: string;
  venue?: string;
  subLocationSlug?: string;
  pollingCentreId?: string;
  coordinatesVerified?: boolean;
  lat?: number | null;
  lng?: number | null;
  coverImageUrl?: string;
  coverAltText?: string;
  coverCaption?: string;
  galleryCaption?: string;
  galleryImageUrls?: string[];
  galleryMedia?: GalleryMediaItem[];
  videoUrl?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  externalUrl?: string;
  relatedPostIds?: string[];
  relatedEntityIds?: string[];
  seoTitle?: string;
  seoDescription?: string;
  authorId: string;
  authorName: string;
  status: NewsStatus;
  visibility?: NewsVisibility;
  isFeatured: boolean;
  isPinned?: boolean;
  publishedAt?: string;
  scheduledAt?: string;
  revisionCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ArticleRevisionRecord {
  id: string;
  articleId: string;
  version: number;
  title: string;
  summary: string;
  status: NewsStatus;
  authorId: string;
  authorEmail: string;
  snapshot: Partial<NewsArticleRecord>;
  createdAt: string;
}

export interface ActivityRecord {
  id: string;
  title: string;
  category: string;
  activityDate: string;
  locationSlug: string;
  subLocationSlug?: string;
  pollingCentreId?: string;
  coordinatesVerified?: boolean;
  lat?: number | null;
  lng?: number | null;
  description: string;
  participantsSummary?: string;
  outcomes?: string;
  imageUrls?: string[];
  documentUrls?: string[];
  isPublished: boolean;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaItemRecord {
  id: string;
  title: string;
  caption?: string;
  altText?: string;
  mediaType: 'photo' | 'video';
  url: string;
  thumbnailUrl?: string;
  album?: string;
  category?: string;
  locationSlug: string;
  linkedEntityType?: 'none' | 'project' | 'news' | 'activity';
  linkedEntityId?: string;
  capturedDate?: string;
  isPublished: boolean;
  uploadedBy: string;
  createdAt: string;
}

export type R2MediaCategory = 'images' | 'branding' | 'videos' | 'documents';
export type R2MediaVisibility = 'public' | 'private';
export type StorageProviderType = 'cloudflare-r2' | 'firebase-storage' | 'external';
export type R2LinkedEntityType =
  | 'none'
  | 'project'
  | 'news'
  | 'activity'
  | 'page'
  | 'banner'
  | 'report'
  | 'settings';

export interface R2MediaAssetRecord {
  id: string;
  objectKey: string;
  originalFilename: string;
  title: string;
  caption?: string;
  altText?: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
  uploadedBy: string;
  mediaCategory: R2MediaCategory;
  visibility: R2MediaVisibility;
  storageProvider: StorageProviderType;
  publicUrl?: string;
  previousUrl?: string;
  etag?: string;
  linkedEntityType?: R2LinkedEntityType;
  linkedEntityId?: string;
  status: 'ready' | 'replaced' | 'deleted';
  createdAt: string;
  updatedAt: string;
}

export interface ReportRecord {
  id: string;
  title: string;
  reportType: 'annual' | 'monthly' | 'project' | 'location' | 'priority' | 'publication' | 'document';
  summary: string;
  periodLabel?: string;
  locationSlug?: string;
  fileUrl?: string;
  isPublished: boolean;
  publishedAt?: string;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessageRecord {
  id: string;
  senderName: string;
  contactChannel?: string;
  submissionType: SubmissionType;
  locationSlug?: string;
  subject: string;
  message: string;
  attachmentUrl?: string;
  status: 'new' | 'reviewed' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export type PublicationType = 'news' | 'photo' | 'video' | 'activity' | 'post' | 'project';
export type CommentStatus = 'published' | 'hidden' | 'reported';
export type ReactionType = 'like' | 'love';

export interface CommentRecord {
  id: string;
  publicationId: string;
  publicationType: PublicationType;
  publicationTitle?: string;
  userId: string;
  displayName: string;
  photoURL?: string;
  text: string;
  parentCommentId: string;
  status: CommentStatus;
  isEdited: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface CommentReportRecord {
  id: string;
  commentId: string;
  publicationId: string;
  publicationType: PublicationType;
  reporterUid: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: unknown;
}

export interface PublicationLikeRecord {
  id: string;
  publicationId: string;
  publicationType: PublicationType;
  userId: string;
  createdAt: unknown;
}

export interface PublicationReactionRecord {
  id: string;
  publicationId: string;
  publicationType: PublicationType;
  userId: string;
  reactionType: ReactionType;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StoryRecord {
  id: string;
  publisherId: string;
  publisherName: string;
  publisherAvatarUrl?: string;
  publisherVerified: boolean;
  mediaType: 'photo' | 'video';
  mediaUrl: string;
  thumbnailUrl?: string;
  caption?: string;
  locationSlug?: string;
  musicTrackId?: string;
  musicTitle?: string;
  musicArtist?: string;
  musicUrl?: string;
  isActive: boolean;
  expiresAt: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StoryViewRecord {
  id: string;
  storyId: string;
  userId: string;
  viewedAt: unknown;
}

export const PROJECT_CATEGORIES = [
  'Roads and Infrastructure',
  'Education',
  'Healthcare',
  'Water and Sanitation',
  'Agriculture and Tea Sector',
  'Youth Development',
  'Women Empowerment',
  'Environment and Conservation',
  'Electricity and Connectivity',
  'Community Facilities',
];

export const NEWS_CATEGORIES = [
  'Community News',
  'Development News',
  'Roads and Infrastructure',
  'Education',
  'Healthcare',
  'Agriculture',
  'Water and Sanitation',
  'Youth Development',
  'Community Engagement',
  'Public Participation',
  'Leadership Updates',
  'Announcements',
];

export const NEWS_STATUS_LABELS: Record<NewsStatus, string> = {
  draft: 'Draft',
  pending_review: 'Pending Review',
  scheduled: 'Scheduled',
  published: 'Published',
  archived: 'Archived',
  rejected: 'Rejected',
};

export const ACTIVITY_CATEGORIES = [
  'Community Meetings',
  'Public Participation Forums',
  'School Visits',
  'Community Support Activities',
  'Agricultural Engagements',
  'Youth Events',
  'Women Empowerment Activities',
  'Sports Events',
  'Environmental Activities',
  'Religious & Social Engagements',
];

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  proposed: 'Proposed',
  planned: 'Planned',
  ongoing: 'Ongoing',
  completed: 'Completed',
  stalled: 'Stalled',
  suspended: 'Suspended',
};

export const OWNERSHIP_LABELS: Record<OwnershipType, string> = {
  personally_initiated: 'Personally Initiated',
  personally_supported: 'Personally Supported',
  participated: 'Participated In',
  government: 'Government Project',
  community_led: 'Community-Led Initiative',
  future_proposal: 'Future Proposal',
};

export const SUPER_ADMIN_EMAIL = 'mosiriagrow@gmail.com';
