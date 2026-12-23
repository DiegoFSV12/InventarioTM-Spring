import { useRef, useState } from "react";
import { Crop, Expand } from "lucide-react";
import { comprimirImagen } from "../utils/imagen.js";
import { Modal } from "./Modal.jsx";
import { RecortarImagen } from "./RecortarImagen.jsx";

/**
 * Selector de imagen con vista previa. valor: URL actual o data URL nuevo; null = sin imagen.
 * - Clic en la vista previa: muestra la imagen completa en una ventana.
 * - recortar: al elegir una imagen se abre el ajuste para decidir qué parte se ve (cuadrada o en círculo).
 */
export function CampoImagen({ etiqueta = "Imagen", valor, onCambio, redonda = false, recortar = false }) {
  const input = useRef(null);
  const [error, setError] = useState("");
  const [fuenteRecorte, setFuenteRecorte] = useState(null);
  const [viendo, setViendo] = useState(false);

  async function elegir(e) {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    setError("");
    if (!archivo.type.startsWith("image/")) return setError("El archivo debe ser una imagen.");
    if (recortar) return setFuenteRecorte(archivo);
    try {
      onCambio(await comprimirImagen(archivo));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="campo">
        <label>{etiqueta}</label>
        <div className="campo-imagen">
          {valor ? (
            <button type="button" className={`campo-imagen__vista campo-imagen__vista--boton ${redonda ? "redonda" : ""}`} onClick={() => setViendo(true)} title="Ver imagen">
              <img src={valor} alt="" />
              <span className="campo-imagen__ver" aria-hidden="true"><Expand size={18} /></span>
            </button>
          ) : (
            <div className={`campo-imagen__vista ${redonda ? "redonda" : ""}`}><span className="texto-2">Sin imagen</span></div>
          )}
          <div className="pila pila--chica">
            <button type="button" className="boton boton--secundario boton--chico" onClick={() => input.current.click()}>
              {valor ? "Cambiar" : "Subir imagen"}
            </button>
            {valor && recortar && (
              <button type="button" className="enlace enlace--icono" onClick={() => setFuenteRecorte(valor)}><Crop size={15} aria-hidden="true" /> Ajustar</button>
            )}
            {valor && <button type="button" className="enlace" onClick={() => onCambio(null)}>Quitar</button>}
          </div>
          <input ref={input} type="file" accept="image/*" hidden onChange={elegir} />
        </div>
        {error && <small className="campo__error">{error}</small>}
      </div>

      {fuenteRecorte && (
        <RecortarImagen fuente={fuenteRecorte} redonda={redonda} onCancelar={() => setFuenteRecorte(null)}
          onListo={(dataUrl) => { setFuenteRecorte(null); onCambio(dataUrl); }} />
      )}
      <Modal abierto={viendo} titulo={etiqueta} onCerrar={() => setViendo(false)} ancho={620}>
        <img className="visor-imagen" src={valor ?? undefined} alt={etiqueta} />
      </Modal>
    </>
  );
}
