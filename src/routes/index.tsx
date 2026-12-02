import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Plus,
  Upload,
  Download,
  FileText,
  Users,
  Clock3,
  Search,
  LayoutGrid,
  List,
  MoreHorizontal,
  ChevronRight,
  Menu,
  X,
  FolderOpen,
  ShieldCheck,
  Trash2,
  Pencil,
  Share2,
  Loader2,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Brand,
  Avatar,
  UserMenu,
  ShareDialog,
  ErrorState,
} from "@/features/documents/workspace-ui";
import { useDemoAuth } from "@/features/documents/demo-auth";
import {
  listDocuments,
  createDocument,
  deleteDocument,
  updateDocument,
  importDocument,
} from "@/features/documents/documents.functions";
import { validateImport } from "@/features/documents/import";
import type { JSONContent } from "@tiptap/core";
import type { Json } from "@/integrations/supabase/types";
import { PdfExportDialog } from "@/features/documents/pdf-export-dialog";
import { AccountPage } from "@/features/documents/account-form";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DocSpace — Your workspace" },
      {
        name: "description",
        content:
          "Your ideas, all in one place. Create, edit, import and share documents with your team in DocSpace.",
      },
      { property: "og:title", content: "DocSpace — Your workspace" },
      {
        property: "og:description",
        content: "A quiet, connected home for your documents and ideas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});
type View = "all" | "owned" | "shared" | "recent";
const templates = [
  { name: "Blank document", sub: "A fresh start", style: "blank", title: "Untitled document" },
  {
    name: "Meeting notes",
    sub: "Keep everyone on the same page",
    style: "meeting",
    title: "Meeting notes",
  },
  {
    name: "Project proposal",
    sub: "Turn your plans into progress",
    style: "project",
    title: "Project proposal",
  },
  { name: "Brainstorm", sub: "Give your ideas some space", style: "ideas", title: "Brainstorm" },
];
function templateContent(title: string): JSONContent {
  if (title === "Untitled document") return { type: "doc", content: [{ type: "paragraph" }] };
  const headings =
    title === "Meeting notes"
      ? ["Agenda", "Discussion", "Action items"]
      : title === "Project proposal"
        ? ["Overview", "Objectives", "Next steps"]
        : ["The big idea", "What if…", "Next to explore"];
  return {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: title }] },
      ...headings.flatMap((text) => [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] },
        { type: "paragraph" },
      ]),
    ],
  };
}
function contentText(node: JSONContent): string {
  return node.text ?? node.content?.map(contentText).join(" ") ?? "";
}
function DocumentPreview({ content }: { content: Json }) {
  const nodes = (content as JSONContent).content ?? [];
  return (
    <div className="document-preview">
      {nodes.slice(0, 7).map((n, i) =>
        n.type === "heading" ? (
          n.attrs?.["level"] === 1 ? (
            <h3 key={i}>{contentText(n)}</h3>
          ) : (
            <h4 key={i}>{contentText(n)}</h4>
          )
        ) : n.type === "bulletList" || n.type === "orderedList" ? (
          <ul key={i}>
            {n.content?.slice(0, 3).map((li, j) => (
              <li key={j}>{contentText(li)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{contentText(n).slice(0, 240)}</p>
        ),
      )}
    </div>
  );
}
function Dashboard() {
  const { user, loading, error, switchUser } = useDemoAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const listDocs = useServerFn(listDocuments);
  const create = useServerFn(createDocument);
  const remove = useServerFn(deleteDocument);
  const update = useServerFn(updateDocument);
  const upload = useServerFn(importDocument);
  const query = useQuery({
    queryKey: ["documents", user?.id],
    queryFn: () => listDocs(),
    enabled: !!user && !loading,
  });
  const [view, setView] = useState<View>("all");
  const [search, setSearch] = useState("");
  const [layout, setLayout] = useState("grid");
  const [sort, setSort] = useState("modified");
  const [mobile, setMobile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shareId, setShareId] = useState<string | null>(null);
  const [exportId, setExportId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const docs = query.data?.documents ?? [];
  const owned = docs.filter((d) => d.owner_id === user?.id);
  const shared = docs.filter((d) => d.owner_id !== user?.id);
  const current = (view === "owned" ? owned : view === "shared" ? shared : docs)
    .filter((d) => d.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) =>
      sort === "name"
        ? a.title.localeCompare(b.title)
        : new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
    );
  const userName = String(user?.user_metadata["display_name"] ?? user?.email ?? "there");
  async function newDoc(docTitle = "Untitled document") {
    setBusy(true);
    try {
      const doc = await create({
        data: { title: docTitle, content: templateContent(docTitle) as NonNullable<Json> },
      });
      await qc.invalidateQueries({ queryKey: ["documents"] });
      await navigate({ to: "/document/$id", params: { id: doc.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create document");
    } finally {
      setBusy(false);
    }
  }
  async function doDelete() {
    if (!deleteId) return;
    setBusy(true);
    try {
      await remove({ data: { id: deleteId } });
      setDeleteId(null);
      toast.success("Document deleted");
      await query.refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete document");
    } finally {
      setBusy(false);
    }
  }
  async function rename() {
    const doc = docs.find((d) => d.id === renameId);
    if (!doc) return;
    setBusy(true);
    try {
      await update({ data: { id: doc.id, title, content: doc.content, version: doc.version } });
      setRenameId(null);
      toast.success("Document renamed");
      await query.refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not rename document");
    } finally {
      setBusy(false);
    }
  }
  async function importFile(file: File) {
    setBusy(true);
    try {
      validateImport(file.name, file.size);
      const text = await file.text();
      const doc = await upload({ data: { name: file.name, text } });
      setImportOpen(false);
      toast.success("Document imported");
      await qc.invalidateQueries({ queryKey: ["documents"] });
      await navigate({ to: "/document/$id", params: { id: doc.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not import file");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  function chooseView(v: View) {
    setView(v);
    setMobile(false);
  }
  if (!loading && !user) return <AccountPage />;
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <div className="flex items-center justify-between">
          <Brand />
          <Button
            variant="ghost"
            size="icon"
            className="mobile-menu"
            onClick={() => setMobile(false)}
            aria-label="Close navigation"
          >
            <X />
          </Button>
        </div>
        <Button
          className="w-full h-11 text-xs gap-2"
          disabled={busy || !user}
          onClick={() => {
            void newDoc();
          }}
        >
          <Plus />
          New document
        </Button>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Workspace">
          <Button
            variant="ghost"
            className={view === "all" ? "active" : ""}
            onClick={() => chooseView("all")}
          >
            <LayoutGrid />
            All documents<span className="nav-count">{docs.length}</span>
          </Button>
          <Button
            variant="ghost"
            className={view === "owned" ? "active" : ""}
            onClick={() => chooseView("owned")}
          >
            <FileText />
            My documents<span className="nav-count">{owned.length}</span>
          </Button>
          <Button
            variant="ghost"
            className={view === "shared" ? "active" : ""}
            onClick={() => chooseView("shared")}
          >
            <Users />
            Shared with me<span className="nav-count">{shared.length}</span>
          </Button>
          <Button
            variant="ghost"
            className={view === "recent" ? "active" : ""}
            onClick={() => chooseView("recent")}
          >
            <Clock3 />
            Recent
          </Button>
        </nav>
        <div className="sidebar-bottom">
          <div className="workspace-note">
            <div className="flex gap-2 items-center text-xs font-semibold">
              <ShieldCheck size={15} className="text-success" />A space for your best work
            </div>
            <p>
              Every idea starts with a document.
              <br />
              Make this space your own.
            </p>
          </div>
          <UserMenu />
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <Button
            className="mobile-menu"
            variant="ghost"
            size="icon"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </Button>
          <div className="search-wrap">
            <Search size={18} />
            <input
              aria-label="Search documents"
              placeholder="Search your documents…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Clear search"
                onClick={() => setSearch("")}
              >
                <X />
              </Button>
            )}
          </div>
          <div className="topbar-right">
            <span className="demo-badge">
              {user?.email?.endsWith("@docspace.demo") ? "Demo workspace" : "Personal workspace"}
            </span>
            <UserMenu compact />
          </div>
        </header>
        <main className="content-wrap">
          <div className="page-heading">
            <div>
              <h1 className="break-words">
                {view === "all"
                  ? `Welcome back, ${userName}`
                  : view === "owned"
                    ? "My documents"
                    : view === "shared"
                      ? "Shared with me"
                      : "Recent documents"}
                <span className="text-primary">.</span>
              </h1>
              <p>
                {view === "shared"
                  ? "Good work happens together. Here’s what your team has shared."
                  : "A little space for your ideas. A lot of room to create."}
              </p>
            </div>
            <div className="heading-actions">
              <Button
                variant="outline"
                onClick={() => setImportOpen(true)}
                disabled={busy || !user}
              >
                <Upload />
                Import document
              </Button>
              <Button
                onClick={() => {
                  void newDoc();
                }}
                disabled={busy || !user}
              >
                <Plus />
                New document
              </Button>
            </div>
          </div>
          {view !== "shared" && !search && (
            <section>
              <div className="section-heading">
                <h2>Start something new</h2>
                <span>From a blank page to your next big idea</span>
              </div>
              <div className="template-grid">
                {templates.map((t) => (
                  <Button
                    key={t.name}
                    variant="ghost"
                    className="template-button"
                    disabled={busy || !user}
                    onClick={() => {
                      void newDoc(t.title);
                    }}
                  >
                    <div
                      className={`template-preview ${t.style === "blank" ? "blank-preview" : `template-${t.style}`}`}
                    >
                      {t.style === "blank" ? (
                        <Plus size={32} strokeWidth={1.3} />
                      ) : (
                        <div className="mini-paper">
                          <h4>{t.name}</h4>
                          <div className="mini-line" />
                          <div className="mini-line short" />
                          <div className="mini-heading" />
                          <div className="mini-line" />
                          <div className="mini-line" />
                          <div className="mini-line short" />
                          <div className="mini-heading" />
                          <div className="mini-line" />
                        </div>
                      )}
                    </div>
                    <p>{t.name}</p>
                    <small>{t.sub}</small>
                  </Button>
                ))}
              </div>
            </section>
          )}
          <section className="docs-section">
            <div className="section-heading">
              <h2>
                {search
                  ? "Search results"
                  : view === "all"
                    ? "Your documents"
                    : view === "owned"
                      ? "Made by you"
                      : view === "shared"
                        ? "Shared with you"
                        : "Recently updated"}{" "}
                <span className="ml-2 text-[10px] font-normal">{current.length} documents</span>
              </h2>
              <Clock3 size={15} className="text-muted-foreground" />
            </div>
            <div className="docs-controls">
              <div className="doc-tabs">
                <Button
                  variant="ghost"
                  className={view === "all" || view === "recent" ? "active" : ""}
                  onClick={() => setView("all")}
                >
                  All documents
                </Button>
                <Button
                  variant="ghost"
                  className={view === "owned" ? "active" : ""}
                  onClick={() => setView("owned")}
                >
                  Owned by me
                </Button>
                <Button
                  variant="ghost"
                  className={view === "shared" ? "active" : ""}
                  onClick={() => setView("shared")}
                >
                  Shared with me
                </Button>
              </div>
              <div className="view-controls">
                <select
                  aria-label="Sort documents"
                  className="sort-select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="modified">Last modified</option>
                  <option value="name">Document name</option>
                </select>
                <div className="view-toggle">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Grid view"
                    className={layout === "grid" ? "active" : ""}
                    onClick={() => setLayout("grid")}
                  >
                    <LayoutGrid size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="List view"
                    className={layout === "list" ? "active" : ""}
                    onClick={() => setLayout("list")}
                  >
                    <List size={14} />
                  </Button>
                </div>
              </div>
            </div>
            {loading || query.isPending ? (
              <div className="loading-state">
                <Loader2 className="animate-spin" />
              </div>
            ) : error ? (
              <ErrorState
                message={error}
                retry={() => {
                  void switchUser("Atif");
                }}
              />
            ) : query.isError ? (
              <ErrorState
                message={query.error.message}
                retry={() => {
                  void query.refetch();
                }}
              />
            ) : current.length === 0 ? (
              <div className="empty-state">
                <FolderOpen size={34} />
                <h3>{search ? "No documents found" : "A fresh page awaits"}</h3>
                <p>
                  {search
                    ? "Try a different title."
                    : view === "shared"
                      ? "Documents shared with you will appear here."
                      : "Create your first document and make it your own."}
                </p>
                {!search && view !== "shared" && (
                  <Button
                    onClick={() => {
                      void newDoc();
                    }}
                  >
                    <Plus />
                    New document
                  </Button>
                )}
              </div>
            ) : (
              <div className={layout === "grid" ? "documents-grid" : "documents-grid list-mode"}>
                {current.map((doc) => {
                  const owner = query.data?.profiles.find((p) => p.id === doc.owner_id);
                  const isOwned = doc.owner_id === user?.id;
                  const access = query.data?.shares.find(
                    (s) => s.document_id === doc.id && s.user_id === user?.id,
                  )?.permission;
                  const canEdit = isOwned || access === "editor";
                  const hasShares = query.data?.shares.some((s) => s.document_id === doc.id);
                  return (
                    <article className="document-card" key={doc.id}>
                      <Link
                        className="document-preview-link"
                        to="/document/$id"
                        params={{ id: doc.id }}
                        aria-label={`Open ${doc.title}`}
                      >
                        <DocumentPreview content={doc.content} />
                      </Link>
                      <div className="doc-card-info">
                        <div className="doc-title-row">
                          <FileText />
                          <Link to="/document/$id" params={{ id: doc.id }} title={doc.title}>
                            {doc.title}
                          </Link>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Options for ${doc.title}`}
                              >
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onSelect={() => {
                                  void navigate({ to: "/document/$id", params: { id: doc.id } });
                                }}
                              >
                                <ArrowUpRight />
                                Open document
                              </DropdownMenuItem>
                              {canEdit && (
                                <DropdownMenuItem
                                  onSelect={() => {
                                    setRenameId(doc.id);
                                    setTitle(doc.title);
                                  }}
                                >
                                  <Pencil />
                                  Rename
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onSelect={() => setShareId(doc.id)}>
                                <Share2 />
                                {isOwned ? "Share" : "View access"}
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => setExportId(doc.id)}>
                                <Download />
                                Export as PDF
                              </DropdownMenuItem>
                              {isOwned && (
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onSelect={() => setDeleteId(doc.id)}
                                >
                                  <Trash2 />
                                  Delete
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <div className="doc-meta">
                          <span className="owner-chip">
                            <Avatar name={owner?.display_name ?? "User"} />
                            {isOwned ? "You" : owner?.display_name}
                          </span>
                          {!isOwned ? (
                            <span className="access-pill">
                              <Users size={9} />
                              {access === "editor" ? "Editor" : "Viewer"}
                            </span>
                          ) : hasShares ? (
                            <span className="access-pill">
                              <Users size={9} />
                              Shared
                            </span>
                          ) : null}
                          <span>
                            {formatDistanceToNow(new Date(doc.updated_at), {
                              addSuffix: true,
                            }).replace("about ", "")}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            <footer className="page-footer">
              <span>
                {current.length
                  ? `Showing ${current.length} documents`
                  : "Your workspace, your pace."}
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck size={12} />
                All changes have a home
              </span>
            </footer>
          </section>
        </main>
      </div>
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="bg-card max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Bring your words along</DialogTitle>
            <DialogDescription className="text-xs pt-2">
              Import a text or Markdown file. Up to 2 MB.
            </DialogDescription>
          </DialogHeader>
          <div
            className="border border-dashed rounded-md p-9 text-center bg-background"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (file && !busy) void importFile(file);
            }}
          >
            <Upload size={28} className="mx-auto text-primary mb-4" />
            <p className="text-xs text-muted-foreground mb-4">Drop your .txt or .md file here</p>
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Upload />}
              {busy ? "Importing…" : "Choose file"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void importFile(file);
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!deleteId}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
      >
        <DialogContent className="bg-card max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Delete this document?</DialogTitle>
            <DialogDescription className="pt-2 text-xs">
              “{docs.find((d) => d.id === deleteId)?.title}” will be permanently deleted, including
              access for everyone it was shared with.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 mt-3">
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => {
                void doDelete();
              }}
            >
              <Trash2 />
              Delete document
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!renameId}
        onOpenChange={(open) => {
          if (!open) setRenameId(null);
        }}
      >
        <DialogContent className="bg-card max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Rename document</DialogTitle>
            <DialogDescription className="text-xs">Give this document a name.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void rename();
            }}
          >
            <input
              autoFocus
              aria-label="Document name"
              maxLength={200}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="border rounded-md bg-background w-full p-3 text-sm outline-none focus:ring-1 focus:ring-primary"
            />
            <div className="flex justify-end gap-2 mt-4">
              <Button type="button" variant="outline" onClick={() => setRenameId(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy || !title.trim()}>
                Save name
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {shareId && (
        <ShareDialog
          id={shareId}
          open
          onOpenChange={(open) => {
            if (!open) setShareId(null);
          }}
        />
      )}
      {exportId && <PdfExportDialog id={exportId} onClose={() => setExportId(null)} />}
    </div>
  );
}
