const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
const fecha = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" });
const fechaHora = new Intl.DateTimeFormat("es-PE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Lima" });

export const moneda = (n) => soles.format(Number(n ?? 0));
export const formatoFecha = (f) => (f ? fecha.format(new Date(f)) : "—");
export const formatoFechaHora = (f) => (f ? fechaHora.format(new Date(f)) : "—");
export const porcentaje = (n, decimales = 1) => `${Number(n ?? 0).toFixed(decimales)} %`;
export const nombreCompleto = (u) => (u ? `${u.nombres} ${u.apellidos}` : "—");
export const iniciales = (u) => `${u?.nombres?.[0] ?? ""}${u?.apellidos?.[0] ?? ""}`.toUpperCase();
