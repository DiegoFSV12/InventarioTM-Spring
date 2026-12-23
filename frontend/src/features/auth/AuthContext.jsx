import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { authApi } from "./authApi.js";
import { httpEventos } from "../../shared/api/httpClient.js";
import { useToast } from "../../shared/ui/Toasts.jsx";

const AuthContext = createContext(null);

/**
 * Estado de acceso tal como lo informa el servidor (/auth/sesion):
 * usuario con sesión, login pendiente (etapa) o si falta el registro inicial.
 */
export function AuthProvider({ children }) {
  const [estado, setEstado] = useState({ cargando: true, usuario: null, pendiente: null, requiereRegistroInicial: false, config: null, error: "" });

  const refrescar = useCallback(async () => {
    try {
      const s = await authApi.sesion();
      setEstado({ cargando: false, error: "", ...s });
    } catch (e) {
      setEstado((x) => ({ ...x, cargando: false, usuario: null, error: e.message }));
    }
  }, []);

  useEffect(() => { refrescar(); }, [refrescar]);

  // Sesión rechazada por el servidor (expiró, se cerró o se inició en otro dispositivo):
  // se avisa el motivo una sola vez y se vuelve al login.
  const toast = useToast();
  const expulsando = useRef(false);
  const expulsar = useCallback(async (motivo) => {
    if (expulsando.current) return;
    expulsando.current = true;
    if (motivo) toast(motivo, "error");
    await refrescar();
    expulsando.current = false;
  }, [refrescar, toast]);

  useEffect(() => {
    const alExpirar = (e) => expulsar(e.detail);
    httpEventos.addEventListener("no-autorizado", alExpirar);
    return () => httpEventos.removeEventListener("no-autorizado", alExpirar);
  }, [expulsar]);

  /** Pregunta al servidor si el token sigue activo. Sin conexión no se cierra la sesión. */
  const validarSesion = useCallback(async () => {
    try {
      await authApi.validar();
    } catch (e) {
      if (e.status === 401) await expulsar(e.message);
    }
  }, [expulsar]);

  const valor = useMemo(() => ({
    ...estado,
    refrescar,
    validarSesion,
    tieneModulo: (clave) => Boolean(estado.usuario?.modulos?.includes(clave)),
    actualizarUsuario: (datos) => setEstado((x) => ({ ...x, usuario: { ...x.usuario, ...datos } })),
    cerrarSesion: async () => {
      await authApi.logout().catch(() => {});
      await refrescar();
    },
  }), [estado, refrescar, validarSesion]);

  return <AuthContext value={valor}>{children}</AuthContext>;
}

export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return contexto;
}
