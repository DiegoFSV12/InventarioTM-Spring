import { useRouteError } from "react-router";
import { RefreshCw, TriangleAlert } from "lucide-react";

/** Pantalla amable ante un error inesperado (en lugar del error técnico de React Router). */
export function ErrorPagina() {
  const error = useRouteError();
  console.error(error);
  return (
    <div className="mensaje cargando--pantalla">
      <div className="pila" style={{ justifyItems: "center" }}>
        <span className="mensaje__icono mensaje__icono--error"><TriangleAlert size={28} aria-hidden="true" /></span>
        <h1>Algo salió mal</h1>
        <p className="texto-2">Puede que se haya publicado una versión nueva. Recarga la página para continuar.</p>
        <div>
          <button type="button" className="boton boton--primario" onClick={() => window.location.reload()}>
            <RefreshCw size={18} aria-hidden="true" /> Recargar
          </button>
        </div>
      </div>
    </div>
  );
}
