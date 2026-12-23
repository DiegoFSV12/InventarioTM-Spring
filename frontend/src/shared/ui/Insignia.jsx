/** Etiqueta de estado. tono: neutro | exito | alerta | error | apagado */
export function Insignia({ tono = "neutro", children }) {
  return <span className={`insignia insignia--${tono}`}>{children}</span>;
}
