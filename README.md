# Hon. Elijah Siko Ondieki — Official Leadership Portfolio & Esise Ward Portal

A location-based civic leadership portfolio, geographical project register, digital newsroom, community activity archive, reporting portal, and role-protected administration CMS for **Esise Ward, Borabu Constituency, Nyamira County, Kenya**.

## Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7
- **Mapping**: Leaflet + OpenStreetMap (approximate reference view with administrator-verified pins — official ward boundary polygons are never fabricated)
- **Analytics & Exports**: Recharts, `jsPDF`, `jspdf-autotable`, CSV export
- **Persistence & Authentication**: Firebase Firestore (Enterprise Edition), Firebase Storage, and Firebase Email/Password Authentication (`firebase-applet-config.json`), protected by hardened role-based security rules (`firestore.rules` and `storage.rules`)
- **Production Serving**: Express (`server.js`) serving the compiled `dist/` bundle on port `3000`

## Geographical Hierarchy

- **County**: Nyamira County
- **Constituency**: Borabu Constituency
- **Ward**: Esise Ward
  - **Mecheo Location** (`Matunwa Sub-location`, `Endemu Sub-location`)
  - **Ekerubo Location** (`Ekerubo Sub-location`, `Ekebuse Sub-location`)
  - **Esise Location** (`Manga Sub-location`, `Raitigo Sub-location`)
- Includes all **23 preliminary polling centres** with zero invented coordinates or administrative assignments.

## Administration & RBAC

- Sign in at `/admin/login` using **Firebase Email/Password Authentication** (includes password reset via email).
- Roles supported: `super_admin`, `editor`, `contributor`.
- Super Admin can click **Import Preliminary Directory** once on `/admin/dashboard` to persist the 3 locations, 6 sub-locations, and 23 polling centres into Firestore for full editing and GPS verification.
- Security rules live in `firestore.rules`, schema reference in `firebase-blueprint.json`, and security invariants in `security_spec.md`.

## Commands

- `npm run dev` — Start Vite development server on port 3000
- `npm run build` — Build production bundle into `dist/`
- `npm run start` — Serve production `dist/` via Express on port 3000
- `npm run lint` — Run TypeScript type check and ESLint Firestore security rules audit

## Deploying to Vercel

This project includes a ready-to-use `vercel.json` configured for Vite SPA routing (`/esise-ward/*`, `/projects/*`, `/news/*`, `/admin/*`), immutable asset caching, and security headers.

1. Push the repository to GitHub, GitLab, or Bitbucket.
2. Import the repository into **Vercel** (framework preset is auto-detected as **Vite**).
3. Keep the default build settings (`npm run build` → `dist`).
4. Deploy the project.
5. **Firebase Authorized Domains**: After deployment, open **Firebase Console → Authentication → Settings → Authorized domains** and add your `*.vercel.app` domain, `www.elijahsiko.co.ke`, and `elijahsiko.co.ke` so `/admin/login` and password reset links work in production.
6. Verify your Firestore security rules (`firestore.rules`) and Storage security rules (`storage.rules`) before sharing the portal broadly.

## Custom Domain (`www.elijahsiko.co.ke`)

`vercel.json` is configured to permanently redirect the root domain (`elijahsiko.co.ke`) to the primary domain (`https://www.elijahsiko.co.ke`), while canonical URLs, `public/robots.txt`, and `public/sitemap.xml` all use `https://www.elijahsiko.co.ke`.

1. In your `.co.ke` registrar account, ensure `elijahsiko.co.ke` is active, renewed, and using working nameservers.
2. In **Vercel → Project Settings → Domains**, add `www.elijahsiko.co.ke` as the primary domain and `elijahsiko.co.ke` set to redirect to `www.elijahsiko.co.ke`.
3. Copy the exact DNS records (A, CNAME, and any TXT verification record) displayed by Vercel into your DNS zone. Do **not** delete existing MX or unrelated records, and do not change nameservers unless you intend to move full DNS management.
4. Wait for DNS propagation and automatic SSL certificate issuance in Vercel.
5. Add both `www.elijahsiko.co.ke` and `elijahsiko.co.ke` to **Firebase Console → Authentication → Settings → Authorized domains**.

## Cloudflare R2 Object Storage

Media uploads use a **private** Cloudflare R2 bucket (`elijah-siko-media`) with server-side Firebase ID token verification, short-lived presigned upload/read URLs, `HeadObject` verification, and Firestore metadata records in `r2MediaAssets`. Existing Firebase Storage files and references remain untouched and compatible.

### Required Vercel Environment Variables (Server-Side Only)
Never prefix these with `VITE_` and never expose them to client code:
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME` (`elijah-siko-media`)
- `R2_ENDPOINT`
- `R2_REGION` (`auto`)

Optional size-limit overrides: `R2_MAX_BRANDING_MB` (`5`), `R2_MAX_IMAGE_MB` (`15`), `R2_MAX_DOCUMENT_MB` (`25`), `R2_MAX_VIDEO_MB` (`100`).

### R2 Bucket CORS Policy
Paste `r2-cors.json` into **Cloudflare Dashboard → R2 → `elijah-siko-media` → Settings → CORS Policy**. It allows only `https://www.elijahsiko.co.ke`, `https://elijahsiko.co.ke`, and `https://elijah-siko-ondieki.vercel.app` (no wildcard origins). Keep public bucket access **disabled**.

### Delivery Model
- Public approved media (`public/...`): served via `GET /api/r2/media?key=public/...` (issues a short-lived signed `GetObject` redirect, supports video Range seeking, blocks `private/` keys).
- Private documents (`private/...`): accessible only via authenticated `GET /api/r2/signed-url?key=...` (requires verified admin/staff Firebase ID token, 120-second signed URL).

