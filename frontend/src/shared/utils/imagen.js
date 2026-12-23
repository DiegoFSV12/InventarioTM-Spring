/** Reduce una imagen elegida por el usuario a JPEG (máx. `lado` px) y devuelve un data URL. */
export async function comprimirImagen(archivo, lado = 1000, calidad = 0.85) {
  if (!archivo.type.startsWith("image/")) throw new Error("El archivo debe ser una imagen.");
  const bitmap = await createImageBitmap(archivo);
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", calidad);
}
