# DocSpace architecture

## System
Browser → TanStack Start authenticated server functions → user-scoped Cloud database client → PostgreSQL RLS. React Query caches visible documents per user. TipTap owns editor commands and JSON content. The application is deployed as one frontend/server bundle; Cloud stores durable application records and real demo Auth sessions.

## Database design
- `profiles`: Auth-linked identity, display_name and unique email. Trigger-created on signup. Authenticated users can read the demo directory; only their own display_name may be updated.
- `documents`: UUID, title, structured JSON, owner profile, timestamps, integer version.
- `document_shares`: UUID, document reference with delete cascade, user profile, viewer/editor permission. Unique(document_id,user_id) prevents duplicates.
- Indexes support owner lists and user access checks. Document-share uniqueness also indexes document_id.

## API design
The suggested REST paths are replaced by first-party TanStack server functions in `src/features/documents/documents.functions.ts`:
`listDocuments`, `getDocument`, `createDocument`, `updateDocument`, `deleteDocument`, `shareDocument`, `removeShare`, `importDocument`.

Functions accept Zod-validated input. Generated middleware validates the caller and constructs a user-scoped client. Unavailable and unauthorized documents return the same message rather than reveal private titles. No service-role client is used by document CRUD. Browser file validation is repeated by server import validation. Text uploads are submitted to a server function as validated text instead of retained as original upload binaries.

## Permissions
| Action | Owner | Editor | Viewer | Unshared user |
|---|---|---|---|---|
| Read | Yes | Yes | Yes | No |
| Save title/content | Yes | Yes | No | No |
| Delete | Yes | No | No | No |
| Grant/change/revoke access | Yes | No | No | No |
| Transfer ownership | No | No | No | No |

SQL security-definer helpers use an empty search path and fully qualified names to avoid recursive RLS. Helpers are executable by authenticated users only. The INSERT and owner SELECT paths permit newly created documents to return immediately. An update trigger protects ownership, ID and creation time and increments version/updated_at. Viewer updates match no writable row; the server detects this as a failed save. Sharing updates are owner-scoped; duplicate emails update existing access.

## Saving
Content is JSON, not raw HTML. Autosave is debounced one second and serializes in-flight writes. Save captures an edit sequence; if typing continues while a request runs, subsequent changes stay dirty. UPDATE requires the last known version. A stale editor gets a visible conflict, not a silent overwrite. Back navigation waits for save; refresh warns while edits are pending.

## Tradeoffs
- Cloud PostgreSQL replaces SQLite/Prisma because this existing serverless runtime cannot persist a local database.
- TanStack server functions replace Express REST handlers to preserve framework and first-party request protection.
- Demo users are actual Auth users with public credentials: suitable for assessment, not private production accounts.
- Asynchronous sharing is working; no collaborative CRDT or real-time presence.
- Common Markdown is converted to supported nodes without injecting user HTML. DOCX and original-file storage are intentionally absent.
- No background jobs or in-memory durable state. No paid AI service is called by the app.

## Security verification
Tests call the actual Data API as separate owner/viewer/unshared sessions. They assert create, JSON persistence, private read denial, unique sharing, viewer update denial, editor update allowance, ownership transfer denial, editor delete/share denial, file-type and size checks. Browser verification tests the same sharing transitions in the real UI.
