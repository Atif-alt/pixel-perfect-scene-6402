import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { JSONContent } from "@tiptap/core";
import { Download, Loader2, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { getDocument } from "./documents.functions";
import { useDemoAuth } from "./demo-auth";
import { generatePdf, deliverPdf, pdfFilename } from "./pdf-export";

export function PdfExportDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const get = useServerFn(getDocument);
  const { user } = useDemoAuth();
  const [ready, setReady] = useState<{ blob: Blob; filename: string } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setReady(null);
    setError("");
    void get({ data: { id } })
      .then(async (result) => {
        const blob = await generatePdf(
          result.document.title,
          result.document.content as JSONContent,
        );
        if (active) setReady({ blob, filename: pdfFilename(result.document.title) });
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Could not prepare your PDF.");
      });
    return () => {
      active = false;
    };
  }, [id, user?.id, get, attempt]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="bg-card max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Export as PDF</DialogTitle>
          <DialogDescription className="text-xs pt-2">
            The latest saved version, ready to take with you.
          </DialogDescription>
        </DialogHeader>
        <div className="py-5 text-center">
          {error ? (
            <>
              <p role="alert" className="text-sm text-destructive mb-4">
                {error}
              </p>
              <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Button>
            </>
          ) : ready ? (
            <>
              <FileText className="mx-auto text-primary mb-3" size={30} />
              <p className="text-sm break-words mb-5">{ready.filename}</p>
              <Button
                onClick={() => {
                  void deliverPdf(ready.blob, ready.filename).catch(() =>
                    toast.error("Could not download the PDF."),
                  );
                }}
              >
                <Download />
                Download PDF
              </Button>
            </>
          ) : (
            <>
              <Loader2 className="mx-auto animate-spin text-primary mb-3" />
              <p role="status" className="text-xs text-muted-foreground">
                Preparing your PDF…
              </p>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
