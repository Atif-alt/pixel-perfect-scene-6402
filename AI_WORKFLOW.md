# AI development workflow

## Tools used
Lovable coding assistant; repository inspection and patch tools; Lovable Cloud provisioning and database migrations; Bun package management; Vitest; Playwright/Chromium; browser screenshots and preview error logs. No external AI model or AI gateway call is part of the application.

## Prompt structure
The uploaded assessment brief supplied priorities, UX, models, permission expectations, tests and deliverables. Work was organized into a short plan and checklist, then delivered incrementally: persistence and identities → document API → dashboard/editor → sharing/import → real tests → browser acceptance → documentation/deployment readiness.

## Acceleration
AI accelerated component scaffolding, design tokens, schema policies, server-function validation, Markdown conversion, integration tests and documentation. TipTap handles established rich-text behavior rather than generated formatting simulations.

## Modified or rejected output
- Rejected Express/SQLite filesystem deployment in favor of the existing TanStack stack and durable Cloud database.
- A first database test exposed creation visibility/identity isolation issues. The owner SELECT path was made explicit and each test client received a separate storage key; the rerun passed.
- Compiler feedback corrected nullable JSON boundaries and strict indexed-property access rather than suppressing diagnostics.
- Browser screenshot review corrected mobile sidebar transitions and allocated editor-title space.
- Deferred DOCX and real-time cursors rather than label unimplemented controls as working.

## Verification
Twelve automated tests were actually executed against connected Cloud sessions and passed. Real browser flows created, renamed, formatted, saved, reloaded, shared, enforced viewer access, promoted an editor, denied an unauthorized account, imported Markdown, searched and deleted temporary documents. Mobile layout was checked at 390px and desktop at 1440px. Preview build logs were checked for a successful build and browser page exceptions were empty. Deployment is recorded separately and is only considered complete after live verification.
