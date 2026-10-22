export function scanDimensions(width: number, height: number, maxSide = 2400) {
  if (!width || !height) throw new Error("The photo is empty.");
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Smaller JPEG for the saved "how it looks" photo — enough to recognise the pack, light enough to load quickly. */
export async function prepareMedicinePhoto(file: File): Promise<Blob> {
  const image = await loadImage(file);
  const canvas = document.createElement("canvas");
  try {
    const size = scanDimensions(image.w, image.h, 1200);
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The photo could not be prepared.");
    ctx.drawImage(image.src, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob || blob.size < 100) throw new Error("The photo could not be prepared.");
    return blob;
  } finally {
    image.done();
    canvas.width = canvas.height = 0;
  }
}

async function loadImage(file: File): Promise<{ src: CanvasImageSource; w: number; h: number; done: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      return { src: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close() };
    } catch { /* Safari can decode some camera formats only through an image element. */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("The photo format could not be opened."));
      image.src = url;
    });
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export async function resizeImage(file: File) {
  const image = await loadImage(file);
  const canvas = document.createElement("canvas");
  try {
    const size = scanDimensions(image.w, image.h);
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The photo could not be prepared.");
    ctx.drawImage(image.src, 0, 0, size.width, size.height);
    let preview = canvas.toDataURL("image/jpeg", 0.92);
    let base64 = preview.split(",")[1] ?? "";
    // Stay within the existing server payload limit without shrinking label text first.
    if (base64.length > 8_000_000) {
      preview = canvas.toDataURL("image/jpeg", 0.8);
      base64 = preview.split(",")[1] ?? "";
    }
    if (base64.length < 100 || base64.length > 8_000_000) throw new Error("Please crop the photo closer to the medicine labels.");
    return { base64, mediaType: "image/jpeg", preview };
  } finally {
    image.done();
    canvas.width = canvas.height = 0;
  }
}