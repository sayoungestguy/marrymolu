/**
 * Shrink a photo in the browser before upload (max 1600px, JPEG ~0.82).
 * Falls back to the original file if the browser can't decode it (e.g. HEIC on Chrome).
 */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<{ blob: Blob; ext: string; type: string }> {
  const original = { blob: file as Blob, ext: (file.name.split(".").pop() || "jpg").toLowerCase(), type: file.type || "image/jpeg" };
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    return blob && blob.size < file.size ? { blob, ext: "jpg", type: "image/jpeg" } : original;
  } catch {
    return original;
  }
}
