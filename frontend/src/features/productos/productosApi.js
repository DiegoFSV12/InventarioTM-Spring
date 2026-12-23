import { conVerificacion, http, query } from "../../shared/api/httpClient.js";

export const productosApi = {
  listar: (filtros) => http.get(`/productos${query(filtros)}`),
  opciones: () => http.get("/productos/opciones"),
  crear: (datos) => http.post("/productos", datos),
  actualizar: (id, datos) => http.patch(`/productos/${id}`, datos),
  cambiarPrecio: (id, precio, token) => http.patch(`/productos/${id}/precio`, { precio }, conVerificacion(token)),
  cambiarEstado: (id, activo, token) => http.patch(`/productos/${id}/estado`, { activo }, conVerificacion(token)),
};
