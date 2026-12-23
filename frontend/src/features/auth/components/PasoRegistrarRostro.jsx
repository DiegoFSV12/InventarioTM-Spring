import { useState } from "react";
import { RegistroFacial } from "../../../lib/face/RegistroFacial.jsx";
import { authApi } from "../authApi.js";

/** Primer ingreso (o rostro restablecido): registro facial obligatorio. */
export function PasoRegistrarRostro({ onAvanzar }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function guardar(datos) {
    setEnviando(true);
    setError("");
    try {
      await authApi.registrarRostro(datos);
      await onAvanzar();
    } catch (e) {
      setError(e.message);
      setEnviando(false);
    }
  }

  return (
    <div className="pila">
      <RegistroFacial onCompleto={guardar} enviando={enviando} />
      {error && <p className="alerta alerta--error">{error}</p>}
    </div>
  );
}
