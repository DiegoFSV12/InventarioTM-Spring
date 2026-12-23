import { http } from "../../shared/api/httpClient.js";

export const authApi = {
  // La sesión inicial ya muestra su propia pantalla de carga.
  sesion: () => http.get("/auth/sesion", { silenciosa: true }),
  // Se llama en cada cambio de módulo: confirma que el token siga activo y sin expirar.
  validar: () => http.get("/auth/validar", { silenciosa: true }),
  registroInicial: (datos) => http.post("/auth/registro-inicial", datos, { textoCarga: "Creando cuenta" }),
  login: (email, password) => http.post("/auth/login", { email, password }, { textoCarga: "Ingresando" }),
  registrarRostro: (datos) => http.post("/auth/registrar-rostro", datos, { textoCarga: "Guardando tu rostro" }),
  loginRostro: (captura) => http.post("/auth/login-rostro", captura, { textoCarga: "Reconociendo" }),
  cambiarPassword: (nueva) => http.post("/auth/cambiar-password", { nueva }, { textoCarga: "Guardando" }),
  cancelar: () => http.post("/auth/cancelar"),
  logout: () => http.post("/auth/logout", undefined, { textoCarga: "Cerrando sesión" }),
  verificarAccion: (accion, captura) => http.post("/auth/verificar-accion", { accion, ...captura }, { textoCarga: "Verificando" }),
};
