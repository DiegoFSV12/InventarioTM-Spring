import { useEffect, useRef, useState } from "react";
import { cargaGlobal } from "../api/httpClient.js";
import { CargandoCaja } from "./Cargando.jsx";

const ESPERA_MS = 250; // las respuestas rápidas no muestran nada (evita parpadeos)
const MINIMO_MS = 450; // una vez visible, se mantiene lo suficiente para leerse

/**
 * Indicador de carga global: si alguna petición a la API tarda, muestra la caja de carga
 * en el centro de la pantalla. Funciona en todos los módulos sin que cada uno lo pida.
 */
export function IndicadorCarga() {
  const [texto, setTexto] = useState(null);
  const temporizador = useRef(null);
  const visibleDesde = useRef(0);

  useEffect(() => {
    function alCambiar() {
      const actual = cargaGlobal.estado();
      clearTimeout(temporizador.current);
      if (actual) {
        if (visibleDesde.current) return setTexto(actual);
        temporizador.current = setTimeout(() => { visibleDesde.current = Date.now(); setTexto(cargaGlobal.estado()); }, ESPERA_MS);
      } else if (visibleDesde.current) {
        const resta = MINIMO_MS - (Date.now() - visibleDesde.current);
        temporizador.current = setTimeout(() => { visibleDesde.current = 0; setTexto(null); }, Math.max(0, resta));
      }
    }
    cargaGlobal.eventos.addEventListener("cambio", alCambiar);
    return () => {
      cargaGlobal.eventos.removeEventListener("cambio", alCambiar);
      clearTimeout(temporizador.current);
    };
  }, []);

  return texto ? <CargandoCaja texto={texto} superpuesto /> : null;
}
