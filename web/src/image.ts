/** Cuts a picture to a square from the middle top and scales it to 640 px, so phones load it quickly. */
export async function shrink(file: File, size = 640): Promise<Blob> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = c.height = Math.min(size, side);
  c.getContext('2d')!.drawImage(img, (img.width - side) / 2, 0, side, side, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('toBlob'))), 'image/jpeg', 0.88));
}
