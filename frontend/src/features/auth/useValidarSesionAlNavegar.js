import { useEffect } from "react";
import { useAuth } from "./AuthContext.jsx";

/**
 * Valida el token en el servidor cada vez que se cambia de módulo (ruta).
 * Si la sesión ya no está activa o expiró, AuthContext avisa el motivo y vuelve al login.
 */
export function useValidarSesionAlNavegar(ruta) {
  const { validarSesion } = useAuth();
  useEffect(() => { validarSesion(); }, [ruta, validarSesion]);
}
