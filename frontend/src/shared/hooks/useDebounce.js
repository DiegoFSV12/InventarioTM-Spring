import { useEffect, useState } from "react";

/** Devuelve `valor` solo cuando deja de cambiar durante `ms` (para búsquedas). */
export function useDebounce(valor, ms = 300) {
  const [estable, setEstable] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setEstable(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return estable;
}
