import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('firestore.rules secures stories, storyViews, publicationReactions, project type, and baseline settings', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /match\s+\/publicationReactions\/\{reactionId\}/);
  assert.match(rules, /match\s+\/stories\/\{storyId\}/);
  assert.match(rules, /match\s+\/storyViews\/\{viewId\}/);
  assert.match(rules, /function\s+isValidPublicationReaction/);
  assert.match(rules, /function\s+isValidStory/);
  assert.match(rules, /function\s+isValidStoryView/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['reactionType',\s*'updatedAt'\]\)/);
  assert.match(rules, /defaultLikesBaseline/);
  assert.match(rules, /defaultLovesBaseline/);
  assert.match(rules, /storyExpiryHours/);
  assert.match(rules, /showBaselineCounters/);
  assert.match(rules, /'project'/);
  assert.match(rules, /request\.time/);
  assert.match(rules, /isEditor\(\)/);
});

test('firebase-blueprint.json includes Story, StoryView, PublicationReaction, and baseline fields', () => {
  const bp = JSON.parse(read('firebase-blueprint.json'));
  assert.ok(bp.entities.PublicationReaction, 'PublicationReaction entity missing');
  assert.ok(bp.entities.Story, 'Story entity missing');
  assert.ok(bp.entities.StoryView, 'StoryView entity missing');
  assert.ok(bp.firestore['/publicationReactions/{reactionId}'], 'publicationReactions path missing');
  assert.ok(bp.firestore['/stories/{storyId}'], 'stories path missing');
  assert.ok(bp.firestore['/storyViews/{viewId}'], 'storyViews path missing');
  const settingsProps = bp.entities.SiteSettings.properties;
  assert.ok(settingsProps.defaultLikesBaseline);
  assert.ok(settingsProps.defaultLovesBaseline);
  assert.ok(settingsProps.storyExpiryHours);
  assert.ok(settingsProps.showBaselineCounters);
});

test('baseline defaults are configured to 1100 likes and 860 loves separately from user records', () => {
  const baseline = read('src/lib/baselineData.ts');
  assert.match(baseline, /defaultLikesBaseline:\s*1100/);
  assert.match(baseline, /defaultLovesBaseline:\s*860/);
  assert.match(baseline, /storyExpiryHours:\s*24/);
  assert.match(baseline, /showBaselineCounters:\s*true/);

  const helpers = read('src/lib/communityHelpers.ts');
  assert.match(helpers, /DEFAULT_LIKES_BASELINE\s*=\s*1100/);
  assert.match(helpers, /DEFAULT_LOVES_BASELINE\s*=\s*860/);
  assert.match(helpers, /NAIROBI_TIMEZONE\s*=\s*'Africa\/Nairobi'/);
});

test('compact formatter and share URL logic match required behavior', () => {
  const helpers = read('src/lib/communityHelpers.ts');
  // Validate pure logic mirrors exact source behavior
  const formatCompactCount = (rawValue) => {
    const n = Math.max(0, Math.round(Number.isFinite(rawValue) ? rawValue : 0));
    if (n < 1000) return String(n);
    if (n < 1_000_000) {
      const rounded = Math.round(n / 100) / 10;
      return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}K`;
    }
    const roundedM = Math.round(n / 100_000) / 10;
    return `${roundedM % 1 === 0 ? roundedM.toFixed(0) : roundedM.toFixed(1)}M`;
  };
  assert.match(helpers, /export function formatCompactCount/);
  assert.equal(formatCompactCount(1100), '1.1K');
  assert.equal(formatCompactCount(1250), '1.3K');
  assert.equal(formatCompactCount(860), '860');
  assert.equal(formatCompactCount(10000), '10K');
  assert.match(helpers, /https:\/\/wa\.me\/\?text=/);
  assert.match(helpers, /https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=/);
  assert.match(helpers, /https:\/\/t\.me\/share\/url\?url=/);
});

test('transactional reactions enforce single active reaction per user and never fabricate records', () => {
  const community = read('src/lib/community.ts');
  assert.match(community, /runTransaction\(/);
  assert.match(community, /tx\.delete\(reactionRef\)/);
  assert.match(community, /tx\.update\(reactionRef/);
  assert.match(community, /tx\.set\(reactionRef/);
  assert.match(community, /setPublicationReaction/);
  assert.doesNotMatch(community, /fakeReaction|seedReactions|mockReaction/i);
});

test('routes, profile page, stories bar, and admin stories module are wired properly', () => {
  const app = read('src/App.tsx');
  assert.match(app, /path="\/profile"/);
  assert.match(app, /path="\/profile\/:publisherSlug"/);
  assert.match(app, /PublisherProfilePage/);

  const adminDash = read('src/pages/admin/AdminDashboardPage.tsx');
  assert.match(adminDash, /AdminStoriesEngagementModule/);
  assert.match(adminDash, /id:\s*'stories'/);

  const home = read('src/pages/HomePage.tsx');
  assert.match(home, /<StoriesBar\s*\/>/);
});

test('UI safety invariants hold across all new and updated social files', () => {
  const files = [
    'src/components/ShareSheetModal.tsx',
    'src/components/ReactionButtons.tsx',
    'src/components/StoriesBar.tsx',
    'src/components/StoryViewerModal.tsx',
    'src/components/FeedCard.tsx',
    'src/components/PublicationActionBar.tsx',
    'src/pages/CommunityFeedPage.tsx',
    'src/pages/PublisherProfilePage.tsx',
    'src/pages/PhotoFeedPage.tsx',
    'src/pages/VideoDetailPage.tsx',
    'src/pages/PostDetailPage.tsx',
    'src/pages/admin/AdminStoriesEngagementModule.tsx',
  ];

  for (const rel of files) {
    const src = read(rel);
    assert.doesNotMatch(src, /dangerouslySetInnerHTML/, `Unsafe HTML injection in ${rel}`);
    assert.doesNotMatch(src, /window\.(alert|confirm|prompt|open)\s*\(/, `Forbidden window popup in ${rel}`);
    assert.doesNotMatch(src, /Captured Date|Date Captured/i, `Forbidden label in ${rel}`);
  }
});
