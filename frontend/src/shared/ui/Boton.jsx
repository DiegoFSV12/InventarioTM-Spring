import { LoaderCircle } from "lucide-react";

/** Botón de la app. `icono`: componente de lucide-react que se muestra antes del texto. */
export function Boton({ variante = "primario", chico = false, cargando = false, icono: Icono, disabled, children, className = "", ...props }) {
  return (
    <button
      type="button"
      className={`boton boton--${variante} ${chico ? "boton--chico" : ""} ${className}`}
      disabled={disabled || cargando}
      {...props}
    >
      {cargando ? <LoaderCircle className="girando" size={18} aria-hidden="true" /> : Icono && <Icono size={18} aria-hidden="true" />}
      {cargando ? "Procesando…" : children}
    </button>
  );
}

/** Acción compacta para filas de tablas y tarjetas: icono + texto. tono: normal | peligro */
export function Accion({ icono: Icono, tono = "normal", children, ...props }) {
  return (
    <button type="button" className={`accion accion--${tono}`} {...props}>
      {Icono && <Icono size={15} aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}
