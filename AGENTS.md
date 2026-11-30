# WM Peeps Reimbursement System

Web app for submitting and processing reimbursements. Exported from Google AI Studio.

## Stack
- Frontend: React (Vite-style `npm` scripts)
- Backend: Google Apps Script in `Kode.gs` (serves as the API and data layer)

## Commands
- Dev: `npm run dev`
- Build: `npm run build`
- Run the build before declaring a task done, and fix any errors.

## Rules
- Never commit `.env`, API keys, or sheet/script IDs. Use environment variables.
- Ask before adding dependencies or changing architecture.
- Keep changes minimal and scoped to the request. No unrelated refactors.
- Match existing code style and file structure.

## Backend notes (`Kode.gs`)
- Changes to `Kode.gs` need a manual redeploy in Apps Script. Remind me when you edit it.
- Keep the request/response shape stable. If you change it, update the frontend calls in the same task.
- Treat reimbursement data as sensitive: don't log it or hardcode sample real data.

## When unsure
Ask a short question instead of guessing, especially for anything touching money amounts, approvals, or data storage.
