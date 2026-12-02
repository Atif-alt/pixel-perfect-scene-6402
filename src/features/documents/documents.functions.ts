import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { importText } from "./import";
import type { Json } from "@/integrations/supabase/types";

const id = z.object({ id: z.uuid() });
const content = z.custom<NonNullable<Json>>(
  (value) =>
    z.json().safeParse(value).success &&
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "type" in value &&
    value["type"] === "doc" &&
    JSON.stringify(value).length <= 2000000,
  "Invalid document content",
);
const draft = z.object({ title: z.string().trim().min(1).max(200), content });
function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}
export const listDocuments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [docs, profiles, shares] = await Promise.all([
      context.supabase.from("documents").select("*").order("updated_at", { ascending: false }),
      context.supabase.from("profiles").select("*"),
      context.supabase.from("document_shares").select("*"),
    ]);
    check(docs.error);
    check(profiles.error);
    check(shares.error);
    return {
      documents: docs.data ?? [],
      profiles: profiles.data ?? [],
      shares: shares.data ?? [],
      userId: context.userId,
    };
  });
export const getDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(id)
  .handler(async ({ data, context }) => {
    const doc = await context.supabase
      .from("documents")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    check(doc.error);
    if (!doc.data) throw new Error("This document is unavailable or you do not have access.");
    const [profiles, shares] = await Promise.all([
      context.supabase.from("profiles").select("*"),
      context.supabase.from("document_shares").select("*").eq("document_id", data.id),
    ]);
    check(profiles.error);
    check(shares.error);
    return {
      document: doc.data,
      profiles: profiles.data ?? [],
      shares: shares.data ?? [],
      userId: context.userId,
    };
  });
export const createDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(draft)
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("documents")
      .insert({
        title: data.title,
        content: data.content as NonNullable<Json>,
        owner_id: context.userId,
      })
      .select("*")
      .single();
    check(result.error);
    if (!result.data) throw new Error("Could not create document");
    return result.data;
  });
export const updateDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(draft.extend({ id: z.uuid(), version: z.number().int().positive() }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("documents")
      .update({ title: data.title, content: data.content as NonNullable<Json> })
      .eq("id", data.id)
      .eq("version", data.version)
      .select("*")
      .maybeSingle();
    check(result.error);
    if (!result.data)
      throw new Error(
        "Could not save: access changed or another editor saved a newer version. Reopen the document before editing again.",
      );
    return result.data;
  });
export const deleteDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(id)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.from("documents").delete().eq("id", data.id).select("id");
    check(result.error);
    if (!result.data?.length) throw new Error("Only the owner can delete this document.");
    return { success: true };
  });
export const shareDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({ id: z.uuid(), email: z.email(), permission: z.enum(["viewer", "editor"]) }),
  )
  .handler(async ({ data, context }) => {
    const profile = await context.supabase
      .from("profiles")
      .select("id")
      .eq("email", data.email.toLowerCase())
      .maybeSingle();
    check(profile.error);
    if (!profile.data) throw new Error("No user found with this email. Try a demo account.");
    if (profile.data.id === context.userId) throw new Error("You already own this document.");
    const result = await context.supabase
      .from("document_shares")
      .upsert(
        { document_id: data.id, user_id: profile.data.id, permission: data.permission },
        { onConflict: "document_id,user_id" },
      )
      .select("*")
      .single();
    check(result.error);
    return result.data;
  });
export const removeShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(id)
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("document_shares")
      .delete()
      .eq("id", data.id)
      .select("id");
    check(result.error);
    if (!result.data?.length) throw new Error("Only the owner can remove access.");
    return { success: true };
  });
export const importDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ name: z.string().max(255), text: z.string().max(2097152) }))
  .handler(async ({ data, context }) => {
    const json = importText(data.name, data.text);
    const result = await context.supabase
      .from("documents")
      .insert({
        title: data.name.replace(/\.(txt|md)$/i, "").slice(0, 200) || "Imported document",
        content: json as NonNullable<Json>,
        owner_id: context.userId,
      })
      .select("*")
      .single();
    check(result.error);
    if (!result.data) throw new Error("Import failed");
    return result.data;
  });
