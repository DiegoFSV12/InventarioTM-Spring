import { conVerificacion, http, query } from "../../shared/api/httpClient.js";

export const proveedoresApi = {
  listar: (filtros) => http.get(`/proveedores${query(filtros)}`),
  crear: (datos) => http.post("/proveedores", datos),
  actualizar: (id, datos) => http.patch(`/proveedores/${id}`, datos),
  cambiarEstado: (id, activo, token) => http.patch(`/proveedores/${id}/estado`, { activo }, conVerificacion(token)),
};
