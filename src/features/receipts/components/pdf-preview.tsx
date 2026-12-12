"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";

interface PdfPreviewProps {
  signedUrl: string;
  onDownload: () => void;
}

export function PdfPreview({ signedUrl, onDownload }: PdfPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.15);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: { destroy: () => Promise<void> } | null = null;

    async function loadAndRender() {
      setLoading(true);
      setError(null);

      try {
        const pdfjs = await import("pdfjs-dist");
        if (!pdfjs.GlobalWorkerOptions.workerSrc) {
          pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
        }

        const task = pdfjs.getDocument({ url: signedUrl });
        loadingTask = task;
        const doc = await task.promise;

        if (cancelled) {
          await task.destroy();
          return;
        }

        setNumPages(doc.numPages);
        const safePage = Math.min(Math.max(1, pageNumber), doc.numPages);
        const page = await doc.getPage(safePage);

        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext("2d");
        if (!context) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
          canvas,
          canvasContext: context,
          viewport,
        }).promise;

        if (!cancelled) {
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError(
            "Unable to render PDF preview. The file may be corrupted or the signed URL expired."
          );
          setLoading(false);
        }
      }
    }

    loadAndRender();

    return () => {
      cancelled = true;
      loadingTask?.destroy().catch(() => {});
    };
  }, [signedUrl, pageNumber, scale]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={pageNumber <= 1 || loading}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-3.5" aria-hidden="true" />
          </Button>
          <span className="px-2 font-mono text-xs tabular-nums">
            Page {pageNumber} / {numPages || "—"}
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={numPages === 0 || pageNumber >= numPages || loading}
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            aria-label="Next page"
          >
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.2).toFixed(2))))}
            aria-label="Zoom out PDF"
          >
            <ZoomOut className="size-3.5" aria-hidden="true" />
          </Button>
          <span className="w-12 text-center font-mono text-xs tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setScale((s) => Math.min(2.0, Number((s + 0.2).toFixed(2))))}
            aria-label="Zoom in PDF"
          >
            <ZoomIn className="size-3.5" aria-hidden="true" />
          </Button>
          <Button type="button" variant="outline" size="xs" onClick={onDownload}>
            <Download className="size-3.5" aria-hidden="true" />
            Download
          </Button>
        </div>
      </div>

      {error ? (
        <ErrorState description={error} />
      ) : (
        <div className="relative flex max-h-[60vh] min-h-[300px] items-start justify-center overflow-auto rounded-lg border border-border bg-slate-950/5 p-4">
          {loading ? (
            <div className="flex items-center gap-2 py-12 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Rendering page {pageNumber}...
            </div>
          ) : null}
          <canvas
            ref={canvasRef}
            className={loading ? "hidden" : "max-w-full rounded shadow-xs"}
          />
        </div>
      )}
    </div>
  );
}
