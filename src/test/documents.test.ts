import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { importText, validateImport } from "@/features/documents/import";
import type { Database } from "@/integrations/supabase/types";

const url = process.env["SUPABASE_URL"];
const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
const integration = !!url && !!key;
const clients: SupabaseClient<Database>[] = [];
let documentId = "";
let ownerId = "";
let viewerId = "";
describe.runIf(integration)("Document persistence and database permissions", () => {
  beforeAll(async () => {
    if (!url || !key) throw Error("Backend unavailable");
    for (const email of ["atif@docspace.demo", "sara@docspace.demo", "alex@docspace.demo"]) {
      const client = createClient<Database>(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, storageKey: email },
        global: {
          fetch: (input, init) => {
            const headers = new Headers(init?.headers);
            if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
            headers.set("apikey", key);
            return fetch(input, { ...init, headers });
          },
        },
      });
      const auth = await client.auth.signInWithPassword({ email, password: "DocSpace-demo-2026!" });
      if (auth.error) throw auth.error;
      clients.push(client);
      if (email.startsWith("atif")) ownerId = auth.data.user.id;
      if (email.startsWith("sara")) viewerId = auth.data.user.id;
    }
  }, 30000);
  afterAll(async () => {
    const owner = clients[0];
    if (owner && documentId) await owner.from("documents").delete().eq("id", documentId);
    await Promise.all(clients.map((c) => c.auth.signOut()));
  });
  it("creates a document owned by the signed-in user", async () => {
    const owner = clients[0];
    if (!owner) throw Error("Owner unavailable");
    const result = await owner
      .from("documents")
      .insert({
        title: "Acceptance test document",
        owner_id: ownerId,
        content: {
          type: "doc",
          content: [{ type: "paragraph", content: [{ type: "text", text: "Original content" }] }],
        },
      })
      .select("*")
      .single();
    expect(result.error).toBeNull();
    expect(result.data?.owner_id).toBe(ownerId);
    if (!result.data) throw Error("Creation failed");
    documentId = result.data.id;
  });
  it("updates structured content and reads it back persistently", async () => {
    const owner = clients[0];
    if (!owner) throw Error("Owner unavailable");
    const content = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Persisted bold text", marks: [{ type: "bold" }] }],
        },
      ],
    };
    const update = await owner
      .from("documents")
      .update({ title: "Renamed acceptance document", content })
      .eq("id", documentId)
      .select("*")
      .single();
    expect(update.error).toBeNull();
    const result = await owner.from("documents").select("*").eq("id", documentId).single();
    expect(result.data?.title).toBe("Renamed acceptance document");
    expect(result.data?.content).toEqual(content);
    expect(result.data?.version).toBe(2);
  });
  it("does not expose a private document to an unauthorized user", async () => {
    const unauthorized = clients[2];
    if (!unauthorized) throw Error("Client unavailable");
    const result = await unauthorized.from("documents").select("*").eq("id", documentId);
    expect(result.error).toBeNull();
    expect(result.data).toEqual([]);
  });
  it("shares a document with Sara as Viewer without duplicate records", async () => {
    const owner = clients[0],
      viewer = clients[1];
    if (!owner || !viewer) throw Error("Client unavailable");
    for (let i = 0; i < 2; i++) {
      const result = await owner
        .from("document_shares")
        .upsert(
          { document_id: documentId, user_id: viewerId, permission: "viewer" },
          { onConflict: "document_id,user_id" },
        );
      expect(result.error).toBeNull();
    }
    const shares = await owner.from("document_shares").select("*").eq("document_id", documentId);
    expect(shares.data).toHaveLength(1);
    const document = await viewer.from("documents").select("*").eq("id", documentId).single();
    expect(document.data?.id).toBe(documentId);
  });
  it("prevents Viewer modification on the backend", async () => {
    const viewer = clients[1],
      owner = clients[0];
    if (!viewer || !owner) throw Error("Client unavailable");
    const result = await viewer
      .from("documents")
      .update({ title: "Viewer hacked title" })
      .eq("id", documentId)
      .select("id");
    expect(result.data ?? []).toHaveLength(0);
    const persisted = await owner.from("documents").select("title").eq("id", documentId).single();
    expect(persisted.data?.title).toBe("Renamed acceptance document");
  });
  it("allows Editors to save but prevents ownership transfer", async () => {
    const owner = clients[0],
      editor = clients[1];
    if (!owner || !editor) throw Error("Client unavailable");
    await owner
      .from("document_shares")
      .update({ permission: "editor" })
      .eq("document_id", documentId)
      .eq("user_id", viewerId);
    const update = await editor
      .from("documents")
      .update({ title: "Edited by Sara" })
      .eq("id", documentId)
      .select("*")
      .single();
    expect(update.error).toBeNull();
    expect(update.data?.title).toBe("Edited by Sara");
    const takeover = await editor
      .from("documents")
      .update({ owner_id: viewerId })
      .eq("id", documentId);
    expect(takeover.error).not.toBeNull();
  });
  it("prevents an editor deleting a document or granting access", async () => {
    const editor = clients[1],
      owner = clients[0];
    if (!editor || !owner) throw Error("Client unavailable");
    const deletion = await editor.from("documents").delete().eq("id", documentId).select("id");
    expect(deletion.data ?? []).toHaveLength(0);
    const share = await editor
      .from("document_shares")
      .insert({ document_id: documentId, user_id: ownerId, permission: "editor" });
    expect(share.error).not.toBeNull();
    const exists = await owner.from("documents").select("id").eq("id", documentId).single();
    expect(exists.data?.id).toBe(documentId);
  });
});
describe("Document import validation", () => {
  it("rejects unsupported uploads", () => {
    expect(() => validateImport("malware.exe", 123)).toThrow("Choose a .txt or .md file.");
  });
  it("rejects uploads over the 2 MB limit", () => {
    expect(() => validateImport("notes.txt", 2097153)).toThrow("2 MB");
    expect(() => validateImport("notes.txt", 2097152)).not.toThrow();
  });
  it("preserves Markdown heading and bold formatting in JSON", () => {
    const doc = importText("notes.md", "# Notes\n\nHello **team**.");
    expect(doc.content?.[0]?.type).toBe("heading");
    expect(doc.content?.[0]?.attrs?.["level"]).toBe(1);
    expect(doc.content?.[1]?.content?.find((n) => n.text === "team")?.marks).toEqual([
      { type: "bold" },
    ]);
  });
  it("imports plain text without treating it as HTML", () => {
    const doc = importText("notes.txt", "<script>unsafe</script>");
    expect(doc.content?.[0]?.content?.[0]?.text).toBe("<script>unsafe</script>");
  });
});
