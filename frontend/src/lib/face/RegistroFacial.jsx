import { useRef, useState } from "react";
import { Boton } from "../../shared/ui/Boton.jsx";
import { CamaraFacial } from "./CamaraFacial.jsx";
import { useCamara } from "./useCamara.js";
import * as rostro from "./rostro.js";

const PASOS = [
  "Mira al frente",
  "Gira un poco a la izquierda",
  "Gira un poco a la derecha",
  "Levanta un poco la barbilla",
  "Baja un poco la barbilla",
];

/** Registro guiado de 5 capturas. Al terminar llama onCompleto({ muestras, foto }). */
export function RegistroFacial({ onCompleto, enviando = false }) {
  const { videoRef, activa, iniciar, detener } = useCamara();
  const lienzoRef = useRef(null);
  const [muestras, setMuestras] = useState([]);
  const [giros, setGiros] = useState([]);
  const [foto, setFoto] = useState(null);
  const [estado, setEstado] = useState({ texto: "", tipo: "" });
  const [chip, setChip] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const paso = muestras.length;
  const completo = paso === PASOS.length;

  async function activar() {
    setOcupado(true);
    try {
      setEstado({ texto: "Cargando modelos faciales…", tipo: "" });
      await rostro.cargarModelos();
      await iniciar();
      setMuestras([]); setGiros([]); setFoto(null);
      setEstado({ texto: "Sigue la indicación y pulsa «Capturar».", tipo: "" });
    } catch (e) {
      setEstado({ texto: e.message, tipo: "error" });
    } finally {
      setOcupado(false);
    }
  }

  /** Valida la pose pedida en cada paso. Devuelve un mensaje de error o null. */
  function validarPose(g) {
    if (paso === 0 && Math.abs(g) > 0.12) return "mira directamente al frente";
    if ((paso === 1 || paso === 2) && Math.abs(g) < 0.05) return "gira la cabeza un poco más";
    if (paso === 2 && Math.sign(g) === Math.sign(giros[1])) return "gira hacia el otro lado";
    return null;
  }

  async function capturar() {
    setOcupado(true);
    setEstado({ texto: "Analizando la foto…", tipo: "" });
    try {
      const video = videoRef.current;
      const dets = await rostro.detectar(video);
      const q = rostro.evaluarCalidad(dets, video);
      rostro.dibujarEscaneo(lienzoRef.current, video, dets.length === 1 ? dets[0] : null, q.ok ? "#7C9CFF" : "#F26D6D");
      setChip({ texto: dets.length === 1 ? `Calidad ${q.puntaje}%` : q.motivos[0], error: !q.ok });
      setTimeout(() => { rostro.limpiarEscaneo(lienzoRef.current); setChip(null); }, 1600);
      if (!q.ok) return setEstado({ texto: `Repite la foto: ${q.motivos.join(". ")}.`, tipo: "error" });

      const g = rostro.giro(dets[0].landmarks);
      const error = validarPose(g);
      if (error) return setEstado({ texto: `Repite la foto: ${error}.`, tipo: "error" });

      const nuevas = [...muestras, rostro.vector(dets[0].descriptor)];
      const nuevaFoto = paso === 0 ? rostro.fotoDesdeVideo(video) : foto;
      setMuestras(nuevas);
      setGiros([...giros, g]);
      setFoto(nuevaFoto);
      setEstado({ texto: `Foto ${paso + 1} aceptada · calidad ${q.puntaje}%`, tipo: "ok" });
      if (nuevas.length === PASOS.length) {
        detener();
        setEstado({ texto: "Rostro capturado con 5 fotos", tipo: "ok" });
        onCompleto({ muestras: nuevas, foto: nuevaFoto });
      }
    } catch {
      setEstado({ texto: "No se pudo analizar la foto. Inténtalo de nuevo.", tipo: "error" });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="registro-facial">
      <CamaraFacial videoRef={videoRef} lienzoRef={lienzoRef} activa={activa} chip={chip}
        indicacion={completo ? "Registro completo" : PASOS[paso]} estado={completo ? "ok" : ""}
        aviso="Pulsa «Activar cámara» para registrar tu rostro." />
      <ol className="pasos-foto">
        {PASOS.map((p, i) => (
          <li key={p} className={i < paso ? "hecho" : i === paso ? "actual" : ""}><span>{i + 1}</span>{p}</li>
        ))}
      </ol>
      {estado.texto && <p className={`estado-foto ${estado.tipo}`} aria-live="polite">{estado.texto}</p>}
      <div className="fila">
        <Boton variante="secundario" onClick={activar} disabled={ocupado || enviando}>
          {activa || completo ? "Reiniciar" : "Activar cámara"}
        </Boton>
        {!completo && (
          <Boton onClick={capturar} disabled={!activa || ocupado}>Capturar foto {paso + 1} de 5</Boton>
        )}
        {completo && enviando && <span className="texto-2">Guardando…</span>}
      </div>
    </div>
  );
}
