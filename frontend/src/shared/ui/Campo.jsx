import { useId } from "react";

/** Campo de formulario con etiqueta y error. `tipo`: input | select | textarea. */
export function Campo({ etiqueta, error, ayuda, tipo = "input", children, className = "", ...props }) {
  const id = useId();
  const Control = tipo;
  return (
    <div className={`campo ${className}`}>
      {etiqueta && <label htmlFor={id}>{etiqueta}</label>}
      <Control id={id} aria-invalid={Boolean(error)} {...props}>{children}</Control>
      {error ? <small className="campo__error">{error}</small> : ayuda && <small className="texto-2">{ayuda}</small>}
    </div>
  );
}
