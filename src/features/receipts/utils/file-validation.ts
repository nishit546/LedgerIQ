import {
  UPLOAD_CONFIG,
  type AllowedReceiptMimeType,
} from "../../../constants/upload-config";

export interface FileValidationResult {
  valid: boolean;
  detectedMime: AllowedReceiptMimeType | null;
  error: string | null;
  retryable: boolean;
}

const MIME_ALIASES: Record<string, AllowedReceiptMimeType> = {
  "image/jpeg": "image/jpeg",
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "image/png": "image/png",
  "image/webp": "image/webp",
  "application/pdf": "application/pdf",
};

export function normalizeMimeType(
  mimeType: string
): AllowedReceiptMimeType | null {
  return MIME_ALIASES[mimeType.trim().toLowerCase()] ?? null;
}

export function hasAllowedExtension(filename: string): boolean {
  const lower = filename.trim().toLowerCase();
  return UPLOAD_CONFIG.allowedExtensions.some((ext) => lower.endsWith(ext));
}

/**
 * Sanitizes a filename for safe object-storage paths without trusting
 * user-supplied path segments or special characters.
 */
export function sanitizeFilename(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? "receipt";
  const lastDot = base.lastIndexOf(".");
  const rawName = lastDot > 0 ? base.slice(0, lastDot) : base;
  const rawExt = lastDot > 0 ? base.slice(lastDot).toLowerCase() : "";

  const safeName = rawName
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  const safeExt = UPLOAD_CONFIG.allowedExtensions.includes(
    rawExt as (typeof UPLOAD_CONFIG.allowedExtensions)[number]
  )
    ? rawExt
    : "";

  return `${safeName || "receipt"}${safeExt}`;
}

/**
 * Inspects file magic bytes to verify actual file format independent of
 * browser-supplied MIME types or filename extensions.
 */
export function inspectFileSignature(
  bytes: Uint8Array
): AllowedReceiptMimeType | null {
  if (bytes.length < 4) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  // PDF: "%PDF-" within first 1024 bytes
  const headerSlice = bytes.subarray(0, Math.min(bytes.length, 1024));
  const headerText = new TextDecoder("ascii", { fatal: false }).decode(
    headerSlice
  );
  if (headerText.includes("%PDF-")) {
    return "application/pdf";
  }

  return null;
}

/**
 * Detects whether a PDF header/trailer contains an `/Encrypt` dictionary entry.
 */
export function isPdfEncrypted(bytes: Uint8Array): boolean {
  const sample = new TextDecoder("latin1", { fatal: false }).decode(
    bytes.subarray(0, Math.min(bytes.length, 65536))
  );
  return /\/Encrypt\b/.test(sample);
}

/**
 * Validates file size, extension, declared MIME type, and actual magic-byte signature.
 */
export function validateReceiptFileBytes(params: {
  bytes: Uint8Array;
  fileSize: number;
  mimeType: string;
  filename: string;
}): FileValidationResult {
  const { bytes, fileSize, mimeType, filename } = params;

  if (fileSize <= 0 || bytes.length === 0) {
    return {
      valid: false,
      detectedMime: null,
      error: "File is empty and cannot be uploaded.",
      retryable: false,
    };
  }

  if (fileSize > UPLOAD_CONFIG.maxFileSizeBytes) {
    return {
      valid: false,
      detectedMime: null,
      error: "File exceeds the 10 MB maximum size limit.",
      retryable: false,
    };
  }

  if (!hasAllowedExtension(filename)) {
    return {
      valid: false,
      detectedMime: null,
      error: "Unsupported file extension. Allowed: JPG, PNG, WebP, or PDF.",
      retryable: false,
    };
  }

  const declared = normalizeMimeType(mimeType);
  if (!declared) {
    return {
      valid: false,
      detectedMime: null,
      error: "Unsupported file type. Allowed: JPEG, PNG, WebP, or PDF.",
      retryable: false,
    };
  }

  const detected = inspectFileSignature(bytes);
  if (!detected) {
    return {
      valid: false,
      detectedMime: null,
      error: "File signature is unrecognized or the document is corrupted.",
      retryable: false,
    };
  }

  if (detected !== declared) {
    return {
      valid: false,
      detectedMime: detected,
      error: "File contents do not match the declared document format.",
      retryable: false,
    };
  }

  if (detected === "application/pdf" && isPdfEncrypted(bytes)) {
    return {
      valid: false,
      detectedMime: detected,
      error: "Password-protected or encrypted PDFs are not supported.",
      retryable: false,
    };
  }

  return {
    valid: true,
    detectedMime: detected,
    error: null,
    retryable: false,
  };
}
