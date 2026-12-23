import { useState } from "react";

/** Estado de un formulario: valores, cambio por campo y error de la API. */
export function useFormulario(inicial) {
  const [valores, setValores] = useState(inicial);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const cambiar = (campo) => (e) => {
    const v = e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e;
    setValores((x) => ({ ...x, [campo]: v }));
  };

  /** Ejecuta fn mostrando "enviando" y guardando el error (ApiError) si falla. */
  async function enviar(fn) {
    setError(null);
    setEnviando(true);
    try {
      return await fn(valores);
    } catch (e) {
      setError(e);
      return undefined;
    } finally {
      setEnviando(false);
    }
  }

  const errorDe = (campo) => error?.campo?.(campo) ?? null;
  const errorGeneral = error && !error.detalles ? error.message : null;

  return { valores, setValores, cambiar, enviar, enviando, error, errorDe, errorGeneral };
}
