# DocSpace assessment submission

## Overview
A polished collaborative document workspace with working rich-text editing, durable persistence, public demo account switching, owner/editor/viewer sharing, and text/Markdown import.

## Application and source
- Preview: https://id-preview--1bdb9c09-3d8f-4644-b39c-38c16494852e.lovable.app
- Live deployment: https://pixel-perfect-scene-6402.lovable.app — verified with HTTP 200, actual document creation, save, refresh/readback and deletion on December 2, 2026.
- Source: this Lovable project's connected repository. A public GitHub URL has not been provided; no public URL is invented here.

## Demo credentials
atif@docspace.demo, sara@docspace.demo, alex@docspace.demo — password for all three: `DocSpace-demo-2026!`. Use the profile menu to switch. These accounts are public and must not contain sensitive information.

## Completed and verified
- [x] Dashboard, responsive navigation, title search, sort and grid/list views.
- [x] Create, rename, format, save, refresh/reopen and confirmed deletion.
- [x] TipTap structured content with headings, bold/italic/underline, alignment, lists and undo/redo.
- [x] Autosave and manual save with feedback, conflict protection and unsaved refresh warning.
- [x] Persistent documents, profiles, timestamps, shares and permissions.
- [x] Share by demo email, viewer/editor access, update and revoke access, no duplicates.
- [x] Backend enforcement for viewer/private access and owner-only sharing/deletion.
- [x] TXT/Markdown import with extension and 2 MiB validation.
- [x] Twelve passing automated tests, including live database permission tests.
- [x] Browser acceptance flow across Atif, Sara and Alex; desktop and mobile checks.
- [x] README, architecture, AI workflow and submission documentation.
- [x] Live application verified after publication.
- [ ] Recorded walkthrough URL.
- [ ] Public source repository URL supplied.

## Scope differences and known limitations
Preserved TanStack Start with Cloud PostgreSQL rather than Express/Prisma/SQLite. Internal APIs are server functions instead of the suggested REST endpoints. Collaboration is asynchronous with version conflicts, not simultaneous cursor editing. DOCX, offline access, original-file archives, history and custom private user registration are not included. Public demo credentials limit real-world security even though per-session database permissions are enforced.

## Future improvements
Private sign-in, realtime CRDT editing and presence, version history, DOCX import, pagination, permission-revocation notifications and a recorded guided walkthrough.

## Deliverables
- [README.md](README.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [AI_WORKFLOW.md](AI_WORKFLOW.md)
- [VIDEO_URL.txt](VIDEO_URL.txt)
- [Automated tests](src/test/documents.test.ts)
