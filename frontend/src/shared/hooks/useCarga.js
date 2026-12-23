import { useCallback, useEffect, useState } from "react";

/**
 * Carga datos asíncronos y expone { datos, cargando, error, recargar }.
 * `deps` controla cuándo se vuelve a pedir (como en useEffect).
 */
export function useCarga(funcion, deps = []) {
  const [estado, setEstado] = useState({ datos: null, cargando: true, error: "" });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cargar = useCallback(funcion, deps);

  const recargar = useCallback(async () => {
    setEstado((e) => ({ ...e, cargando: true, error: "" }));
    try {
      setEstado({ datos: await cargar(), cargando: false, error: "" });
    } catch (e) {
      setEstado({ datos: null, cargando: false, error: e.message });
    }
  }, [cargar]);

  useEffect(() => { recargar(); }, [recargar]);

  return { ...estado, recargar };
}
