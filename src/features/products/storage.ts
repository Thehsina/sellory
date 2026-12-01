import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export const SELLORY_ASSETS_BUCKET = "sellory-assets";
const PUBLIC_OBJECT_PREFIX = `/storage/v1/object/public/${SELLORY_ASSETS_BUCKET}/`;

const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

/**
 * Extracts and validates the Storage object path from a public URL.
 * Guarantees the path strictly belongs to `{businessId}/products/`.
 */
export function extractProductStoragePath(
  imageUrl: string | null | undefined,
  businessId: string
): string | null {
  if (!imageUrl) {
    return null;
  }

  try {
    const { url } = getSupabasePublicEnv();
    const expectedOrigin = new URL(url).origin;
    const parsed = new URL(imageUrl);

    if (parsed.origin !== expectedOrigin) {
      return null;
    }

    if (!parsed.pathname.startsWith(PUBLIC_OBJECT_PREFIX)) {
      return null;
    }

    const objectPath = decodeURIComponent(
      parsed.pathname.slice(PUBLIC_OBJECT_PREFIX.length)
    );

    if (!objectPath.startsWith(`${businessId}/products/`)) {
      return null;
    }

    return objectPath;
  } catch {
    return null;
  }
}

export async function uploadProductImage(
  supabase: SupabaseClient<Database>,
  businessId: string,
  file: File
): Promise<{ path: string; publicUrl: string }> {
  const ext = MIME_EXTENSIONS[file.type] ?? "bin";
  const path = `${businessId}/products/${crypto.randomUUID()}.${ext}`;
  const buffer = await file.arrayBuffer();

  const { error } = await supabase.storage
    .from(SELLORY_ASSETS_BUCKET)
    .upload(path, buffer, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(SELLORY_ASSETS_BUCKET).getPublicUrl(path);

  return { path, publicUrl };
}

export async function removeProductImageByPath(
  supabase: SupabaseClient<Database>,
  path: string
): Promise<boolean> {
  const { error } = await supabase.storage
    .from(SELLORY_ASSETS_BUCKET)
    .remove([path]);

  if (error) {
    console.error("[storage] Failed to remove product image:", {
      path,
      message: error.message,
    });
    return false;
  }

  return true;
}

export async function removeProductImageByUrl(
  supabase: SupabaseClient<Database>,
  businessId: string,
  imageUrl: string | null | undefined
): Promise<boolean> {
  const path = extractProductStoragePath(imageUrl, businessId);
  if (!path) {
    return true;
  }
  return removeProductImageByPath(supabase, path);
}
