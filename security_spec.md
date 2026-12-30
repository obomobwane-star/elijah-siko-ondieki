# Security Specification — Esise Ward Leadership Platform

## Data Invariants
1. Default-deny catch-all at root (`match /{document=**}`).
2. Resident PII in `contactMessages` is strictly write-only for public visitors (`status == 'new'`), readable/manageable only by verified Super Admin or Editor accounts.
3. `users` collection prevents self-role escalation; only Super Admin (`obomobwane@gmail.com` with `email_verified == true` or active `super_admin` user doc) can assign or modify roles.
4. Public list queries on `newsArticles`, `projects`, `activities`, `mediaItems`, and `reports` enforce published state directly in rules (`resource.data.status == 'published'` or `resource.data.isPublished == true`) for unauthenticated readers.
5. Contributors can only create draft news articles (`status == 'draft'`) and cannot publish or delete records.
6. Every document ID checks `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) and every string/array field enforces strict `.size()` caps.
7. `auditLogs` are immutable (create allowed only for authenticated staff with `actorUid == request.auth.uid`; no update/delete).
8. Every `authorId` / `uploadedBy` / `actorUid` must equal `request.auth.uid` on create.

## Dirty Dozen Adversarial Payloads
1. **Unverified Admin Spoof**: Token email `obomobwane@gmail.com` with `email_verified: false` reading `contactMessages` → DENIED.
2. **Self-Role Escalation**: Authenticated user writing `/users/{uid}` with `role: "super_admin"` → DENIED.
3. **Public PII Scraping**: Anonymous client calling `list` on `/contactMessages` → DENIED.
4. **Status Bypass on Public Contact Form**: Anonymous client submitting `/contactMessages` with `status: "reviewed"` → DENIED.
5. **Shadow Field Injection**: Editor creating a project with unexpected field `isVerifiedByCounty: true` → DENIED (`hasOnly`).
6. **ID Poisoning**: Client creating `/projects/{1500_char_string}` → DENIED (`isValidId`).
7. **Contributor Auto-Publish**: Contributor creating `/newsArticles` with `status: "published"` → DENIED.
8. **Draft Leakage**: Anonymous client calling `list` on `/newsArticles` without `status == 'published'` filter → DENIED.
9. **Audit Log Tampering**: Super Admin trying to `update` or `delete` `/auditLogs/{id}` → DENIED.
10. **Oversized Content DoW**: Client posting a `contactMessages.message` of 10,000 characters → DENIED (`size() <= 4000`).
11. **Identity Spoofing on News**: Editor creating article with `authorId: "someone_else"` → DENIED.
12. **Array Overflow**: Editor attaching 25 tags to a news article → DENIED (`size() <= 10`).
