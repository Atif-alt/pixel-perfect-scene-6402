# DocSpace

A working document workspace for creating, organizing, importing, and sharing rich-text documents. Built for the AI-Native Full Stack Developer assessment.

## Stack
React 19, TypeScript, TanStack Start / Router / Query, Vite, Tailwind CSS v4, Radix UI controls, TipTap 3, Zod, and Lovable Cloud PostgreSQL + Auth.

The existing application stack was preserved as requested. Express, Prisma and SQLite were **not** introduced: this project's managed serverless deployment cannot provide durable local SQLite storage. Cloud PostgreSQL supplies durable persistence instead.

## Working features
- Dashboard with owned/shared/recent views, title search, sorting, grid/list layouts and meaningful templates.
- Create, rename, reopen, delete with confirmation, and persistent structured rich-text content.
- Bold, italic, underline, headings, alignment, lists, undo and redo.
- One-second debounced autosave, manual save, save feedback, version conflict detection and refresh warning for unsaved edits.
- Share with any registered email, change viewer/editor access, revoke access and copy a restricted document link.
- Owner-only deletion and sharing, backend-enforced viewer access, immutable ownership.
- Import `.txt` and `.md`, up to **2 MiB (2,097,152 bytes)**. Markdown headings, emphasis, lists, quotes and code are converted to editor JSON. Raw HTML is never injected. DOCX is not supported.
- Desktop/mobile layouts, notifications, empty and failure states.

## Demo accounts
Use the sign-in screen or account menu to explore demo accounts. Demo access is opt-in; signed-out visitors see email sign-in.

| Name | Email | Password |
|---|---|---|
| Atif | atif@docspace.demo | DocSpace-demo-2026! |
| Sara | sara@docspace.demo | DocSpace-demo-2026! |
| Alex | alex@docspace.demo | DocSpace-demo-2026! |

These are deliberately public demonstration accounts, **not production identity verification**. Anyone can switch into them. Do not store sensitive information. Real Auth sessions and database policies enforce the permissions of the currently selected account, but account selection itself is public.

## Prerequisites and installation
Use Bun and a supported Node.js version for local development, plus the connected Lovable Cloud project.

```sh
bun install
bun run dev
```

The editor-managed development preview uses port 8080. Locally use the URL shown by Vite.

## Environment
The committed `.env` contains only publishable browser configuration provisioned by Lovable Cloud. Keep its `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SUPABASE_PROJECT_ID` values. The hosted platform supplies `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and private server bindings. Private bindings must never be committed or exposed to the browser.

Protected operations rely on the generated client and bearer middleware in `src/start.ts`. The application does not need an admin key for ordinary CRUD. Running against another backend requires equivalent schema, auth accounts and platform bindings; this repository is not a standalone SQLite service.

## Database setup
Applied schema is recorded in `drizzle/migrations/`. Lovable's migration tool owns the journal and applies changes. Tables: `profiles`, `documents`, `document_shares`. The profile trigger creates display names on account creation. Three confirmed demo Auth accounts were provisioned separately; demo documents/shares are inserted in the document migration. Run migrations through Lovable rather than editing generated schema metadata.

## Testing
```sh
bunx vitest run src/test/documents.test.ts src/test/app-routing.test.tsx --maxWorkers=2
```
The permission integration suite uses real signed-in clients and the connected database, not mock success responses. Set server-side `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in a local test environment; without them those integration tests are explicitly skipped. Twelve tests were executed successfully in the connected assessment environment. Tests delete their temporary document afterwards.

Browser verification exercised create → rename → bold → save → refresh; share → switch to Sara → viewer; promote Sara → shared edit → save; switch to Alex → access denied; Markdown import; search/delete; and 390px mobile navigation. No page exceptions were observed.

## Deployment
Publish through the Lovable editor, including committed browser configuration. Lovable hosts the frontend and TanStack server functions together; the database remains in Lovable Cloud across frontend deployments. No local filesystem persistence is used.

Before claiming production deployment, open the returned live URL and repeat a document save/reopen flow. See `SUBMISSION.md` for the actual deployment status. Keep the demo warning until replacing the public account switcher with private user authentication.

## Limitations
Not simultaneous real-time editing: version checks reject a stale save rather than merge it. No live cursors or presence. No DOCX, offline mode, document history, upload archive, or pagination beyond the backend's 1000-row response cap. Markdown import preserves common structures, not every Markdown extension. Internal operations use TanStack server functions, not the suggested Express REST endpoints. A failed autosave leaves a visible error; retry or reopen after resolving an edit conflict. The core application is verified, not presented as production-grade security for public demo identities.

## Deliverables
[Architecture](ARCHITECTURE.md) · [AI workflow](AI_WORKFLOW.md) · [Submission](SUBMISSION.md) · [Walkthrough link status](VIDEO_URL.txt)

## Personal email accounts
Create an account with email and password only. Confirm the email link before signing in; confirmation remains enabled. Sign-in, sign-out and password reset are supported. Personal profiles are readable only by the account owner and document collaborators. Sharing uses an owner-authorized exact-email lookup; recipients must sign up first.

A non-demo test account was used to verify actual login, private document creation, save/refresh, and sign-out. Signup confirmation state is covered by an automated client test; delivery to a real mailbox has not been verified. Public signup rejects reserved/non-deliverable test addresses.
