import { porcentaje } from "../../shared/utils/formato.js";

/** Métricas de una verificación: similitud vs umbral, calidad, tiempo y por fotograma. */
export function ResultadoVerificacion({ r, titulo }) {
  return (
    <div className={`resultado ${r.aprobado ? "resultado--ok" : "resultado--error"}`}>
      <strong>{titulo ?? (r.aprobado ? "Identidad verificada" : "No se pudo verificar tu identidad")}</strong>
      <div className="resultado__barra" aria-hidden="true">
        <span style={{ width: `${r.similitud}%` }} />
        <i style={{ left: `${r.umbral}%` }} />
      </div>
      <dl className="resultado__datos">
        <div><dt>Similitud</dt><dd>{porcentaje(r.similitud)}</dd></div>
        <div><dt>Umbral</dt><dd>{porcentaje(r.umbral, 0)}</dd></div>
        <div><dt>Calidad</dt><dd>{porcentaje(r.calidad, 0)}</dd></div>
        <div><dt>Tiempo</dt><dd>{(r.tiempoMs / 1000).toFixed(1)} s</dd></div>
      </dl>
    </div>
  );
}
