// Reconocimiento facial en el navegador con face-api (@vladmandic/face-api).
// - Detección (TinyFaceDetector), 68 puntos faciales y embeddings de 128 valores.
// - Control de calidad: un solo rostro, centrado, tamaño suficiente y buena luz.
// El servidor guarda los embeddings y es quien calcula la similitud y decide el acceso.
const MODELOS = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model";

let faceapi = null;
let carga = null;

/** Descarga la librería (chunk aparte) y los modelos una sola vez. */
export function cargarModelos() {
  carga ??= (async () => {
    const mod = await import("@vladmandic/face-api");
    const api = mod.nets ? mod : mod.default;
    await Promise.all([
      api.nets.tinyFaceDetector.loadFromUri(MODELOS),
      api.nets.faceLandmark68Net.loadFromUri(MODELOS),
      api.nets.faceRecognitionNet.loadFromUri(MODELOS),
    ]);
    faceapi = api;
  })().catch(() => {
    carga = null;
    throw new Error("No se pudieron descargar los modelos faciales. Revisa tu conexión a internet.");
  });
  return carga;
}

/** Rostros con puntos faciales y embedding. */
export function detectar(video) {
  const opciones = new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 });
  return faceapi.detectAllFaces(video, opciones).withFaceLandmarks().withFaceDescriptors();
}

/** Brillo medio (0–255) de la zona del rostro. */
function brillo(video, caja) {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(video, caja.x, caja.y, caja.width, caja.height, 0, 0, 48, 48);
  const px = ctx.getImageData(0, 0, 48, 48).data;
  let suma = 0;
  for (let i = 0; i < px.length; i += 4) suma += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  return suma / (px.length / 4);
}

/** Evalúa una detección. Devuelve { ok, motivos[], puntaje 0–100 }. */
export function evaluarCalidad(detecciones, video) {
  if (!detecciones.length) return { ok: false, motivos: ["No se detectó ningún rostro"], puntaje: 0 };
  if (detecciones.length > 1) return { ok: false, motivos: [`Se detectaron ${detecciones.length} rostros; debe haber solo uno`], puntaje: 0 };
  const d = detecciones[0];
  const caja = d.detection.box;
  const W = video.videoWidth, H = video.videoHeight;
  const tamano = caja.width / W;
  const dx = Math.abs(caja.x + caja.width / 2 - W / 2) / W;
  const dy = Math.abs(caja.y + caja.height / 2 - H / 2) / H;
  const luz = brillo(video, caja);
  const motivos = [];
  if (tamano < 0.2) motivos.push("Acércate un poco más a la cámara");
  if (dx > 0.15 || dy > 0.18) motivos.push("Centra tu rostro en el óvalo");
  if (luz < 60) motivos.push("Hay poca luz: busca un lugar más iluminado");
  if (luz > 215) motivos.push("Hay demasiada luz o un reflejo fuerte");
  if (d.detection.score < 0.6) motivos.push("El rostro no se ve con claridad");
  const lim = (x) => Math.max(0, Math.min(1, x));
  const puntaje = 100 * (
    0.3 * lim(d.detection.score) +
    0.25 * lim(tamano / 0.3) +
    0.25 * lim(1 - Math.max(dx / 0.3, dy / 0.36)) +
    0.2 * lim(1 - Math.abs(luz - 135) / 135)
  );
  return { ok: !motivos.length, motivos, puntaje: Math.round(puntaje) };
}

/** Giro horizontal aproximado: desplazamiento de la nariz respecto al centro de los ojos. */
export function giro(puntos) {
  const centro = (p) => ({ x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length });
  const iz = centro(puntos.getLeftEye()), de = centro(puntos.getRightEye());
  const nariz = puntos.getNose()[3];
  return (nariz.x - (iz.x + de.x) / 2) / Math.hypot(de.x - iz.x, de.y - iz.y);
}

export const vector = (descriptor) => Array.from(descriptor, (v) => +v.toFixed(6));

/** Foto JPEG del fotograma actual (para la foto de registro). */
export function fotoDesdeVideo(video, lado = 480) {
  const escala = Math.min(1, lado / Math.max(video.videoWidth, video.videoHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(video.videoWidth * escala);
  c.height = Math.round(video.videoHeight * escala);
  c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

/** Dibuja el «escaneo»: esquinas alrededor del rostro y malla de puntos faciales. */
export function dibujarEscaneo(lienzo, video, det, color = "#7C9CFF") {
  const W = video.videoWidth, H = video.videoHeight;
  if (!W || !lienzo) return;
  if (lienzo.width !== W) { lienzo.width = W; lienzo.height = H; }
  const ctx = lienzo.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  if (!det) return;
  const { x, y, width: w, height: h } = det.detection.box;
  const l = Math.min(w, h) * 0.22;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = Math.max(3, W / 200);
  ctx.beginPath();
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    ctx.moveTo(cx, cy + dy * l); ctx.lineTo(cx, cy); ctx.lineTo(cx + dx * l, cy);
  }
  ctx.stroke();
  const pts = det.landmarks;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = Math.max(1.2, W / 480);
  const trazo = (p, cerrar) => {
    ctx.beginPath();
    p.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    if (cerrar) ctx.closePath();
    ctx.stroke();
  };
  trazo(pts.getJawOutline());
  trazo(pts.getLeftEyeBrow()); trazo(pts.getRightEyeBrow());
  trazo(pts.getNose());
  trazo(pts.getLeftEye(), true); trazo(pts.getRightEye(), true);
  trazo(pts.getMouth(), true);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#FFFFFF";
  const r = Math.max(1.6, W / 320);
  for (const q of pts.positions) { ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill(); }
}

export const limpiarEscaneo = (lienzo) => lienzo?.getContext("2d").clearRect(0, 0, lienzo.width, lienzo.height);

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Captura varios fotogramas válidos. Devuelve { vectores, calidad media, motivo principal }. */
export async function capturarFotogramas(video, { cantidad = 5, limiteMs = 15000, alFotograma } = {}) {
  const fin = performance.now() + limiteMs;
  const vectores = [], puntajes = [], motivos = {};
  while (vectores.length < cantidad && performance.now() < fin) {
    const dets = await detectar(video);
    const q = evaluarCalidad(dets, video);
    alFotograma?.(dets.length === 1 ? dets[0] : null, q, vectores.length + (q.ok ? 1 : 0));
    if (q.ok) {
      vectores.push(vector(dets[0].descriptor));
      puntajes.push(q.puntaje);
    } else {
      q.motivos.forEach((m) => (motivos[m] = (motivos[m] || 0) + 1));
    }
    await espera(120);
  }
  const calidad = puntajes.length ? puntajes.reduce((a, b) => a + b, 0) / puntajes.length : 0;
  const motivo = Object.entries(motivos).sort((a, b) => b[1] - a[1])[0]?.[0];
  return { vectores, calidad: Math.round(calidad), motivo };
}
