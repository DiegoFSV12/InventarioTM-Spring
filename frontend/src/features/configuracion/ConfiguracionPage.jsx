import { useEffect, useState } from "react";
import { Save, Settings } from "lucide-react";
import { conVerificacion, http } from "../../shared/api/httpClient.js";
import { ACCIONES } from "../acciones/acciones.js";
import { useEjecutarProtegido } from "../acciones/AccionSensibleContext.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { Encabezado } from "../../shared/ui/Encabezado.jsx";
import { Boton } from "../../shared/ui/Boton.jsx";
import { Cargando } from "../../shared/ui/Cargando.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";

/** Distancia euclídea equivalente a una similitud (inversa de la fórmula del backend). */
const distancia = (s) => Math.sqrt((1 - s / 100) * 1.25).toFixed(2);

export default function ConfiguracionPage() {
  const { datos, cargando } = useCarga(() => http.get("/configuracion"));
  const [umbral, setUmbral] = useState(80);
  const [guardando, setGuardando] = useState(false);
  const { refrescar } = useAuth();
  const ejecutar = useEjecutarProtegido();
  const toast = useToast();

  useEffect(() => { if (datos) setUmbral(datos.umbral); }, [datos]);

  async function guardar() {
    setGuardando(true);
    await ejecutar(ACCIONES.CONFIGURACION_EDITAR, `Umbral de similitud a ${umbral} %`, async (token) => {
      await http.put("/configuracion", { umbral }, conVerificacion(token));
      toast("Umbral actualizado");
      refrescar();
    }, { onError: (e) => toast(e.message, "error") });
    setGuardando(false);
  }

  return (
    <>
      <Encabezado icono={Settings} titulo="Configuración" descripcion="Parámetros del reconocimiento facial." />
      {cargando ? <Cargando /> : (
        <section className="panel">
          <h2>Umbral de similitud</h2>
          <p className="texto-2">Similitud mínima para aceptar un rostro. Más alto = más seguro, pero con más rechazos a la persona correcta.</p>
          <div className="umbral">
            <input type="range" min="50" max="99" value={umbral} onChange={(e) => setUmbral(Number(e.target.value))} aria-label="Umbral" />
            <strong>{umbral} %</strong>
          </div>
          <p className="texto-2">
            Equivale a una distancia facial máxima de <strong>{distancia(umbral)}</strong> (face-api considera «misma persona» por debajo de 0,60).
            Recomendado: entre 75 % y 85 %.
          </p>
          <div><Boton icono={Save} onClick={guardar} cargando={guardando} disabled={umbral === datos?.umbral}>Guardar</Boton></div>
        </section>
      )}
    </>
  );
}
