# Hon. Elijah Siko Ondieki — Official Leadership Portfolio & Esise Ward Portal

A location-based civic leadership portfolio, geographical project register, digital newsroom, community activity archive, reporting portal, and role-protected administration CMS for **Esise Ward, Borabu Constituency, Nyamira County, Kenya**.

## Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7
- **Mapping**: Leaflet + OpenStreetMap (approximate reference view with administrator-verified pins — official ward boundary polygons are never fabricated)
- **Analytics & Exports**: Recharts, `jsPDF`, `jspdf-autotable`, CSV export
- **Persistence & Authentication**: Firebase Firestore (Enterprise Edition) and Firebase Google Sign-In (`firebase-applet-config.json`), protected by hardened role-based security rules (`firestore.rules`)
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

- Sign in at `/admin/login` using Google Sign-In.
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
5. **Firebase Google Sign-In**: After deployment, open **Firebase Console → Authentication → Settings → Authorized domains** and add your `*.vercel.app` (and any custom) domain so `/admin/login` works in production.
6. Verify your Firestore security rules in `firestore.rules` before sharing the portal broadly.

