import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/gif": "gif",
};

function decodeDataUrl(dataUrl: string): { bytes: Uint8Array; contentType: string } {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(dataUrl);
  if (!match) throw new Error("That receipt image could not be read");
  const contentType = match[1]!;
  if (!contentType.startsWith("image/")) throw new Error("Receipts must be image files");
  const binary = atob(match[2]!);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  if (bytes.byteLength > 10 * 1024 * 1024) throw new Error("Receipt images must be under 10MB");
  return { bytes, contentType };
}

/** Uploads a base64 receipt image into the private `receipts` bucket. RLS scopes it to trip members. */
export const uploadReceipt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { tripId: string; dataUrl: string }) => input)
  .handler(async ({ data, context }) => {
    const { bytes, contentType } = decodeDataUrl(data.dataUrl);
    const ext = EXT_BY_MIME[contentType] ?? "jpg";
    const path = `${data.tripId}/${crypto.randomUUID()}.${ext}`;

    const { error } = await context.supabase.storage
      .from("receipts")
      .upload(path, bytes, { contentType, upsert: false });
    if (error) throw new Error(error.message);
    return { path };
  });

export const createReceiptUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { path: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: signed, error } = await context.supabase.storage
      .from("receipts")
      .createSignedUrl(data.path, 60 * 60);
    if (error || !signed) throw new Error(error?.message ?? "Could not open that receipt");
    return { url: signed.signedUrl };
  });

export const deleteReceipt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { path: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.storage.from("receipts").remove([data.path]);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
