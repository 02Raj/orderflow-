/** Client-side photo compression. Re-encoding also strips EXIF metadata such as GPS location. */
export const PHOTO_MAX_BYTES = 300 * 1024;
const SOURCE_MAX_BYTES = 15 * 1024 * 1024;

function encode(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function compressPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo file.");
  if (file.size > SOURCE_MAX_BYTES) throw new Error("That photo is over 15 MB. Choose a smaller one.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("That photo format isn't supported. Try a JPEG or PNG.");
  }
  try {
    for (const [side, quality] of [[800, 0.75], [800, 0.6], [640, 0.55], [480, 0.5]] as const) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#fff"; // flatten transparent PNGs for JPEG fallback
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let blob = await encode(canvas, "image/webp", quality);
      if (blob?.type !== "image/webp") blob = await encode(canvas, "image/jpeg", quality + 0.05);
      if (blob && blob.size <= PHOTO_MAX_BYTES) return blob;
    }
  } finally {
    bitmap.close();
  }
  throw new Error("Couldn't shrink that photo below 300 KB. Try another one.");
}
