import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const IMAGE_BUCKET = "listing-images";
export const MAX_PHOTOS = 4;

/** Downscale to max 1280px JPEG so uploads stay small on campus Wi‑Fi. */
export async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Could not read this image. Please try a JPG or PNG photo.");
  }
  try {
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare image for upload");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.82));
    if (!blob) throw new Error("Could not encode image as JPEG");
    return blob;
  } finally {
    bitmap.close();
  }
}

export async function uploadListingPhoto(uid: string, file: File): Promise<string> {
  const blob = await compressImage(file);
  if (blob.size > 5 * 1024 * 1024) throw new Error("Photo is larger than 5 MB");
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export async function removeListingPhotos(paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove(paths);
  if (error) throw new Error(error.message);
}

/** Photos live in a private bucket; sign them in one batch for display. */
export function useSignedImages(paths: (string | undefined | null)[]) {
  const unique = Array.from(new Set(paths.filter((p): p is string => !!p))).sort();
  const q = useQuery({
    queryKey: ["signed-images", unique],
    enabled: unique.length > 0,
    staleTime: 45 * 60_000,
    refetchInterval: 45 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(IMAGE_BUCKET)
        .createSignedUrls(unique, 3600);
      if (error) throw new Error(error.message);
      const map: Record<string, string> = {};
      for (const d of data ?? []) {
        if (d.error) console.warn("Failed to sign image:", d.path, d.error);
        if (d.path && d.signedUrl) map[d.path] = d.signedUrl;
      }
      return map;
    },
  });
  return q.data ?? {};
}
