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

  const count = receiptIds.length;

  async function handleConfirmDelete() {
    if (count === 0 || deleting) return;
    setDeleting(true);

    try {
      if (count === 1) {
        const res = await fetch(`/api/receipts/${receiptIds[0]}`, {
          method: "DELETE",
        });
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          toast.error(json.error ?? "Unable to delete receipt.");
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
        const json = (await res.json()) as {
          deletedCount?: number;
          blocked?: Array<{ id: string; reason: string }>;
          error?: string;
        };
        if (!res.ok) {
          toast.error(json.error ?? "Unable to delete selected receipts.");
          setDeleting(false);
          return;
        }
        if (json.deletedCount && json.deletedCount > 0) {
          toast.success(`${json.deletedCount} receipt(s) deleted.`);
        }
        if (json.blocked && json.blocked.length > 0) {
          toast.warning(
            `${json.blocked.length} receipt(s) could not be deleted due to verified expense or report dependencies.`
          );
        }
      }

      setDeleting(false);
      onOpenChange(false);
      onDeleted();
    } catch {
      toast.error("Network error while deleting receipts.");
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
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
