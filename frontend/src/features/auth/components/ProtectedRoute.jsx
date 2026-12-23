import { Navigate, Outlet } from "react-router";
import { useAuth } from "../AuthContext.jsx";
import { Cargando } from "../../../shared/ui/Cargando.jsx";
import { Mensaje } from "../../../shared/ui/Mensaje.jsx";

/** Deja pasar solo con sesión iniciada. */
export function ProtectedRoute() {
  const { cargando, usuario, error } = useAuth();
  if (cargando) return <Cargando pantallaCompleta />;
  if (!usuario && error) return <Mensaje titulo="Sin conexión" texto={error} />;
  return usuario ? <Outlet /> : <Navigate to="/login" replace />;
}
