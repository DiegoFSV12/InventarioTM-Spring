import { useState } from "react";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { useDebounce } from "../../shared/hooks/useDebounce.js";
import { Campo } from "../../shared/ui/Campo.jsx";

/** Busca un producto por nombre o SKU y lo devuelve con onElegir. */
export function BuscadorProducto({ buscarProductos, seleccionado, onElegir }) {
  const [texto, setTexto] = useState("");
  const termino = useDebounce(texto);
  const { datos } = useCarga(() => (termino.length >= 1 ? buscarProductos(termino) : Promise.resolve([])), [termino]);

  if (seleccionado) {
    return (
      <div className="campo">
        <label>Producto</label>
        <div className="producto-elegido">
          <span><strong>{seleccionado.nombre}</strong> <small className="texto-2">{seleccionado.sku} · stock {seleccionado.stock}</small></span>
          <button type="button" className="enlace" onClick={() => { onElegir(null); setTexto(""); }}>Cambiar</button>
        </div>
      </div>
    );
  }
  return (
    <div className="buscador">
      <Campo etiqueta="Producto" placeholder="Escribe nombre o SKU…" value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
      {datos?.length > 0 && (
        <ul className="buscador__resultados">
          {datos.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onElegir(p)}>
                <strong>{p.nombre}</strong> <small className="texto-2">{p.sku} · stock {p.stock}{!p.activo && " · inactivo"}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
