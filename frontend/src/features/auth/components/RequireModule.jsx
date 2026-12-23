import { Navigate } from "react-router";
import { useAuth } from "../AuthContext.jsx";
import { MODULOS } from "../../../app/modulos.js";
import { Mensaje } from "../../../shared/ui/Mensaje.jsx";

/** Muestra la página solo si el rol tiene el módulo (el backend también lo valida). */
export function RequireModule({ clave, children }) {
  const { tieneModulo } = useAuth();
  if (tieneModulo(clave)) return children;
  // Si no tiene el dashboard (inicio), lo lleva a su primer módulo disponible.
  const primero = MODULOS.find((m) => tieneModulo(m.clave));
  if (clave === "dashboard" && primero) return <Navigate to={primero.ruta} replace />;
  return <Mensaje titulo="Sin acceso" texto="Tu rol no tiene acceso a este módulo." />;
}
