import { useEffect, useRef, useState } from "react";
import { Boton } from "../../shared/ui/Boton.jsx";
import { CamaraFacial } from "./CamaraFacial.jsx";
import { useCamara } from "./useCamara.js";
import * as rostro from "./rostro.js";

/**
 * Captura varios fotogramas y los entrega a onCaptura({ fotogramas, calidad, tiempoMs }).
 * La decisión (similitud vs umbral) la toma el servidor.
 */
export function VerificacionFacial({ fotogramas = 5, onCaptura, textoBoton = "Verificar rostro", deshabilitado = false }) {
  const { videoRef, activa, iniciar, detener } = useCamara();
  const lienzoRef = useRef(null);
  const [estado, setEstado] = useState({ texto: "", tipo: "" });
  const [progreso, setProgreso] = useState(0);
  const [ocupado, setOcupado] = useState(false);

  async function activar() {
    setOcupado(true);
    try {
      setEstado({ texto: "Cargando modelos faciales…", tipo: "" });
      await rostro.cargarModelos();
      await iniciar();
      setEstado({ texto: "Centra tu rostro en el óvalo y pulsa «" + textoBoton + "».", tipo: "" });
    } catch (e) {
      setEstado({ texto: e.message, tipo: "error" });
    } finally {
      setOcupado(false);
    }
  }

  useEffect(() => { activar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function verificar() {
    setOcupado(true);
    setProgreso(0);
    setEstado({ texto: "Escaneando… mantén tu rostro quieto.", tipo: "" });
    const inicio = performance.now();
    try {
      const r = await rostro.capturarFotogramas(videoRef.current, {
        cantidad: fotogramas,
        alFotograma: (det, q, n) => {
          rostro.dibujarEscaneo(lienzoRef.current, videoRef.current, det, q.ok ? "#7C9CFF" : "#F26D6D");
          setProgreso(n);
        },
      });
      rostro.limpiarEscaneo(lienzoRef.current);
      if (r.vectores.length < fotogramas) {
        return setEstado({ texto: `No se logró una captura clara: ${r.motivo ?? "inténtalo de nuevo"}.`, tipo: "error" });
      }
      setEstado({ texto: "Comparando con tu rostro registrado…", tipo: "" });
      await onCaptura({ fotogramas: r.vectores, calidad: r.calidad, tiempoMs: Math.round(performance.now() - inicio) });
      setEstado({ texto: "", tipo: "" });
    } catch (e) {
      setEstado({ texto: e.message, tipo: "error" });
    } finally {
      setOcupado(false);
    }
  }

  useEffect(() => () => detener(), [detener]);

  return (
    <div className="registro-facial">
      <CamaraFacial videoRef={videoRef} lienzoRef={lienzoRef} activa={activa}
        indicacion={ocupado && progreso ? `Fotogramas ${progreso} de ${fotogramas}` : "Mira a la cámara"} />
      {estado.texto && <p className={`estado-foto ${estado.tipo}`} aria-live="polite">{estado.texto}</p>}
      <div className="fila">
        {!activa && <Boton variante="secundario" onClick={activar} disabled={ocupado}>Activar cámara</Boton>}
        <Boton onClick={verificar} disabled={!activa || ocupado || deshabilitado} cargando={ocupado && activa}>{textoBoton}</Boton>
      </div>
    </div>
  );
}
