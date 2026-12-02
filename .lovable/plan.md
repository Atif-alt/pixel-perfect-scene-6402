# DocSpace implementation
1. Preserve TanStack Start and use Lovable Cloud PostgreSQL instead of SQLite/Express, which cannot persist in this hosting runtime.
2. Build a light, blue-accented dashboard and TipTap editor with structured content, explicit saves and safe autosave.
3. Seed three demo accounts; enforce owner, viewer and editor permissions in database policies.
4. Implement text and Markdown import, search, sharing management and deletion confirmation.
5. Test permission rules and real browser flows; document deployment and assessment deliverables honestly.

## Risks and tradeoffs
Demo accounts are intentionally public and must not contain sensitive information. Sharing is asynchronous, not simultaneous cursor collaboration. DOCX and a recorded walkthrough are deferred unless practical. Publishing requires testing the final live URL before declaring deployment complete.
