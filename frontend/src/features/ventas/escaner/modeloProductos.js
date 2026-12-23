// Reconocimiento de productos con un modelo de Teachable Machine (proyecto de imagen).
// El modelo exportado (model.json, metadata.json, weights.bin) va en public/modelos/productos/.
// Cada clase se llama como el SKU del producto; una clase "Fondo" sirve para "no hay producto".
// Se usa el TensorFlow.js que ya incluye face-api: no se descarga una segunda copia.
const RUTA = "/modelos/productos/";
const LADO = 224; // tamaño de entrada de los modelos de imagen de Teachable Machine

let carga = null;

/** Descarga el modelo y sus etiquetas una sola vez. */
export function cargarModeloProductos() {
  carga ??= (async () => {
    const respuesta = await fetch(`${RUTA}metadata.json`);
    // Si el archivo no existe, Vite y Vercel devuelven la página principal (HTML) en vez de un 404.
    if (!respuesta.ok || !respuesta.headers.get("content-type")?.includes("json")) throw new Error("SIN_MODELO");
    const { labels } = await respuesta.json();
    const mod = await import("@vladmandic/face-api");
    const { tf } = mod.tf ? mod : mod.default;
    await tf.ready();
    const modelo = await tf.loadLayersModel(`${RUTA}model.json`);
    const lienzo = document.createElement("canvas");
    lienzo.width = lienzo.height = LADO;
    return { tf, modelo, etiquetas: labels, lienzo };
  })().catch((e) => {
    carga = null;
    throw new Error(e.message === "SIN_MODELO"
      ? "Todavía no hay un modelo entrenado. Exporta el modelo de Teachable Machine y coloca sus archivos en frontend/public/modelos/productos/."
      : "No se pudo cargar el modelo de productos.");
  });
  return carga;
}

/**
 * Clasifica el fotograma actual. Hace lo mismo que Teachable Machine al entrenar:
 * recorte cuadrado al centro, 224×224 y valores entre -1 y 1. Con la cámara frontal
 * la imagen se pasa en espejo, como la ve la persona (y como la graba Teachable Machine).
 * Devuelve las clases ordenadas de mayor a menor probabilidad.
 */
export async function clasificar({ tf, modelo, etiquetas, lienzo }, video, espejo = true) {
  const lado = Math.min(video.videoWidth, video.videoHeight);
  if (!lado) return [];
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  ctx.save();
  if (espejo) {
    ctx.translate(LADO, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, (video.videoWidth - lado) / 2, (video.videoHeight - lado) / 2, lado, lado, 0, 0, LADO, LADO);
  ctx.restore();

  const salida = tf.tidy(() => {
    const imagen = tf.browser.fromPixels(lienzo).toFloat().sub(127.5).div(127.5);
    return modelo.predict(imagen.expandDims(0));
  });
  const probabilidades = await salida.data();
  salida.dispose();
  return etiquetas
    .map((clase, i) => ({ clase, probabilidad: probabilidades[i] }))
    .sort((a, b) => b.probabilidad - a.probabilidad);
}
