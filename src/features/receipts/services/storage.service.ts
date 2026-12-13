import "server-only";

import { UPLOAD_CONFIG } from "@/constants/upload-config";
import type { TypedSupabaseClient } from "@/lib/supabase/types";

export function isUserOwnedStoragePath(
  storagePath: string,
  userId: string,
  receiptId?: string
): boolean {
  if (
    !storagePath ||
    storagePath.includes("..") ||
    storagePath.includes("\\") ||
    storagePath.startsWith("/")
  ) {
    return false;
  }

  const expectedPrefix = receiptId
    ? `${userId}/${receiptId}/`
    : `${userId}/`;
  return storagePath.startsWith(expectedPrefix);
}

export async function createReceiptSignedUploadUrl(
  supabase: TypedSupabaseClient,
  storagePath: string
): Promise<{ signedUrl: string; token: string; path: string }> {
  const { data, error } = await supabase.storage
    .from(UPLOAD_CONFIG.storageBucket)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    throw new Error(
      error?.message ?? "Failed to create signed upload URL"
    );
  }

  return {
    signedUrl: data.signedUrl,
    token: data.token,
    path: data.path,
  };
}

export async function downloadReceiptObjectBytes(
  supabase: TypedSupabaseClient,
  storagePath: string
): Promise<Uint8Array> {
  const { data, error } = await supabase.storage
    .from(UPLOAD_CONFIG.storageBucket)
    .download(storagePath);

  if (error || !data) {
    throw new Error("Uploaded receipt object could not be retrieved for validation.");
  }

  const buffer = await data.arrayBuffer();
  return new Uint8Array(buffer);
}

export async function createReceiptSignedPreviewUrl(
  supabase: TypedSupabaseClient,
  storagePath: string,
  downloadFilename?: string
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(UPLOAD_CONFIG.storageBucket)
    .createSignedUrl(storagePath, UPLOAD_CONFIG.signedUrlTtlSeconds, {
      download: downloadFilename ?? false,
    });

  if (error || !data?.signedUrl) {
    throw new Error("Unable to generate preview URL for this receipt.");
  }

  return data.signedUrl;
}

export async function removeReceiptStorageObjects(
  supabase: TypedSupabaseClient,
  storagePaths: string[]
): Promise<boolean> {
  if (storagePaths.length === 0) return true;

  const { data, error } = await supabase.storage
    .from(UPLOAD_CONFIG.storageBucket)
    .remove(storagePaths);

  if (error) {
    console.error("[storage] remove failed:", error.message);
    return false;
  }

  return Array.isArray(data) && data.length > 0;
}
