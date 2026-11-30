const ALLOWED_RASTER_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

export async function readAndCompressImage(
  file: File,
  maxDimension = 800
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (PNG, JPG, WebP, or GIF).");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });

  // Small safe raster images (< 150 KB) can be kept as-is; SVGs are rasterized to safe PNG
  if (ALLOWED_RASTER_TYPES.has(file.type) && file.size < 150 * 1024) {
    return rawDataUrl;
  }

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (!width || !height) {
        reject(new Error("Invalid image dimensions"));
        return;
      }
      if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(maxDimension / width, maxDimension / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not process image"));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputType =
        file.type === "image/png" || file.type === "image/svg+xml"
          ? "image/png"
          : "image/jpeg";
      resolve(canvas.toDataURL(outputType, 0.85));
    };
    img.onerror = () => reject(new Error("Unsupported or corrupted image file"));
    img.src = rawDataUrl;
  });
}
