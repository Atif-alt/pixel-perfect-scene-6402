import { describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import type { Database } from "@/integrations/supabase/types";
const url = process.env["SUPABASE_URL"],
  key = process.env["SUPABASE_PUBLISHABLE_KEY"];
describe.runIf(!!url && !!key && !!process.env["DOCSPACE_TEST_ACCOUNT"])(
  "Personal email accounts",
  () => {
    it("signs in a non-demo email, persists a document and hides its profile from unrelated users", async () => {
      if (!url || !key) throw Error("Backend unavailable");
      const path = process.env["DOCSPACE_TEST_ACCOUNT"];
      if (!path) throw Error("Fixture required");
      const account = JSON.parse(readFileSync(path, "utf8")) as {
        email: string;
        password: string;
        id: string;
      };
      const client = (storageKey: string) =>
        createClient<Database>(url, key, {
          auth: { persistSession: false, autoRefreshToken: false, storageKey },
          global: {
            fetch: (input, init) => {
              const h = new Headers(init?.headers);
              if (h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
              h.set("apikey", key);
              return fetch(input, { ...init, headers: h });
            },
          },
        });
      const personal = client("personal-test"),
        unrelated = client("unrelated-test");
      let docId = "";
      try {
        const login = await personal.auth.signInWithPassword({
          email: account.email,
          password: account.password,
        });
        expect(login.error).toBeNull();
        expect(login.data.user?.email).toBe(account.email);
        const profile = await personal.from("profiles").select("*").eq("id", account.id).single();
        expect(profile.data?.display_name).toBe(account.email);
        const created = await personal
          .from("documents")
          .insert({ owner_id: account.id, title: "Personal account test" })
          .select("*")
          .single();
        expect(created.error).toBeNull();
        if (!created.data) throw Error("Document not created");
        docId = created.data.id;
        const read = await personal.from("documents").select("*").eq("id", docId).single();
        expect(read.data?.title).toBe("Personal account test");
        await unrelated.auth.signInWithPassword({
          email: "alex@docspace.demo",
          password: "DocSpace-demo-2026!",
        });
        const hidden = await unrelated.from("profiles").select("*").eq("id", account.id);
        expect(hidden.data).toEqual([]);
        const hiddenDoc = await unrelated.from("documents").select("*").eq("id", docId);
        expect(hiddenDoc.data).toEqual([]);
        const denied = await unrelated.rpc("share_by_email", {
          doc_id: docId,
          target_email: "sara@docspace.demo",
          access_level: "viewer",
        });
        expect(denied.error).not.toBeNull();
        const share = await personal.rpc("share_by_email", {
          doc_id: docId,
          target_email: "alex@docspace.demo",
          access_level: "viewer",
        });
        expect(share.error).toBeNull();
        const visible = await unrelated.from("profiles").select("*").eq("id", account.id);
        expect(visible.data?.[0]?.email).toBe(account.email);
        const logout = await personal.auth.signOut();
        expect(logout.error).toBeNull();
        expect((await personal.auth.getUser()).data.user).toBeNull();
      } finally {
        await personal.auth.signInWithPassword({
          email: account.email,
          password: account.password,
        });
        if (docId) await personal.from("documents").delete().eq("id", docId);
        await personal.auth.signOut();
        await unrelated.auth.signOut();
      }
    }, 30000);
  },
);
