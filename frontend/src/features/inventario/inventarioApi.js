import { conVerificacion, http, query } from "../../shared/api/httpClient.js";

export const inventarioApi = {
  movimientos: (filtros) => http.get(`/inventario/movimientos${query(filtros)}`),
  productos: (buscar) => http.get(`/inventario/productos${query({ buscar })}`),
  entrada: (datos) => http.post("/inventario/entradas", datos),
  merma: (datos, token) => http.post("/inventario/mermas", datos, conVerificacion(token)),
  ajuste: (datos, token) => http.post("/inventario/ajustes", datos, conVerificacion(token)),
};
