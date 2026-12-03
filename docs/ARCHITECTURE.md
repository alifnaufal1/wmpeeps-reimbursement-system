# WM.PEEPS Reimbursement System — Architecture Analysis

**Generated:** Read-only analysis of the codebase (no modifications made).

---

## 1. Tech Stack & Entry Points

| Layer | Technology | Files |
|-------|------------|-------|
| **Frontend Framework** | React 19 + Vite 8 (ESM) | `package.json:7-9`, `vite.config.ts:1-44` |
| **Build Tool** | Vite with `@vitejs/plugin-react` + Tailwind CSS v4 (`@tailwindcss/vite`) | `vite.config.ts:1-44`, `src/index.css:1-13` |
| **Language** | TypeScript 7 (strict, `noEmit`) | `tsconfig.json:1-28` |
| **Styling** | Tailwind CSS v4 (custom theme colors, font families) | `src/index.css:1-113` |
| **State/Logic** | React hooks (`useState`, `useEffect`, `useMemo`, `useCallback`) — no external state library | `src/App.tsx:47-605` |
| **Routing** | **None** — URL query params only (`?page=privacy`, `?scriptUrl=...`) | `src/App.tsx:48-55` |
| **Auth** | Firebase Auth v13 (Google Sign-In popup, ID tokens) | `src/services/firebaseAuth.ts:1-49`, `firebase-applet-config.json` |
| **Backend/API** | **Google Apps Script** (`Kode.gs`) deployed as Web App (`/exec`) | `Kode.gs:1-936` |
| **Data Store** | Google Sheets (3 tabs: `Reimbursements`, `Users`, `Config`) + Google Drive (receipt files) | `Kode.gs:22-70` |
| **Notifications** | `MailApp` (Apps Script) — email to admins & employees | `Kode.gs:888-900`, `Kode.gs:902-930` |
| **PDF Export** | `jspdf` (client-side) + Apps Script preview fetch | `src/utils/pdfExport.ts:1-405` |
| **Charts/Animations** | `motion` (Framer Motion) — installed but not yet used | `package.json:22` |
| **Icons** | `lucide-react` | Multiple components |
| **Date/Number Formatting** | `Intl.NumberFormat` / `Intl.DateTimeFormat` (id-ID locale) | `src/utils/formatters.ts:1-71` |

### Build & Dev Commands
```bash
npm run dev      # Vite dev server on port 3000 (HMR disabled via DISABLE_HMR env)
npm run build    # Vite production build to dist/
npm run lint     # tsc --noEmit (type-check only)
npm run preview  # Vite preview server
```

### Entry Points
- **Frontend:** `index.html:16-18` → `<div id="root">` + `<script type="module" src="/src/main.tsx">`
- **React Root:** `src/main.tsx:1-5` → `createRoot(document.getElementById('root')).render(<App />)`
- **App Shell:** `src/App.tsx:47` → `App` (handles legal pages, auth, data loading, routing by role)
- **Backend:** `Kode.gs:148-154` (`doGet` health check) + `Kode.gs:160-238` (`doPost` — single endpoint for all actions)

---

## 2. Folder Structure & Module Roles

```
wmpeeps-reimbursement-system/
├── Kode.gs                          # Google Apps Script backend (936 lines)
├── firebase-applet-config.json      # Firebase config (API key, projectId, OAuth clientId)
├── index.html                       # HTML shell (Indonesian locale, preconnect fonts)
├── package.json                     # npm scripts, deps (React 19, Vite 8, Firebase 13, etc.)
├── tsconfig.json                    # TS config (bundler resolution, path alias @/*)
├── vite.config.ts                   # Vite + Tailwind v4 + asset copy plugin
├── src/
│   ├── main.tsx                     # React bootstrap
│   ├── App.tsx                      # Main app shell (605 lines): auth, data, role routing, modals
│   ├── index.css                    # Tailwind v4 theme + Google Sign-In button override
│   ├── types/
│   │   └── reimbursement.ts         # Core TS interfaces (Claim, User, Config, Bundle)
│   ├── services/
│   │   ├── firebaseAuth.ts          # Firebase init, Google sign-in, ID token retrieval
│   │   └── googleWorkspace.ts       # Apps Script API client (fetch wrapper, file→base64)
│   ├── utils/
│   │   ├── appsScriptTemplate.ts    # Embedded Kode.gs source (for copy/download in UI)
│   │   ├── formatters.ts            # Currency, date, status helpers, CSV export
│   │   └── pdfExport.ts             # jsPDF generation with receipt image embed
│   ├── constants/
│   │   └── hrOptions.ts             # Static dropdown options (Branch, Job Level, Position, Org)
│   └── components/
│       ├── LoginView.tsx            # Google Sign-In landing page
│       ├── SetupView.tsx            # Backend connection wizard (Kode.gs copy, URL input)
│       ├── EmployeeDashboard.tsx    # Employee history table + KPI cards
│       ├── AdminDashboard.tsx       # Admin queue table + KPI, CSV export, PDF download
│       ├── AdminSettingsView.tsx    # Whitelist (HR columns), Config, Apps Script tabs
│       ├── ClaimFormModal.tsx       # Submit new / revise rejected claim (file upload)
│       ├── ClaimDetailModal.tsx     # Detail view + receipt preview + admin decision UI
│       ├── StatusText.tsx           # Reusable status badges (Approval, Overall)
│       ├── ConfirmModal.tsx         # Generic confirmation dialog (primary/danger/success)
│       ├── PaginationBar.tsx        # Client-side pagination (10/25/50/100)
│       ├── SearchableSelect.tsx     # Searchable dropdown with clear
│       └── LegalView.tsx            # Privacy / Terms pages (query param routed)
```

### Key Module Responsibilities

| Module | Responsibility |
|--------|----------------|
| `App.tsx` | **Central orchestrator**: Auth lifecycle, script URL persistence (localStorage + env), workspace bundle loading, role-based view switching, modal state (form, detail), toast/error handling, refresh sync |
| `firebaseAuth.ts` | Firebase init from `firebase-applet-config.json`; `onAuthStateChanged` subscription; `signInWithPopup` (Google); `getIdToken()` for backend verification |
| `googleWorkspace.ts` | **Apps Script API client**: `callAppsScript` (POST `text/plain` to avoid CORS preflight), `fileToBase64`, all actions (`ping`, `getWorkspaceBundle`, `submitClaim`, `reviseClaim`, `adminDecision`, `getReceiptPreview`, `saveConfig`, `saveUsers`) |
| `appsScriptTemplate.ts` | `buildAppsScriptCode()` — returns full `Kode.gs` source with Firebase API key interpolated; used for copy/download in SetupView & AdminSettingsView |
| `Kode.gs` | **Backend**: `doPost` router → `verifyFirebaseIdToken_` (calls Firebase Identity Toolkit), `resolveRole_` (admin_1/admin_2/karyawan/setup_owner/unregistered), sheet/Drive operations, email notifications |
| `EmployeeDashboard.tsx` | Employee-scoped history: filter by status, search, paginate, KPI cards (total, waiting, approved nominal, rejected) |
| `AdminDashboard.tsx` | Full claim table (all users): "Needs My Action" filter, search across HR fields, CSV export, per-row PDF download, admin decision buttons |
| `AdminSettingsView.tsx` | Three sub-tabs: (1) Whitelist — single add + bulk paste from HR sheets (6-col), draft → save to Sheet; (2) Config — admin emails, Drive folder, Apps Script URL; (3) Apps Script — view/copy/download `Kode.gs` |
| `ClaimFormModal.tsx` | New claim + revision: validation (8MB file limit, required fields), base64 file upload, confirmation modal |
| `ClaimDetailModal.tsx` | Read-only detail + receipt preview (image/PDF inline via `fetchReceiptPreview`), admin decision panel (approve/reject with note), PDF download |
| `pdfExport.ts` | `downloadClaimPdf()` — generates branded A4 PDF with claim info, approval history, receipt image embed (if image & scriptUrl) |

---

## 3. Data Flow: User Action → Frontend → Backend → Response

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant F as React App (Vite)
    participant FB as Firebase Auth
    participant AS as Apps Script (Kode.gs)
    participant GS as Google Sheets
    participant GD as Google Drive
    participant MAIL as MailApp

    Note over U,F: 1. INITIAL LOAD / AUTH
    U->>F: Opens app
    F->>FB: initAuth() → onAuthStateChanged
    FB-->>F: User object (email, displayName, uid)
    F->>F: Check localStorage/env for scriptUrl
    alt scriptUrl exists
        F->>AS: POST getWorkspaceBundle {action, idToken}
        AS->>FB: verifyFirebaseIdToken_ (Identity Toolkit API)
        FB-->>AS: {email, name}
        AS->>GS: Read Config, Users, Claims
        AS->>AS: resolveRole_ (admin_1/admin_2/karyawan/setup_owner/unregistered)
        AS->>AS: Filter claims by role (karyawan = own only)
        AS-->>F: WorkspaceBundle {config, users, claims, resolvedRole, currentUserProfile}
        F->>F: Set state, route to dashboard by role
    else no scriptUrl
        F->>U: Show SetupView (paste Web App URL)
    end

    Note over U,F: 2. EMPLOYEE SUBMITS CLAIM
    U->>F: Clicks "Ajukan Reimbursement" → ClaimFormModal
    U->>F: Fills form, selects file (≤8MB)
    F->>F: fileToBase64() → base64 string
    U->>F: Clicks "Kirim Pengajuan" → ConfirmModal → Confirm
    F->>AS: POST submitClaim {action, idToken, expenseDate, category, amount, reason, bankName, bankAccountNumber, fileBase64, fileName, fileMime}
    AS->>FB: verifyFirebaseIdToken_
    AS->>GS: Ensure schema, read Users
    AS->>GD: uploadBase64ToDrive_ → create file in Drive folder, setAnyoneWithLink VIEW
    AS->>GS: Append row to Reimbursements (23 cols)
    AS->>MAIL: notifyAdminsSafe_ (email to admin1, admin2)
    AS-->>F: {ok: true, id: "RMB-YYMMDD-XXXX"}
    F->>F: showToast, refreshWorkspace()

    Note over U,F: 3. ADMIN REVIEWS CLAIM
    U (Admin)->>F: Opens ClaimDetailModal (via AdminDashboard "Tinjau")
    F->>AS: POST getReceiptPreview {action, idToken, claimId}
    AS->>GD: Get file by ID, check size (<14MB), return base64 or externalOnly
    AS-->>F: {base64, mimeType, fileName, receiptUrl} or {externalOnly: true, receiptUrl}
    F->>U: Render image/PDF inline or "Buka di Drive" link
    U->>F: Clicks Approve/Reject → ConfirmModal → Confirm
    F->>AS: POST adminDecision {action, idToken, claimId, decision, note}
    AS->>FB: verifyFirebaseIdToken_
    AS->>GS: Find row, update status_admin_1/2, admin_note, acted_at, overall_status
    AS->>MAIL: Send email to employee (if final Disetujui/Ditolak)
    AS-->>F: {ok: true, overallStatus}
    F->>F: showToast, refreshWorkspace()

    Note over U,F: 4. ADMIN SAVES CONFIG / WHITELIST
    U (Admin/Owner)->>F: AdminSettingsView → edits → "Simpan ke Sheet"
    F->>AS: POST saveConfig / saveUsers {action, idToken, config/users}
    AS->>FB: verifyFirebaseIdToken_
    AS->>GS: Clear & rewrite Config tab or Users tab
    AS-->>F: {ok: true}
    F->>F: showToast, refreshWorkspace()
```

### Key Data Structures (TypeScript → Apps Script)

| Frontend Type | Apps Script Equivalent | Source |
|---------------|------------------------|--------|
| `ReimbursementClaim` | Row in `Reimbursements` sheet (23 cols) | `src/types/reimbursement.ts:35-60`, `Kode.gs:34-58` |
| `WhitelistUser` | Row in `Users` sheet (8 cols: HR + Role + Active) | `src/types/reimbursement.ts:62-72`, `Kode.gs:61-70` |
| `AppConfig` | Key-value rows in `Config` sheet | `src/types/reimbursement.ts:74-84`, `Kode.gs:72` |
| `WorkspaceBundle` | Aggregated response from `getWorkspaceBundle` | `src/types/reimbursement.ts:86-92`, `Kode.gs:240-301` |
| `ClaimFormPayload` | Submit/revise payload (includes `File`) | `src/types/reimbursement.ts:94-102` |

---

## 4. External Services & Configuration

| Service | Purpose | Config Location | How Key/Secret Flows |
|---------|---------|-----------------|----------------------|
| **Firebase Auth** | Google Sign-In (popup), ID token issuance | `firebase-applet-config.json:1-11` → imported in `src/services/firebaseAuth.ts:9` & `src/utils/appsScriptTemplate.ts:1` | API key (`apiKey`) embedded in frontend bundle **and** interpolated into `Kode.gs` at build time via `buildAppsScriptCode()` → `APP_DEFAULTS.FIREBASE_API_KEY` |
| **Firebase Identity Toolkit** | Backend token verification (`accounts:lookup`) | Same `apiKey` | Apps Script calls `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=API_KEY` with `idToken` |
| **Google Apps Script** | Backend API (Web App deployed as `/exec`) | URL stored in localStorage (`wm_peeps_script_url`) + `VITE_APPS_SCRIPT_URL` env + query param `?scriptUrl=` | Frontend reads from priority: query param → localStorage → env var (`src/services/googleWorkspace.ts:11-23`) |
| **Google Sheets** | Database (3 tabs: Reimbursements, Users, Config) | Spreadsheet ID auto-captured on `setupSpreadsheet()` run; stored in Config tab `spreadsheet_id` | Apps Script `SpreadsheetApp.getActiveSpreadsheet()` — bound to the container spreadsheet |
| **Google Drive** | Receipt file storage | Folder ID in Config tab `drive_folder_id` (created by `setupSpreadsheet()`) | Apps Script `DriveApp.getFolderById()` → `createFile()` → `setSharing(ANYONE_WITH_LINK, VIEW)` |
| **MailApp** | Email notifications (admins + employees) | Admin emails in Config tab (`admin_1_email`, `admin_2_email`) | `MailApp.sendEmail()` — runs as deploying user (quota applies) |
| **Google OAuth Consent** | Allows any Gmail to sign in without 403 | Google Cloud Console → OAuth Consent Screen → **Publish App** | Required for `signInWithPopup` to work for non-test users |

### Critical Config Notes
- **Firebase API Key is NOT secret** — it's safe in frontend bundle; backend uses same key for Identity Toolkit.
- **Apps Script Web App must be deployed with:** `Execute as: Me` (owner), `Who has access: Anyone` — auth is enforced by Firebase ID token verification inside `doPost`.
- **OAuth Consent Screen must be "Published"** (not "Testing") or non-listed Gmail accounts get 403 on sign-in.
- **No `.env` committed** — `VITE_APPS_SCRIPT_URL` optional; script URL primarily via localStorage/shareable link.

---

## 5. State Management & Routing

### State Management (React Hooks Only)
| State | Location | Scope |
|-------|----------|-------|
| `user` (Firebase User) | `App.tsx:59` | App-wide |
| `scriptUrl` | `App.tsx:64-66` | Persisted to localStorage (`wm_peeps_script_url`) |
| `bundle` (WorkspaceBundle) | `App.tsx:67` | App-wide, refreshed on every mutation |
| `activeTab` | `App.tsx:71` | UI navigation (employee_history / admin_queue / admin_settings) |
| `formOpen`, `inspectingClaim` | `App.tsx:72-74` | Modal visibility |
| `isMutating`, `isLoadingData` | `App.tsx:75-69` | Loading/disabled states |
| `toastMessage`, `dataError` | `App.tsx:76-69` | Transient UI feedback |
| **Per-component state** | Each component (`useState`) | Filter, search, pagination, form fields, preview loading |

**No global store (Redux/Zustand/Context)** — all state lifted to `App.tsx` and passed via props. Works because data is fetched as a single `WorkspaceBundle` and mutations trigger full refresh.

### Routing
- **No React Router** — SPA uses:
  - Query param `?page=privacy|terms` → `LegalView` (handled at `App.tsx:48-55`)
  - Query param `?scriptUrl=...` → auto-saves to localStorage & connects (`googleWorkspace.ts:13-18`)
  - Role-based view switching via `activeTab` state (`App.tsx:71`, `App.tsx:96-107`)
  - Deep linking not supported for individual claims (modals only)

---

## 6. Tech Debt & Fragile Areas

| Area | Issue | Severity | File References |
|------|-------|----------|-----------------|
| **Firebase API Key in `Kode.gs` template** | `buildAppsScriptCode()` interpolates `firebaseConfig.apiKey` into the generated Apps Script source. If `Kode.gs` is copied manually, the key is exposed in the script editor. Not a secret, but leaks project ID. | Low | `src/utils/appsScriptTemplate.ts:25`, `Kode.gs:25` |
| **Linear search for claim row** | `findClaimRowById_` scans column A row-by-row (`O(n)`). Fine for hundreds, slows at thousands. | Medium | `Kode.gs:810-820` |
| **No claim ID uniqueness guarantee** | `generateClaimId_` uses `YYMMDD + random(1000-9999)`. Collision possible on high volume same day. | Low | `Kode.gs:861-868`, `src/utils/formatters.ts:64-71` (duplicate) |
| **Duplicate `generateClaimId` logic** | Exists in both `Kode.gs` (backend) and `formatters.ts` (frontend PDF filename). Must stay in sync. | Low | `Kode.gs:861-868`, `src/utils/formatters.ts:64-71` |
| **Duplicate `computeOverallStatus`** | Frontend (`formatters.ts:37-51`) and backend (`Kode.gs:854-859`) implement same logic. Drift risk. | Low | `src/utils/formatters.ts:37-51`, `Kode.gs:854-859` |
| **No retry/backoff on Apps Script calls** | `callAppsScript` throws on network error or non-2xx. Transient failures (Apps Script cold start, quota) cause user-facing errors. | Medium | `src/services/googleWorkspace.ts:55-84` |
| **Client-side pagination only** | All claims loaded in `bundle.claims`; filtering/pagination in memory. OK for <2k rows, memory/perf degrades beyond. | Medium | `EmployeeDashboard.tsx:52-76`, `AdminDashboard.tsx:100-138` |
| **File size limit mismatch** | Frontend enforces 8MB (`ClaimFormModal.tsx:91`); backend `getReceiptPreview` allows 14MB inline (`Kode.gs:539`). Inconsistent. | Low | `src/components/ClaimFormModal.tsx:91`, `Kode.gs:539` |
| **No automated tests** | `npm run lint` only runs `tsc --noEmit`. No unit, integration, or e2e tests. | High | `package.json:11` |
| **Hardcoded HR dropdown options** | `hrOptions.ts` contains company-specific values (branches, positions, levels). Not configurable via UI. | Medium | `src/constants/hrOptions.ts:1-91` |
| **Apps Script cold start latency** | First `doPost` after idle can take 3-10s. No loading skeleton for initial `getWorkspaceBundle`. | Medium | `App.tsx:85-119` |
| **Single Apps Script URL (no multi-env)** | No staging/prod separation for backend. Changing script URL requires manual disconnect/reconnect. | Low | `App.tsx:170-188`, `SetupView.tsx:46-56` |
| **Email notification failures silent** | `notifyAdminsSafe_` and `sendDailyPendingDigest` catch and `Logger.log` only. No UI feedback if MailApp quota exhausted. | Low | `Kode.gs:888-900`, `Kode.gs:902-930` |
| **No input sanitization on HR bulk paste** | `handleBulkImport` splits on tab/comma, minimal validation. Malformed paste could create bad rows. | Low | `AdminSettingsView.tsx:130-201` |
| **Reentrancy risk on `saveConfig`/`saveUsers`** | `sheet.clearContents()` then rewrite — if script times out mid-write, data loss. No transaction/backup. | Medium | `Kode.gs:567-597`, `Kode.gs:554-572` |
| **PDF export fetches receipt per claim** | `downloadClaimPdf` calls `fetchReceiptPreview` (→ Apps Script → Drive) for each PDF. Sequential, slow for batch. | Low | `src/utils/pdfExport.ts:341-382` |
| **Role resolution order** | `resolveRole_` checks config emails first, then sheet `role` column. If both set inconsistently, config wins. Documented but subtle. | Low | `Kode.gs:629-654` |

---

## Mermaid Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["🌐 Browser (React + Vite)"]
        direction TB
        Login["LoginView<br/>Google Sign-In Popup"]
        Setup["SetupView<br/>Paste Web App URL / Copy Kode.gs"]
        AppShell["App.tsx<br/>Auth + Bundle + Role Router"]
        
        subgraph EmployeeUI["👤 Employee Dashboard"]
            EmpDash["EmployeeDashboard<br/>History Table + KPI"]
            ClaimForm["ClaimFormModal<br/>New Claim / Revision"]
        end
        
        subgraph AdminUI["🛡️ Admin Dashboard"]
            AdmDash["AdminDashboard<br/>All Claims + CSV + PDF"]
            AdmSettings["AdminSettingsView<br/>Whitelist / Config / Kode.gs"]
            ClaimDetail["ClaimDetailModal<br/>Detail + Receipt + Decision"]
        end
        
        Services["Services Layer<br/>firebaseAuth.ts + googleWorkspace.ts"]
        Utils["Utils<br/>formatters, pdfExport, appsScriptTemplate"]
    end

    subgraph Backend["☁️ Google Apps Script (Kode.gs)"]
        direction TB
        DoPost["doPost(e)<br/>Router + verifyFirebaseIdToken_"]
        Schema["ensureSchema_<br/>Sheets: Reimbursements, Users, Config"]
        Actions["Action Handlers<br/>getWorkspaceBundle, submitClaim, reviseClaim<br/>adminDecision, getReceiptPreview<br/>saveConfig, saveUsers"]
        Drive["DriveApp<br/>Upload receipts, set sharing"]
        Sheets["SpreadsheetApp<br/>Read/Write rows"]
        Mail["MailApp<br/>Notify admins & employees"]
        FirebaseVerify["UrlFetchApp → IdentityToolkit<br/>verifyFirebaseIdToken_"]
    end

    subgraph Data["💾 Google Workspace Data"]
        GSheet[("Google Sheets<br/>Reimbursements / Users / Config")]
        GDrive[("Google Drive<br/>Receipt Files")]
    end

    subgraph Auth["🔐 Firebase Auth"]
        FB["Firebase Project<br/>gen-lang-client-0616794784"]
        GoogleIdP["Google Identity Platform"]
    end

    %% Connections
    Login -->|signInWithPopup| FB
    FB -->|onAuthStateChanged| AppShell
    AppShell -->|getStoredScriptUrl| Setup
    Setup -->|onConnectScriptUrl| Services
    Services -->|POST /exec<br/>action: ping| DoPost
    DoPost -->|200 OK| Services
    Services -->|POST /exec<br/>action: getWorkspaceBundle| DoPost
    DoPost --> FirebaseVerify
    FirebaseVerify -->|email, name| DoPost
    DoPost --> Schema
    Schema --> GSheet
    DoPost --> Actions
    Actions -->|readClaims_, readUsers_| GSheet
    Actions -->|readConfigMap_| GSheet
    Actions -->|uploadBase64ToDrive_| Drive
    Drive --> GDrive
    Actions -->|notifyAdminsSafe_| Mail
    Mail -->|Email| Admins(("Admin Emails"))
    Actions -->|employee email| Mail
    Mail -->|Email| Employee(("Employee Email"))
    DoPost -->|WorkspaceBundle JSON| Services
    Services --> AppShell
    AppShell -->|role = karyawan| EmpDash
    AppShell -->|role = admin_1/2/setup_owner| AdmDash
    EmpDash -->|onOpenNewClaim| ClaimForm
    AdmDash -->|onInspectClaim| ClaimDetail
    ClaimForm -->|submitNewClaim / submitRevisionClaim| Services
    Services -->|POST submitClaim / reviseClaim| DoPost
    ClaimDetail -->|fetchReceiptPreview| Services
    Services -->|POST getReceiptPreview| DoPost
    DoPost --> Drive
    Drive -->|base64 / external| Services
    ClaimDetail -->|submitAdminDecision| Services
    Services -->|POST adminDecision| DoPost
    AdmSettings -->|saveConfigValues / saveWhitelistUsers| Services
    Services -->|POST saveConfig / saveUsers| DoPost
    Actions -->|write rows| GSheet
    AdmDash -->|downloadClaimPdf| Utils
    Utils -->|fetchReceiptPreview| Services
```

---

## Summary

The WM.PEEPS Reimbursement System is a **React + Google Apps Script** application using **Google Sheets as a database** and **Firebase Auth for identity**. The architecture is intentionally simple: a single Apps Script Web App endpoint handles all mutations and reads, with role-based data isolation enforced server-side. The frontend is a traditional SPA with prop-drilling state (no global store), using localStorage for the backend URL and query params for legal pages.

**Strengths:** Clear separation of concerns, server-side authorization, no sensitive scopes for users, self-contained setup wizard, Indonesian locale throughout.

**Main risks:** No automated testing, linear search on claims, duplicate logic between frontend/backend, silent email failures, cold-start latency, and manual backend deployment process.

**Recommended next steps (unverified — would need discussion):**
1. Add unique constraint / UUID for claim IDs
2. Implement retry with exponential backoff in `callAppsScript`
3. Move shared logic (`computeOverallStatus`, `generateClaimId`) to a shared package or codegen
4. Add integration tests (Apps Script + frontend) via `clasp` + Playwright
5. Consider indexing claim IDs in a separate sheet map for O(1) lookup
6. Make HR dropdown options configurable via Config sheet
7. Add staging/prod environment separation for Apps Script URL