import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, ChevronDown, Check, Users, Link2, X, Loader2, LogOut, Mail } from "lucide-react";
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { DEMO_USERS, useDemoAuth } from "./demo-auth";
import { getDocument, shareDocument, removeShare } from "./documents.functions";
import { AccountForm } from "./account-form";

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <FileText size={21} strokeWidth={1.8} />
      </span>
      <span>
        DocSpace<span className="text-primary">.</span>
      </span>
    </div>
  );
}
export function Avatar({ name = "Atif" }: { name?: string }) {
  return (
    <span className={`avatar ${name.toLowerCase()}`}>
      {name.slice(0, 1).toUpperCase()}
      {name === "Atif" ? "U" : ""}
    </span>
  );
}
export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { user, switchUser, loading, signOut } = useDemoAuth();
  const [accountOpen, setAccountOpen] = useState(false);
  const isDemo = user?.email?.endsWith("@docspace.demo");
  const name = String(user?.user_metadata["display_name"] ?? user?.email ?? "Account");
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className={compact ? "gap-2" : "profile-button"}
            aria-label="Account menu"
          >
            <Avatar name={name} />
            {!compact && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold truncate" title={name}>
                    {name === "Atif" ? "Atif Uddin" : name}
                  </span>
                  <span className="block text-[10px] text-muted-foreground mt-1">
                    Personal workspace
                  </span>
                </span>
                <ChevronDown size={14} />
              </>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="text-xs truncate" title={user?.email}>
            {user?.email}
          </DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => setAccountOpen(true)}>
            <Mail />
            Sign in with another email
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              void signOut().catch((e) => toast.error(String(e)));
            }}
          >
            <LogOut />
            Sign out
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs">Switch demo account</DropdownMenuLabel>
          <p className="px-2 py-2 text-[10px] text-muted-foreground leading-relaxed">
            Public demo accounts. Not production authentication. Don’t store sensitive information.
          </p>
          <DropdownMenuSeparator />
          {DEMO_USERS.map((n) => (
            <DropdownMenuItem
              key={n}
              disabled={loading}
              onSelect={() => {
                void switchUser(n).catch((e) => toast.error(String(e)));
              }}
            >
              <Avatar name={n} />
              <div className="flex-1 text-xs">
                {n}
                <span className="block text-[10px] text-muted-foreground">
                  {n.toLowerCase()}@docspace.demo
                </span>
              </div>
              {isDemo && name === n && <Check className="text-primary" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={accountOpen} onOpenChange={setAccountOpen}>
        <DialogContent className="bg-card max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="sr-only">Sign in or create account</DialogTitle>
            <DialogDescription className="sr-only">
              Use your personal email address to access DocSpace.
            </DialogDescription>
          </DialogHeader>
          <AccountForm onSuccess={() => setAccountOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
export function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="empty-state">
      <FileText size={30} />
      <h3>Something needs another try</h3>
      <p>{message}</p>
      <Button variant="outline" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
export function ShareDialog({
  id,
  open,
  onOpenChange,
}: {
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useDemoAuth();
  const queryClient = useQueryClient();
  const get = useServerFn(getDocument);
  const share = useServerFn(shareDocument);
  const remove = useServerFn(removeShare);
  const query = useQuery({
    queryKey: ["document-sharing", id, user?.id],
    queryFn: () => get({ data: { id } }),
    enabled: open && !!user,
  });
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<"viewer" | "editor">("viewer");
  const [busy, setBusy] = useState(false);
  const owner = query.data?.document.owner_id === user?.id;
  const ownerProfile = query.data?.profiles.find((p) => p.id === query.data?.document.owner_id);
  async function grant(targetEmail: string, access: "viewer" | "editor") {
    setBusy(true);
    try {
      await share({ data: { id, email: targetEmail, permission: access } });
      setEmail("");
      toast.success("Document access updated");
      await query.refetch();
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update access");
    } finally {
      setBusy(false);
    }
  }
  async function revoke(shareId: string) {
    setBusy(true);
    try {
      await remove({ data: { id: shareId } });
      toast.success("Access removed");
      await query.refetch();
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not remove access");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[460px] bg-card">
        <DialogHeader>
          <DialogTitle className="text-lg">Share document</DialogTitle>
          <DialogDescription className="text-xs pt-2">
            {query.data?.document.title ?? "Manage access to this document"}
          </DialogDescription>
        </DialogHeader>
        {query.isPending ? (
          <div className="py-8 text-center">
            <Loader2 className="animate-spin mx-auto text-primary" />
          </div>
        ) : query.isError ? (
          <ErrorState
            message={query.error.message}
            retry={() => {
              void query.refetch();
            }}
          />
        ) : (
          <>
            {owner && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void grant(email, permission);
                }}
                className="flex flex-wrap gap-2 mt-1"
              >
                <input
                  className="flex-1 min-w-0 rounded-md border bg-background px-3 h-10 text-xs outline-none focus:ring-1 focus:ring-primary"
                  aria-label="Email to share with"
                  placeholder="Add a person by email"
                  type="email"
                  value={email}
                  required
                  onChange={(e) => setEmail(e.target.value)}
                />
                <select
                  aria-label="Access permission"
                  className="rounded-md border bg-background px-2 text-xs"
                  value={permission}
                  onChange={(e) => setPermission(e.target.value === "editor" ? "editor" : "viewer")}
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </select>
                <Button className="h-10 text-xs" disabled={busy} type="submit">
                  {busy ? <Loader2 className="animate-spin" /> : "Share"}
                </Button>
              </form>
            )}
            <div>
              <h3 className="text-xs font-bold mt-4 mb-1">People with access</h3>
              <div className="share-person">
                <Avatar name={ownerProfile?.display_name ?? "Owner"} />
                <div className="share-person-details">
                  <p>
                    {ownerProfile?.display_name ?? "Owner"} {owner ? "(you)" : ""}
                  </p>
                  <small>{ownerProfile?.email}</small>
                </div>
                <span className="text-xs text-muted-foreground">Owner</span>
              </div>
              {query.data?.shares.map((s) => {
                const p = query.data.profiles.find((p) => p.id === s.user_id);
                return (
                  <div className="share-person" key={s.id}>
                    <Avatar name={p?.display_name ?? "User"} />
                    <div className="share-person-details">
                      <p>{p?.display_name}</p>
                      <small>{p?.email}</small>
                    </div>
                    {owner ? (
                      <>
                        <select
                          disabled={busy}
                          aria-label={`Permission for ${p?.display_name}`}
                          value={s.permission}
                          onChange={(e) => {
                            if (p)
                              void grant(
                                p.email,
                                e.target.value === "editor" ? "editor" : "viewer",
                              );
                          }}
                        >
                          <option value="viewer">Viewer</option>
                          <option value="editor">Editor</option>
                        </select>
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={busy}
                          aria-label={`Remove ${p?.display_name}`}
                          onClick={() => {
                            void revoke(s.id);
                          }}
                        >
                          <X />
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground capitalize">
                        {s.permission}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="border-t pt-4">
              <div className="flex gap-3 items-start">
                <Users size={18} className="text-muted-foreground mt-1" />
                <div>
                  <p className="text-xs font-semibold">Restricted access</p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Only people with access can open this document.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="mt-5 text-xs"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(`${window.location.origin}/document/${id}`)
                    .then(() => toast.success("Document link copied"))
                    .catch(() => toast.error("Could not copy the link"));
                }}
              >
                <Link2 />
                Copy link
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
