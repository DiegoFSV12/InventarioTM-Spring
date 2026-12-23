import { http } from "../../shared/api/httpClient.js";

export const categoriasApi = {
  listar: ({ inactivas = false } = {}) => http.get(`/categorias?inactivas=${inactivas}`),
  crear: (nombre) => http.post("/categorias", { nombre }),
  actualizar: (id, cambios) => http.patch(`/categorias/${id}`, cambios),
};
