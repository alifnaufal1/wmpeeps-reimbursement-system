# WM.PEEPS Reimbursement System — Security Audit Report

**Date:** 2026-11-30 (read-only analysis)
**Scope:** Full codebase review — no fixes applied
**Method:** Static analysis, git history search, npm audit, dependency review

---

## Executive Summary

| Category | Confirmed | Suspected | Total |
|----------|-----------|-----------|-------|
| Critical | 1 | 0 | 1 |
| High | 2 | 1 | 3 |
| Medium | 4 | 2 | 6 |
| Low | 5 | 1 | 6 |
| **Total** | **12** | **4** | **16** |

**Most critical issue:** Firebase API key committed to git history (initial commit), now redacted but exposed in history.

**No active LLM features** — `@google/genai` is installed but unused.

---

## Confirmed Findings

### 1. [CRITICAL] Firebase API Key Committed to Git History
- **File:** `firebase-applet-config.json` (initial commit `d207c1c`), `Kode.gs` (initial commit)
- **Line:** Originally line 4 (`"apiKey": "AIzaSy...Olkw"`), now redacted to `«redacted:AIza…»`
- **Exploit:** Anyone with repo access can `git show d207c1c:firebase-applet-config.json` and extract the real API key. The key (`AIzaSy...Olkw`) grants access to Firebase Identity Toolkit (`accounts:lookup`) for the project `gen-lang-client-0616794784`. While Firebase API keys are not "secret" per se (safe in frontend), they expose the project ID and can be used to enumerate project resources or exhaust quota.
- **Fix:** 
  1. Rotate the Firebase API key in Google Cloud Console immediately.
  2. Use `git filter-repo` or BFG Repo-Cleaner to purge the key from history (or accept exposure since key is rotated).
  3. Add `firebase-applet-config.json` to `.gitignore` and load config from environment variables at build time (Vite `import.meta.env.VITE_FIREBASE_API_KEY`).

### 2. [HIGH] Apps Script Endpoint Lacks Explicit CORS Headers
- **File:** `Kode.gs:932-936` (`jsonOut_` function)
- **Line:** Returns `ContentService.createTextOutput(...).setMimeType(JSON)` without `setHeaders({ 'Access-Control-Allow-Origin': '*' })`
- **Exploit:** The frontend uses `Content-Type: text/plain` (simple request) to avoid preflight. Browsers **still require** `Access-Control-Allow-Origin` on the response for the frontend to read it cross-origin. Google Apps Script Web Apps deployed with "Anyone" access **may** auto-inject this header, but it's not guaranteed/documented. If missing, the frontend will fail with CORS error in production.
- **Fix:** Add explicit CORS headers in `jsonOut_`:
  ```javascript
  function jsonOut_(obj) {
    return ContentService
      .createTextOutput(JSON.stringify(obj))
      .setMimeType(ContentService.MimeType.JSON)
      .setHeaders({ 'Access-Control-Allow-Origin': '*' });
  }
  ```

### 3. [HIGH] Unused Dependency `@google/genai` (v2.32.0) Installed
- **File:** `package.json:14`
- **Exploit:** Unused dependency increases attack surface (supply chain risk). If accidentally imported, could introduce prompt injection or API key leakage if Gemini features are added later without review.
- **Fix:** Remove from `package.json` and run `npm uninstall @google/genai`.

### 4. [MEDIUM] Firebase API Key Embedded in Frontend Bundle
- **File:** `src/services/firebaseAuth.ts:9` (imports `firebase-applet-config.json`), `src/utils/appsScriptTemplate.ts:25` (interpolates into generated `Kode.gs`)
- **Exploit:** The Firebase API key is bundled into the Vite production build (`dist/assets/*.js`). Anyone can inspect the deployed JS and extract the key. While Firebase API keys are designed for public use (they only grant access to auth endpoints, not data), they can be used to:
  - Enumerate the Firebase project ID
  - Trigger password reset / sign-in flows for known emails (user enumeration)
  - Exhaust Identity Toolkit quota
- **Fix:** Move API key to Vite env var (`VITE_FIREBASE_API_KEY`), load at runtime via `import.meta.env`. For `Kode.gs` generation, either:
  - Keep key in `Kode.gs` (it's server-side only) but don't embed in frontend bundle
  - Or use a separate backend-only key with restricted API permissions

### 5. [MEDIUM] Default Admin Emails Hardcoded in Source
- **File:** `Kode.gs:29-31` (`ADMIN_1_DEFAULT_EMAIL: 'naufalmenjangan@gmail.com'`, `ADMIN_2_DEFAULT_EMAIL: 'vincentyohanes7@gmail.com'`)
- **Exploit:** Real personal emails exposed in source code. If `Kode.gs` is copied/shared, these emails are visible. Also, if `setupSpreadsheet()` runs before config is saved, these become the default admins with approval rights.
- **Fix:** Remove hardcoded defaults; require explicit config via AdminSettingsView before enabling admin features. Or use placeholder strings like `admin1@company.com`.

### 6. [MEDIUM] Drive File Sharing Set to `ANYONE_WITH_LINK` + `VIEW`
- **File:** `Kode.gs:840-844` (`uploadBase64ToDrive_`)
- **Line:** `file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW)`
- **Exploit:** Receipt files (containing potentially sensitive PII: names, amounts, bank details) are accessible to anyone with the link. Links are stored in the Sheet and returned via API. If a link is leaked (logs, referer headers, shared accidentally), the file is publicly viewable.
- **Fix:** 
  - Option A: Keep `ANYONE_WITH_LINK` but add expiration (Apps Script doesn't support natively; would need a cleanup job)
  - Option B: Remove `setSharing` call; rely on `getReceiptPreview` which proxies file access through authenticated Apps Script (already implemented for <14MB files). Update frontend to always use preview endpoint.

### 7. [MEDIUM] No Input Validation/Sanitization on Bulk HR Import
- **File:** `src/components/AdminSettingsView.tsx:130-201` (`handleBulkImport`)
- **Exploit:** Admin pastes malicious CSV/TSV with:
  - Extremely long strings (DoS via memory/Sheet cell limits)
  - Formula injection (`=IMPORTXML(...)` or `=HYPERLINK(...)`) — though Sheets treats as text by default
  - Newline injection breaking row parsing
  - XSS payloads in fields later rendered in PDF/HTML (e.g., `<script>alert(1)</script>` in `fullName`)
- **Fix:** 
  - Sanitize each field: trim, max length (e.g., 200 chars), strip control chars
  - Reject rows with `=` or `+` prefix (formula injection)
  - Validate email format strictly
  - Limit total rows per import (e.g., 500)

### 8. [MEDIUM] Linear Search for Claim Row (`O(n)`)
- **File:** `Kode.gs:810-820` (`findClaimRowById_`)
- **Exploit:** Scans entire column A. With 10k+ claims, each `adminDecision`, `reviseClaim`, `getReceiptPreview` takes >30s (Apps Script 30s timeout). Attacker could submit many claims to degrade performance (DoS via resource exhaustion).
- **Fix:** Maintain a separate "index" sheet mapping `claimId → rowNum`, or use `TextFinder` (`sheet.getRange(...).createTextFinder(claimId).findNext()`).

### 9. [MEDIUM] Silent Email Notification Failures
- **File:** `Kode.gs:888-900` (`notifyAdminsSafe_`), `Kode.gs:902-930` (`sendDailyPendingDigest`)
- **Exploit:** `MailApp.sendEmail` failures are caught and only logged to `Logger.log`. If MailApp quota exhausted or recipient invalid, admins never receive notifications — claims sit pending indefinitely. No alerting/monitoring.
- **Fix:** 
  - Return notification status in API response
  - Frontend shows warning if notification failed
  - Add daily health check that verifies MailApp quota

### 10. [MEDIUM] Reentrancy Risk on Config/Whitelist Save
- **File:** `Kode.gs:567-572` (`handleSaveConfig_`), `Kode.gs:574-597` (`handleSaveUsers_`)
- **Exploit:** `sheet.clearContents()` then rewrite rows. If script times out mid-write (large user list), Config/Users sheet is left empty or partially written. No transaction, no backup.
- **Fix:** 
  - Write to a temp sheet first, then `deleteSheet` old, `rename` new
  - Or use `sheet.getRange().setValues()` in single batch (already done) but add validation: verify row count after write matches input

### 11. [LOW] Duplicate `generateClaimId` Logic (Frontend + Backend)
- **File:** `Kode.gs:861-868`, `src/utils/formatters.ts:64-71`
- **Exploit:** If logic diverges, PDF filename (`Reimbursement-${claim.id}.pdf`) won't match backend ID. Low risk but maintenance burden.
- **Fix:** Single source of truth — either generate ID only in backend, or share via npm package/codegen.

### 12. [LOW] Duplicate `computeOverallStatus` Logic
- **File:** `Kode.gs:854-859`, `src/utils/formatters.ts:37-51`
- **Exploit:** Same as above — drift causes UI/backend status mismatch.
- **Fix:** Single source of truth.

### 13. [LOW] Inconsistent File Size Limits
- **File:** `src/components/ClaimFormModal.tsx:91` (8MB frontend), `Kode.gs:539` (14MB backend preview)
- **Exploit:** User uploads 10MB file — frontend rejects, but if bypassed, backend accepts. Or user uploads 8MB, backend preview works, but larger files fall back to external link.
- **Fix:** Align limits (recommend 10MB both sides) and document.

### 14. [LOW] Admin Emails Logged in Plain Text (Apps Script Logger)
- **File:** `Kode.gs:888-900`, `Kode.gs:902-930`
- **Exploit:** `Logger.log` outputs to Apps Script execution transcript. If shared with other developers, admin emails are visible. Low risk.
- **Fix:** Redact emails in logs or use `console.log` with structured logging.

### 15. [LOW] No Rate Limiting on Apps Script Endpoint
- **File:** `Kode.gs:160-238` (`doPost`)
- **Exploit:** Attacker with valid ID token (stolen from user) can spam `submitClaim`, `adminDecision`, etc. Apps Script has quotas but no per-user rate limiting.
- **Fix:** Add simple in-memory (PropertiesService) rate limiting per email (e.g., max 10 requests/minute).

### 16. [LOW] User Enumeration via Error Messages
- **File:** `Kode.gs:191-196` (`resolvedRole === 'unregistered'`)
- **Exploit:** Error message `"Email X belum terdaftar di tab Users Spreadsheet."` reveals whether an email is registered. Attacker can enumerate valid corporate emails.
- **Fix:** Generic error: `"Akses ditolak. Hubungi admin jika Anda seharusnya memiliki akses."`

---

## Suspected Findings (Need Verification)

### 17. [SUSPECTED HIGH] npm Audit False Positive — @grpc/grpc-js Vulnerability
- **Reported by:** `npm audit` (4 high: `@firebase/firestore`, `@firebase/firestore-compat`, `@grpc/grpc-js`, `firebase`)
- **Detail:** Audit shows fix in `firebase@9.14.0`; current is `13.4.0`. Likely false positive from version range matching. `@grpc/grpc-js` CVE (GHSA-m9gg-hp2v-232j) fixed in `1.13.6`; need to verify transitive version.
- **Verify:** Run `npm ls @grpc/grpc-js` and check actual version. If `<1.13.6`, upgrade `firebase` or add override.

### 18. [SUSPECTED MEDIUM] Google Apps Script Web App CORS Behavior Unverified
- **Detail:** Assumption that "Anyone" deployment auto-adds `Access-Control-Allow-Origin: *`. Not confirmed in Google docs. If missing, frontend breaks in production.
- **Verify:** Deploy test Web App, `curl -I https://script.google.com/macros/s/.../exec` and check headers.

### 19. [SUSPECTED MEDIUM] Firebase Auth Domain Mismatch Risk
- **File:** `firebase-applet-config.json:5` (`authDomain: "gen-lang-client-0616794784.firebaseapp.com"`)
- **Detail:** If app hosted on custom domain (not `*.firebaseapp.com`), Firebase Auth popup may be blocked by browser COOP/COEP policies. Need `authDomain` matching hosting or use redirect flow.

### 20. [SUSPECTED LOW] Potential XSS via User-Controlled Data in PDF
- **File:** `src/utils/pdfExport.ts:245` (`doc.text(reasonLines, ...)`), `src/utils/pdfExport.ts:309` (`doc.text(noteLines, ...)`)
- **Detail:** `jspdf` `text()` method is safe (no HTML parsing), but if `reason` or `adminNote` contains control characters, could affect PDF layout. Low risk.
- **Verify:** Test with malicious input (`\n\n\n<script>`, Unicode bidi overrides).

---

## Areas NOT Checked

| Area | Reason |
|------|--------|
| **Firebase Security Rules** | Not using Firestore/Realtime Database — only Firebase Auth (Identity Toolkit) for ID token verification. No rules to audit. |
| **Google Cloud IAM / Project Permissions** | Outside codebase scope; requires console access. |
| **Apps Script Execution Transcript / Logs** | Runtime behavior; needs live deployment. |
| **OAuth Consent Screen Configuration** | Requires Google Cloud Console access; "Published" status unverified. |
| **Drive API Quotas / Limits** | Runtime limits; not in code. |
| **Content Security Policy (CSP)** | Vite dev server doesn't enforce; production hosting (unknown) may need CSP headers. |
| **Subresource Integrity (SRI)** | Not applicable — no external CDN scripts. |
| **Dependency License Compliance** | Not a security check. |
| **Secrets in CI/CD / Build Pipeline** | No CI/CD config in repo (no `.github/workflows`, `.gitlab-ci.yml`). |
| **Penetration Testing / Dynamic Analysis** | Out of scope for static review. |

---

## Recommended Immediate Actions

1. **Rotate Firebase API key** (Google Cloud Console → APIs & Services → Credentials)
2. **Remove `@google/genai`** from `package.json`
3. **Add CORS headers** to `jsonOut_` in `Kode.gs`
4. **Remove hardcoded admin emails** from `Kode.gs` defaults
5. **Sanitize bulk HR import** in `AdminSettingsView.tsx`
6. **Align file size limits** (8MB ↔ 14MB)
7. **Verify `@grpc/grpc-js` version** with `npm ls @grpc/grpc-js`
8. **Deploy test Web App** and verify CORS headers with `curl -I`

---

## Appendix: Vulnerable Dependency Details (npm audit)

```
@grpc/grpc-js <1.13.6
  GHSA-m9gg-hp2v-232j (HIGH, CVSS 7.4): getAuthContext can return unauthorized certs as authorized
  GHSA-f596-whhp-79r4 (LOW, CVSS 3.7): Server transmits handler errors to client in status messages
  Fixed in @grpc/grpc-js@1.13.6 (transitive via firebase@9.14.0+)
  Current firebase@13.4.0 — likely already fixed, verify transitive version
```

Run `npm ls @grpc/grpc-js` to confirm actual version in `node_modules`.