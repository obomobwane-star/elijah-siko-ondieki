import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('firestore.rules defines hardened rules for comments, commentReports, and publicationLikes', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /match \/comments\/\{commentId\}/);
  assert.match(rules, /match \/commentReports\/\{reportId\}/);
  assert.match(rules, /match \/publicationLikes\/\{likeId\}/);

  assert.match(rules, /function isValidComment\(data\)/);
  assert.match(rules, /function isValidCommentReport\(data\)/);
  assert.match(rules, /function isValidPublicationLike\(data\)/);

  // Server timestamps enforced
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);

  // Atomic deterministic reporting
  assert.match(rules, /reportId == \(incoming\(\)\.commentId \+ '_' \+ request\.auth\.uid\)/);
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/commentReports\/\$\(commentId \+ '_' \+ request\.auth\.uid\)\)/);

  // Author edit / editor moderation isolation
  assert.match(rules, /existing\(\)\.userId == request\.auth\.uid/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['text', 'isEdited', 'updatedAt'\]\)/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['status', 'updatedAt'\]\)/);
  assert.match(rules, /allow update: if false;/);
});

test('firebase-blueprint.json registers Comment, CommentReport, and PublicationLike entities', () => {
  const blueprint = JSON.parse(read('firebase-blueprint.json'));
  assert.ok(blueprint.entities?.Comment, 'Missing Comment entity');
  assert.ok(blueprint.entities?.CommentReport, 'Missing CommentReport entity');
  assert.ok(blueprint.entities?.PublicationLike, 'Missing PublicationLike entity');
  assert.ok(blueprint.firestore?.['/comments/{commentId}']);
  assert.ok(blueprint.firestore?.['/commentReports/{reportId}']);
  assert.ok(blueprint.firestore?.['/publicationLikes/{likeId}']);
});

test('community query listeners enforce published status filter for public reads', () => {
  const community = read('src/lib/community.ts');
  assert.match(community, /where\('status', '==', 'published'\)/);
  assert.match(community, /where\('publicationType', 'in', \['news', 'photo', 'video', 'activity', 'post'\]\)/);
  assert.match(community, /serverTimestamp\(\)/);
  assert.match(community, /writeBatch\(db\)/);
});

test('new community UI files contain no unsafe APIs, mock data, or Captured Date labels', () => {
  const files = [
    'src/components/CommunityAuthModal.tsx',
    'src/components/CommentSection.tsx',
    'src/components/FeedCard.tsx',
    'src/components/PublicationActionBar.tsx',
    'src/pages/CommunityFeedPage.tsx',
    'src/pages/PhotoFeedPage.tsx',
    'src/pages/VideoDetailPage.tsx',
    'src/pages/PostDetailPage.tsx',
    'src/pages/admin/AdminCommentsModule.tsx',
    'src/pages/MediaPages.tsx',
    'src/pages/NewsPage.tsx',
  ];
  for (const file of files) {
    const src = read(file);
    assert.doesNotMatch(src, /dangerouslySetInnerHTML/, `${file} uses dangerouslySetInnerHTML`);
    assert.doesNotMatch(src, /window\.(alert|confirm|prompt|open)\(/, `${file} uses blocked window dialog`);
    assert.doesNotMatch(src, /Captured Date|Date Captured/i, `${file} leaks Captured Date label`);
  }
});

test('community routes and admin moderation tab are wired cleanly', () => {
  const app = read('src/App.tsx');
  assert.match(app, /path="\/feed"/);
  assert.match(app, /path="\/photos"/);
  assert.match(app, /path="\/videos\/:videoId"/);
  assert.match(app, /path="\/posts\/:postId"/);

  const dashboard = read('src/pages/admin/AdminDashboardPage.tsx');
  assert.match(dashboard, /AdminCommentsModule/);
  assert.match(dashboard, /id:\s*'comments'/);
  assert.match(dashboard, /Comment Moderation/);
});

test('communityHelpers logic enforces ID length caps, validation bounds, and strict feed eligibility', () => {
  const helpers = read('src/lib/communityHelpers.ts');
  assert.match(helpers, /MAX_COMMENT_LENGTH = 2000/);
  assert.match(helpers, /MAX_REPORT_REASON_LENGTH = 500/);
  assert.match(helpers, /article\.status !== 'published'/);
  assert.match(helpers, /article\.visibility === 'staff_only' \|\| article\.visibility === 'unlisted'/);
  assert.match(helpers, /sched > nowMs/);
  assert.match(helpers, /seenKeys\.has\(item\.key\)/);
  assert.match(helpers, /candidate\.length <= 128/);
});
