import { useState } from "react";
import { VerificacionFacial } from "../../../lib/face/VerificacionFacial.jsx";
import { ResultadoVerificacion } from "../../../lib/face/ResultadoVerificacion.jsx";
import { authApi } from "../authApi.js";

/** Ingreso solo con el rostro: el servidor identifica a quién pertenece. */
export function PasoLoginRostro({ config, onAvanzar }) {
  const [resultado, setResultado] = useState(null);

  async function identificar(captura) {
    const r = await authApi.loginRostro(captura);
    setResultado(r);
    if (r.aprobado) setTimeout(onAvanzar, 1200);
  }

  return (
    <div className="pila">
      {!resultado?.aprobado && (
        <VerificacionFacial fotogramas={config?.minFotogramas ?? 5} onCaptura={identificar}
          textoBoton={resultado ? "Intentar de nuevo" : "Ingresar"} />
      )}
      {resultado && (
        <ResultadoVerificacion r={resultado}
          titulo={resultado.aprobado ? `¡Hola, ${resultado.nombres}!` : "No reconocimos tu rostro"} />
      )}
    </div>
  );
}
