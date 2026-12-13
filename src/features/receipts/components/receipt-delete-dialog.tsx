"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface ReceiptDeleteDialogProps {
  receiptIds: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}

export function ReceiptDeleteDialog({
  receiptIds,
  open,
  onOpenChange,
  onDeleted,
}: ReceiptDeleteDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const count = receiptIds.length;

  async function handleConfirmDelete() {
    if (count === 0 || deleting) return;
    setDeleting(true);
    setErrorMessage(null);

    try {
      if (count === 1) {
        const res = await fetch(`/api/receipts/${receiptIds[0]}`, {
          method: "DELETE",
        });
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          const msg = json.error ?? "Receipt deletion failed. Please try again.";
          setErrorMessage(msg);
          toast.error(msg);
          setDeleting(false);
          return;
        }
        toast.success("Receipt deleted.");
      } else {
        const res = await fetch("/api/receipts", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ receiptIds }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          deletedCount?: number;
          blocked?: Array<{ id: string; reason: string }>;
          error?: string;
        };
        if (!res.ok) {
          const msg = json.error ?? "Unable to delete selected receipts.";
          setErrorMessage(msg);
          toast.error(msg);
          setDeleting(false);
          return;
        }
        if (json.deletedCount && json.deletedCount > 0) {
          toast.success(`${json.deletedCount} receipt(s) deleted.`);
        }
        if (json.blocked && json.blocked.length > 0) {
          toast.warning(
            `${json.blocked.length} receipt(s) could not be deleted: ${json.blocked[0].reason}`
          );
        }
      }

      setDeleting(false);
      setErrorMessage(null);
      onOpenChange(false);
      onDeleted();
    } catch {
      const msg = "Network error while deleting receipts.";
      setErrorMessage(msg);
      toast.error(msg);
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (deleting) return;
        if (!nextOpen) setErrorMessage(null);
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-md" showCloseButton={!deleting}>
        <DialogHeader>
          <DialogTitle>
            Delete {count === 1 ? "receipt" : `${count} receipts`}?
          </DialogTitle>
          <DialogDescription>
            This permanently removes the selected{" "}
            {count === 1 ? "document" : "documents"} from private storage.
            Receipts linked to verified expenses or expense reports are
            protected and will not be deleted.
          </DialogDescription>
        </DialogHeader>
        {errorMessage && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {errorMessage}
          </div>
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={deleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={deleting}
          >
            {deleting ? (
              <>
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Deleting...
              </>
            ) : (
              "Delete"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
