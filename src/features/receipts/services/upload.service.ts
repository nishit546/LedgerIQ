export class UploadTransportError extends Error {
  retryable: boolean;
  cancelled: boolean;

  constructor(message: string, retryable = true, cancelled = false) {
    super(message);
    this.retryable = retryable;
    this.cancelled = cancelled;
  }
}

/**
 * Uploads a File directly to a Supabase signed upload URL via XMLHttpRequest,
 * reporting genuine byte-level progress and supporting AbortSignal cancellation.
 */
export function uploadFileToSignedUrl(params: {
  signedUrl: string;
  file: File;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const { signedUrl, file, onProgress, signal } = params;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append("cacheControl", "3600");
    formData.append("", file);

    const onAbort = () => {
      xhr.abort();
    };

    if (signal) {
      if (signal.aborted) {
        reject(new UploadTransportError("Upload cancelled.", false, true));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    });

    xhr.addEventListener("load", () => {
      signal?.removeEventListener("abort", onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else if (xhr.status === 401 || xhr.status === 403) {
        reject(
          new UploadTransportError(
            "Your upload authorization expired. Please try again.",
            false
          )
        );
      } else {
        reject(
          new UploadTransportError(
            `Storage upload failed (HTTP ${xhr.status}).`,
            xhr.status >= 500
          )
        );
      }
    });

    xhr.addEventListener("error", () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new UploadTransportError(
          "Network error interrupted the upload. Check your connection and retry.",
          true
        )
      );
    });

    xhr.addEventListener("abort", () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new UploadTransportError("Upload cancelled.", false, true));
    });

    xhr.open("PUT", signedUrl);
    xhr.send(formData);
  });
}

/**
 * Lazily extracts page count for a PDF file in the browser without loading
 * PDF.js on initial page load. Returns null if extraction fails.
 */
export async function extractPdfPageCountClient(
  bytes: Uint8Array
): Promise<number | null> {
  try {
    const pdfjs = await import("pdfjs-dist");
    if (!pdfjs.GlobalWorkerOptions.workerSrc) {
      pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
    }
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const loadingTask = pdfjs.getDocument({ data: copy });
    const doc = await loadingTask.promise;
    const count = doc.numPages;
    await loadingTask.destroy();
    return Number.isInteger(count) && count > 0 ? count : null;
  } catch {
    return null;
  }
}
