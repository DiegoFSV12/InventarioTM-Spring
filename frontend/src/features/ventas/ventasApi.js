import { conVerificacion, http, query } from "../../shared/api/httpClient.js";

export const ventasApi = {
  catalogo: (buscar) => http.get(`/ventas/catalogo${query({ buscar })}`),
  listar: (filtros) => http.get(`/ventas${query(filtros)}`),
  obtener: (id) => http.get(`/ventas/${id}`),
  registrar: (items) => http.post("/ventas", { items }),
  anular: (id, motivo, token) => http.post(`/ventas/${id}/anular`, { motivo }, conVerificacion(token)),
};
