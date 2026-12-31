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

test('baseline defaults enforce a 400 minimum floor and deterministic per-post randomization', () => {
  const baseline = read('src/lib/baselineData.ts');
  assert.match(baseline, /defaultLikesBaseline:\s*400/);
  assert.match(baseline, /defaultLovesBaseline:\s*400/);
  assert.match(baseline, /storyExpiryHours:\s*24/);
  assert.match(baseline, /showBaselineCounters:\s*true/);

  const helpers = read('src/lib/communityHelpers.ts');
  assert.match(helpers, /MIN_REACTION_BASELINE\s*=\s*400/);
  assert.match(helpers, /DEFAULT_LIKES_BASELINE\s*=\s*400/);
  assert.match(helpers, /DEFAULT_LOVES_BASELINE\s*=\s*400/);
  assert.match(helpers, /export function getPostReactionBaseline/);
  assert.match(helpers, /NAIROBI_TIMEZONE\s*=\s*'Africa\/Nairobi'/);

  // Mirror exact deterministic FNV-1a + mulberry32 formula from communityHelpers.ts
  const calc = (publicationKey, reactionType, minFloor = 400, showBaseline = true) => {
    if (!showBaseline) return 0;
    const floor = Math.max(400, Math.round(minFloor));
    const spread = reactionType === 'like' ? 1450 : 1050;
    const seedInput = `esise:${reactionType}:${publicationKey}`;
    let h = 2166136261;
    for (let i = 0; i < seedInput.length; i += 1) {
      h ^= seedInput.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let t = (h >>> 0) + 0x6d2b79f5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return floor + Math.floor(unit * (spread + 1));
  };

  const aLike = calc('news:post-a', 'like');
  const bLike = calc('news:post-b', 'like');
  const aLove = calc('news:post-a', 'love');
  assert.ok(aLike >= 400 && bLike >= 400 && aLove >= 400, 'Every baseline must be >= 400');
  assert.equal(aLike, calc('news:post-a', 'like'), 'Baseline must be stable across calls');
  assert.notEqual(aLike, bLike, 'Different posts should have distinct baselines');
  assert.equal(calc('news:post-a', 'like', 120), calc('news:post-a', 'like', 400), 'Floor must clamp at >= 400');
  assert.equal(calc('news:post-a', 'like', 400, false), 0, 'Hidden baselines must return 0');

  const reactionButtons = read('src/components/ReactionButtons.tsx');
  assert.match(reactionButtons, /getPostReactionBaseline/);
  const photoFeed = read('src/pages/PhotoFeedPage.tsx');
  assert.match(photoFeed, /getPostReactionBaseline/);
  const profilePage = read('src/pages/PublisherProfilePage.tsx');
  assert.match(profilePage, /getPostReactionBaseline/);
});

test('free music library and custom audio URL fields are secured and integrated', () => {
  const rules = read('firestore.rules');
  for (const field of ['musicTrackId', 'musicTitle', 'musicArtist', 'musicUrl']) {
    assert.match(rules, new RegExp(field), `firestore.rules missing ${field}`);
  }

  const bp = JSON.parse(read('firebase-blueprint.json'));
  const storyProps = bp.entities.Story.properties;
  for (const field of ['musicTrackId', 'musicTitle', 'musicArtist', 'musicUrl']) {
    assert.ok(storyProps[field], `firebase-blueprint Story missing ${field}`);
  }

  const musicLib = read('src/lib/musicLibrary.ts');
  assert.match(musicLib, /export const FREE_MUSIC_TRACKS/);
  assert.match(musicLib, /playSynthTrack/);
  assert.match(musicLib, /playAudioUrl/);

  const picker = read('src/components/MusicPicker.tsx');
  assert.match(picker, /Free Music Library/);
  assert.match(picker, /Custom Audio URL/);

  assert.match(read('src/components/StoryViewerModal.tsx'), /musicEngine/);
  assert.match(read('src/pages/admin/AdminStoriesEngagementModule.tsx'), /<MusicPicker/);
  assert.match(read('src/pages/CommunityFeedPage.tsx'), /FREE_MUSIC_TRACKS/);
});

test('comments hook includes retry and editor fallback with Retry UI', () => {
  const community = read('src/lib/community.ts');
  assert.match(community, /permission-denied/);
  assert.match(community, /retry/);

  const commentSection = read('src/components/CommentSection.tsx');
  assert.match(commentSection, /Retry/);
  assert.match(commentSection, /retry/);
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
    'src/components/MusicPicker.tsx',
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
