import { conVerificacion, http } from "../../shared/api/httpClient.js";

export const usuariosApi = {
  listar: () => http.get("/usuarios"),
  crear: (datos) => http.post("/usuarios", datos),
  actualizar: (id, datos, token) => http.patch(`/usuarios/${id}`, datos, conVerificacion(token)),
  restablecerAcceso: (id, token) => http.post(`/usuarios/${id}/restablecer-acceso`, undefined, conVerificacion(token)),
  desbloquear: (id) => http.post(`/usuarios/${id}/desbloquear`),
};

export const rolesApi = {
  listar: () => http.get("/roles"),
  modulos: () => http.get("/roles/modulos"),
  crear: (datos, token) => http.post("/roles", datos, conVerificacion(token)),
  actualizar: (id, datos, token) => http.patch(`/roles/${id}`, datos, conVerificacion(token)),
  eliminar: (id, token) => http.delete(`/roles/${id}`, conVerificacion(token)),
};
