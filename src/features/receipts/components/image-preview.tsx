"use client";

import { useState } from "react";
import { Download, Maximize2, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ImagePreviewProps {
  signedUrl: string;
  filename: string;
  onDownload: () => void;
}

export function ImagePreview({
  signedUrl,
  filename,
  onDownload,
}: ImagePreviewProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out"
          >
            <ZoomOut className="size-3.5" aria-hidden="true" />
          </Button>
          <span className="w-12 text-center font-mono text-xs tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in"
          >
            <ZoomIn className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => {
              setZoom(1);
              setRotation(0);
            }}
            aria-label="Fit to view"
          >
            <Maximize2 className="size-3.5" aria-hidden="true" />
            Fit
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            aria-label="Rotate image 90 degrees"
          >
            <RotateCw className="size-3.5" aria-hidden="true" />
            Rotate
          </Button>
        </div>

        <Button type="button" variant="outline" size="xs" onClick={onDownload}>
          <Download className="size-3.5" aria-hidden="true" />
          Download
        </Button>
      </div>

      <div className="flex max-h-[60vh] min-h-[300px] items-center justify-center overflow-auto rounded-lg border border-border bg-slate-950/5 p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={signedUrl}
          alt={filename}
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
            transformOrigin: "center center",
          }}
          className="max-h-[54vh] max-w-full rounded object-contain transition-transform duration-150"
        />
      </div>
    </div>
  );
}
