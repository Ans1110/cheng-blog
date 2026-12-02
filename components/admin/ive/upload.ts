export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const COVER_MAX_SIZE = 5 * 1024 * 1024;

/** Checks and uploads an image to Cloudinary; returns its URL. */
export async function uploadImage(file: File): Promise<string> {
  if (!COVER_TYPES.includes(file.type)) throw new Error("Use JPEG, PNG, WebP or GIF");
  if (file.size > COVER_MAX_SIZE) throw new Error("Image must be under 5MB");
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: formData });
  const result = await res.json();
  if (!res.ok || !result.success) throw new Error(result.message || "Upload failed");
  return result.data.url;
}
