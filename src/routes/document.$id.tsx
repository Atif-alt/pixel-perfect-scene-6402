import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEditor, EditorContent, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import {
  ArrowLeft,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  ListOrdered,
  Undo2,
  Redo2,
  Share2,
  Download,
  Check,
  Loader2,
  LockKeyhole,
  Save,
  FileText,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ShareDialog, UserMenu, ErrorState, Avatar } from "@/features/documents/workspace-ui";
import { useDemoAuth } from "@/features/documents/demo-auth";
import { getDocument, updateDocument } from "@/features/documents/documents.functions";
import type { Json } from "@/integrations/supabase/types";
import { PdfExportDialog } from "@/features/documents/pdf-export-dialog";
import { AccountPage } from "@/features/documents/account-form";
export const Route = createFileRoute("/document/$id")({
  head: () => ({
    meta: [
      { title: "Document editor — DocSpace" },
      {
        name: "description",
        content:
          "Write and collaborate in your DocSpace document, with rich text and reliable saving.",
      },
      { property: "og:title", content: "Document editor — DocSpace" },
      {
        property: "og:description",
        content: "Your ideas deserve a little space. Edit and share your document.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DocumentPage,
});
function DocumentPage() {
  const { id } = Route.useParams();
  const { user, loading } = useDemoAuth();
  const get = useServerFn(getDocument);
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["document", id, user?.id],
    queryFn: () => get({ data: { id } }),
    enabled: !!user && !loading,
    retry: false,
  });
  if (!loading && !user) return <AccountPage />;
  if (loading || query.isPending)
    return (
      <div className="loading-state min-h-screen">
        <Loader2 className="animate-spin" />
      </div>
    );
  if (query.isError)
    return (
      <>
        <div className="editor-header">
          <Button
            variant="ghost"
            onClick={() => {
              void navigate({ to: "/" });
            }}
          >
            <ArrowLeft />
            DocSpace
          </Button>
          <UserMenu compact />
        </div>
        <ErrorState
          message={query.error.message}
          retry={() => {
            void query.refetch();
          }}
        />
      </>
    );
  return <EditorWorkspace key={`${id}-${user?.id}`} data={query.data} />;
}
type DocumentData = Awaited<ReturnType<typeof getDocument>>;
function EditorWorkspace({ data }: { data: DocumentData }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const update = useServerFn(updateDocument);
  const [title, setTitle] = useState(data.document.title);
  const [status, setStatus] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [revision, setRevision] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [, refreshToolbar] = useState(0);
  const owner = data.document.owner_id === data.userId;
  const canEdit =
    owner || data.shares.some((s) => s.user_id === data.userId && s.permission === "editor");
  const ownerProfile = data.profiles.find((p) => p.id === data.document.owner_id);
  const version = useRef(data.document.version);
  const titleRef = useRef(title);
  const editSequence = useRef(0);
  const savedSequence = useRef(0);
  const pending = useRef<Promise<boolean> | null>(null);
  const failed = useRef(false);
  const editor = useEditor({
    extensions: [
      StarterKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({ placeholder: "Let your ideas find their words…" }),
    ],
    content: data.document.content as JSONContent,
    editable: canEdit,
    immediatelyRender: false,
    onUpdate: ({ editor: e }) => {
      editSequence.current++;
      failed.current = false;
      setStatus("dirty");
      setRevision((r) => r + 1);
      setCount(e.getText().trim().split(/\s+/).filter(Boolean).length);
    },
    onSelectionUpdate: () => refreshToolbar((r) => r + 1),
    onTransaction: () => refreshToolbar((r) => r + 1),
  });
  useEffect(() => {
    if (editor) setCount(editor.getText().trim().split(/\s+/).filter(Boolean).length);
  }, [editor]);
  async function save(): Promise<boolean> {
    if (!canEdit || !editor) return true;
    if (pending.current) {
      await pending.current;
      return savedSequence.current < editSequence.current ? save() : !failed.current;
    }
    if (savedSequence.current === editSequence.current) return !failed.current;
    const sequence = editSequence.current;
    const nextTitle = titleRef.current.trim();
    if (!nextTitle) {
      setStatus("error");
      toast.error("Give your document a title before saving.");
      failed.current = true;
      return false;
    }
    setStatus("saving");
    const promise = (async () => {
      try {
        const result = await update({
          data: {
            id: data.document.id,
            title: nextTitle,
            content: editor.getJSON() as NonNullable<Json>,
            version: version.current,
          },
        });
        version.current = result.version;
        savedSequence.current = sequence;
        failed.current = false;
        setStatus(editSequence.current === sequence ? "saved" : "dirty");
        void qc.invalidateQueries({ queryKey: ["documents"] });
        return true;
      } catch (e) {
        failed.current = true;
        setStatus("error");
        toast.error(e instanceof Error ? e.message : "Could not save your changes");
        return false;
      } finally {
        pending.current = null;
      }
    })();
    pending.current = promise;
    return promise;
  }
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (!canEdit || revision === 0) return;
    const timer = setTimeout(() => {
      void saveRef.current();
    }, 1000);
    return () => clearTimeout(timer);
  }, [revision, canEdit]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (editSequence.current > savedSequence.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const keyboard = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("keydown", keyboard);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("keydown", keyboard);
    };
  }, []);
  async function back() {
    if (await save()) {
      if (savedSequence.current < editSequence.current && !(await save())) return;
      await navigate({ to: "/" });
    }
  }
  const tools = [
    {
      label: "Bold",
      Icon: Bold,
      active: editor?.isActive("bold"),
      action: () => editor?.chain().focus().toggleBold().run(),
    },
    {
      label: "Italic",
      Icon: Italic,
      active: editor?.isActive("italic"),
      action: () => editor?.chain().focus().toggleItalic().run(),
    },
    {
      label: "Underline",
      Icon: Underline,
      active: editor?.isActive("underline"),
      action: () => editor?.chain().focus().toggleUnderline().run(),
    },
  ];
  return (
    <div>
      <header className="editor-header">
        <div className="editor-identity">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Back to dashboard"
            onClick={() => {
              void back();
            }}
          >
            <ArrowLeft />
          </Button>
          <FileText className="text-primary shrink-0 hidden sm:block" size={29} strokeWidth={1.5} />
          <div className="min-w-0">
            <input
              aria-label="Document title"
              className="editor-title"
              value={title}
              readOnly={!canEdit}
              maxLength={200}
              onChange={(e) => {
                setTitle(e.target.value);
                titleRef.current = e.target.value;
                editSequence.current++;
                failed.current = false;
                setStatus("dirty");
                setRevision((r) => r + 1);
              }}
            />
            <div className="editor-subtitle">
              <span>DocSpace</span>
              <span>·</span>
              <span>
                {owner ? "Owned by you" : `Owned by ${ownerProfile?.display_name ?? "your team"}`}
              </span>
              <span
                className={`flex items-center gap-1 ${status === "saved" ? "text-success" : status === "error" ? "text-destructive" : ""}`}
                role="status"
              >
                {!canEdit ? (
                  <>
                    <LockKeyhole size={10} />
                    View only
                  </>
                ) : status === "saved" ? (
                  <>
                    <Check size={11} />
                    All changes saved
                  </>
                ) : status === "saving" ? (
                  <>
                    <Loader2 size={11} className="animate-spin" />
                    Saving…
                  </>
                ) : status === "error" ? (
                  <>
                    <AlertCircle size={11} />
                    Changes not saved
                  </>
                ) : (
                  <>Unsaved changes</>
                )}
              </span>
            </div>
          </div>
        </div>
        <div className="editor-actions">
          <Button
            variant="ghost"
            size="icon"
            title="Export as PDF"
            aria-label="Export as PDF"
            onClick={() => setExportOpen(true)}
          >
            <Download />
          </Button>
          {canEdit && (
            <Button
              variant="ghost"
              size="icon"
              title="Save document"
              aria-label="Save document"
              disabled={status === "saving"}
              onClick={() => {
                void save();
              }}
            >
              <Save />
            </Button>
          )}
          <Avatar name={ownerProfile?.display_name ?? "Atif"} />
          <Button onClick={() => setShareOpen(true)} className="text-xs">
            <Share2 />
            {owner ? "Share" : "Access"}
          </Button>
          <UserMenu compact />
        </div>
      </header>
      <div className="editor-toolbar" role="toolbar" aria-label="Document formatting">
        <Button
          variant="ghost"
          size="icon"
          title="Undo"
          aria-label="Undo"
          disabled={!canEdit || !editor?.can().undo()}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <Undo2 />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="Redo"
          aria-label="Redo"
          disabled={!canEdit || !editor?.can().redo()}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          <Redo2 />
        </Button>
        <span className="toolbar-divider" />
        <select
          aria-label="Text style"
          disabled={!canEdit}
          value={
            editor?.isActive("heading", { level: 1 })
              ? "1"
              : editor?.isActive("heading", { level: 2 })
                ? "2"
                : editor?.isActive("heading", { level: 3 })
                  ? "3"
                  : "paragraph"
          }
          onChange={(e) => {
            if (e.target.value === "paragraph") editor?.chain().focus().setParagraph().run();
            else {
              const level = e.target.value === "1" ? 1 : e.target.value === "2" ? 2 : 3;
              editor?.chain().focus().setHeading({ level }).run();
            }
          }}
        >
          <option value="paragraph">Normal text</option>
          <option value="1">Heading 1</option>
          <option value="2">Heading 2</option>
          <option value="3">Heading 3</option>
        </select>
        <span className="toolbar-divider" />
        {tools.map((t) => (
          <Button
            key={t.label}
            variant="ghost"
            size="icon"
            title={t.label}
            aria-label={t.label}
            aria-pressed={!!t.active}
            className={t.active ? "active" : ""}
            disabled={!canEdit}
            onClick={t.action}
          >
            <t.Icon />
          </Button>
        ))}
        <span className="toolbar-divider" />
        {[
          { label: "Align left", value: "left", Icon: AlignLeft },
          { label: "Align center", value: "center", Icon: AlignCenter },
          { label: "Align right", value: "right", Icon: AlignRight },
        ].map((t) => (
          <Button
            key={t.label}
            variant="ghost"
            size="icon"
            title={t.label}
            aria-label={t.label}
            className={editor?.isActive({ textAlign: t.value }) ? "active" : ""}
            disabled={!canEdit}
            onClick={() => editor?.chain().focus().setTextAlign(t.value).run()}
          >
            <t.Icon />
          </Button>
        ))}
        <span className="toolbar-divider" />
        <Button
          variant="ghost"
          size="icon"
          title="Bullet list"
          aria-label="Bullet list"
          disabled={!canEdit}
          className={editor?.isActive("bulletList") ? "active" : ""}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="Numbered list"
          aria-label="Numbered list"
          disabled={!canEdit}
          className={editor?.isActive("orderedList") ? "active" : ""}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered />
        </Button>
      </div>
      <main className="editor-canvas">
        <div className="editor-paper">
          <EditorContent editor={editor} />
        </div>
        <div className="editor-statusbar">
          <span>
            {count} {count === 1 ? "word" : "words"}
          </span>
          <span>{canEdit ? "A little space for your ideas." : "Viewer access · Read only"}</span>
        </div>
      </main>
      <ShareDialog id={data.document.id} open={shareOpen} onOpenChange={setShareOpen} />
      {exportOpen && <PdfExportDialog id={data.document.id} onClose={() => setExportOpen(false)} />}
    </div>
  );
}
