import { useMemo, useState } from "react";

/** Estado del carrito: agrega respetando el stock disponible. */
export function useCarrito() {
  const [lineas, setLineas] = useState([]);

  const agregar = (p) => setLineas((ls) => {
    const actual = ls.find((l) => l.producto.id === p.id);
    if (!actual) return p.stock > 0 ? [...ls, { producto: p, cantidad: 1 }] : ls;
    return ls.map((l) => (l === actual ? { ...l, cantidad: Math.min(p.stock, l.cantidad + 1) } : l));
  });

  const cambiarCantidad = (id, cantidad) => setLineas((ls) => ls
    .map((l) => (l.producto.id === id ? { ...l, cantidad: Math.max(0, Math.min(l.producto.stock, cantidad)) } : l))
    .filter((l) => l.cantidad > 0));

  const total = useMemo(() => lineas.reduce((s, l) => s + Math.round(l.producto.precio * 100) * l.cantidad, 0) / 100, [lineas]);

  return { lineas, agregar, cambiarCantidad, vaciar: () => setLineas([]), total };
}
