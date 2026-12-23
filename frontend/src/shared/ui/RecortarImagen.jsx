import { useEffect, useRef, useState } from "react";
import { Check, Move, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { Boton } from "./Boton.jsx";
import { Modal } from "./Modal.jsx";

const LADO_SALIDA = 600; // px de la imagen final (cuadrada)
const ZOOM_MAX = 4;

/**
 * Elige qué parte de la imagen se muestra: arrastrar para mover, rueda / pellizco / barra para acercar.
 * Todas las medidas están en "unidades de visor" (1 = lado del recuadro), así funciona en cualquier tamaño.
 * fuente: File o URL. onListo(dataUrl JPEG cuadrado).
 */
export function RecortarImagen({ fuente, redonda = false, onListo, onCancelar }) {
  const [img, setImg] = useState(null);
  const [error, setError] = useState("");
  const [vista, setVista] = useState({ zoom: 1, x: 0, y: 0 });
  const visor = useRef(null);
  const punteros = useRef(new Map());

  useEffect(() => {
    const url = fuente instanceof Blob ? URL.createObjectURL(fuente) : fuente;
    const imagen = new Image();
    imagen.crossOrigin = "anonymous"; // las imágenes guardadas se pueden volver a recortar
    imagen.onload = () => setImg(imagen);
    imagen.onerror = () => setError("No se pudo abrir la imagen. Vuelve a subirla.");
    imagen.src = url;
    return () => { if (fuente instanceof Blob) URL.revokeObjectURL(url); };
  }, [fuente]);

  // Tamaño de la imagen con zoom 1: cubre el recuadro (el lado corto mide 1)
  const corto = img ? Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const base = img ? { w: img.naturalWidth / corto, h: img.naturalHeight / corto } : { w: 1, h: 1 };
  const zoomMin = img ? 1 / Math.max(base.w, base.h) : 1; // con el mínimo se ve la imagen entera

  const ajustar = ({ zoom, x, y }) => {
    const z = Math.min(ZOOM_MAX, Math.max(zoomMin, zoom));
    const lx = Math.abs(base.w * z - 1) / 2, ly = Math.abs(base.h * z - 1) / 2;
    return { zoom: z, x: Math.min(lx, Math.max(-lx, x)), y: Math.min(ly, Math.max(-ly, y)) };
  };
  const mover = (cambio) => setVista((v) => ajustar({ ...v, ...cambio(v) }));

  const w = base.w * vista.zoom, h = base.h * vista.zoom;
  const izquierda = 0.5 + vista.x - w / 2, arriba = 0.5 + vista.y - h / 2;

  function alPresionar(e) {
    visor.current.setPointerCapture(e.pointerId);
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function alMover(e) {
    const previo = punteros.current.get(e.pointerId);
    if (!previo) return;
    const lado = visor.current.clientWidth;
    const otros = [...punteros.current.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    if (otros.length === 1) {
      // Pellizco: el zoom cambia según la distancia entre los dos dedos
      const o = otros[0];
      const antes = Math.hypot(previo.x - o.x, previo.y - o.y), ahora = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (antes > 0) mover((v) => ({ zoom: v.zoom * (ahora / antes) }));
    } else {
      mover((v) => ({ x: v.x + (e.clientX - previo.x) / lado, y: v.y + (e.clientY - previo.y) / lado }));
    }
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  const alSoltar = (e) => punteros.current.delete(e.pointerId);

  // La rueda del mouse acerca/aleja sin desplazar la página
  useEffect(() => {
    const el = visor.current;
    if (!el) return;
    const rueda = (e) => { e.preventDefault(); mover((v) => ({ zoom: v.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) })); };
    el.addEventListener("wheel", rueda, { passive: false });
    return () => el.removeEventListener("wheel", rueda);
  });

  function aplicar() {
    const lienzo = Object.assign(document.createElement("canvas"), { width: LADO_SALIDA, height: LADO_SALIDA });
    const ctx = lienzo.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, LADO_SALIDA, LADO_SALIDA);
    ctx.drawImage(img, izquierda * LADO_SALIDA, arriba * LADO_SALIDA, w * LADO_SALIDA, h * LADO_SALIDA);
    try {
      onListo(lienzo.toDataURL("image/jpeg", 0.88));
    } catch {
      setError("Esta imagen no se puede ajustar. Vuelve a subirla.");
    }
  }

  const porcentaje = (n) => `${n * 100}%`;
  return (
    <Modal abierto titulo="Ajustar imagen" onCerrar={onCancelar} ancho={460}
      pie={<>
        <Boton variante="secundario" onClick={onCancelar}>Cancelar</Boton>
        <Boton icono={Check} onClick={aplicar} disabled={!img}>Aplicar</Boton>
      </>}>
      <div className="recorte">
        <div ref={visor} className={`recorte__visor ${redonda ? "recorte__visor--redondo" : ""}`}
          onPointerDown={alPresionar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar}>
          {img && (
            <img src={img.src} alt="" draggable="false"
              style={{ left: porcentaje(izquierda), top: porcentaje(arriba), width: porcentaje(w), height: porcentaje(h) }} />
          )}
          <span className="recorte__mascara" aria-hidden="true" />
        </div>
        {error ? <p className="alerta alerta--error">{error}</p> : (
          <p className="recorte__ayuda"><Move size={15} aria-hidden="true" /> Arrastra para elegir qué parte se ve.</p>
        )}
        <div className="recorte__zoom">
          <button type="button" className="recorte__icono" onClick={() => mover((v) => ({ zoom: v.zoom / 1.2 }))} aria-label="Alejar"><ZoomOut size={18} /></button>
          <input type="range" min={zoomMin} max={ZOOM_MAX} step="0.01" value={vista.zoom} aria-label="Zoom"
            onChange={(e) => mover(() => ({ zoom: Number(e.target.value) }))} />
          <button type="button" className="recorte__icono" onClick={() => mover((v) => ({ zoom: v.zoom * 1.2 }))} aria-label="Acercar"><ZoomIn size={18} /></button>
          <button type="button" className="recorte__icono" onClick={() => setVista({ zoom: 1, x: 0, y: 0 })} title="Centrar" aria-label="Centrar"><RotateCcw size={17} /></button>
        </div>
      </div>
    </Modal>
  );
}
