import { useState } from "react";
import { Package, Receipt, ScanLine, Trash2 } from "lucide-react";
import { ventasApi } from "./ventasApi.js";
import { useCarrito } from "./useCarrito.js";
import { EscanerProducto } from "./escaner/EscanerProducto.jsx";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { useDebounce } from "../../shared/hooks/useDebounce.js";
import { Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { Cargando } from "../../shared/ui/Cargando.jsx";
import { Vacio } from "../../shared/ui/Vacio.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";
import { moneda } from "../../shared/utils/formato.js";

export function NuevaVenta({ onRegistrada }) {
  const [buscar, setBuscar] = useState("");
  const termino = useDebounce(buscar);
  const { datos: productos, cargando, recargar } = useCarga(() => ventasApi.catalogo(termino), [termino]);
  const carrito = useCarrito();
  const [enviando, setEnviando] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  const toast = useToast();

  async function cobrar() {
    setEnviando(true);
    try {
      const venta = await ventasApi.registrar(carrito.lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad })));
      toast(`Venta #${venta.id} registrada · ${moneda(venta.total)}`);
      carrito.vaciar();
      recargar();
      onRegistrada?.(venta);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pos">
      <section className="panel">
        <div className="pos__buscar">
          <Campo etiqueta="Buscar producto" placeholder="Nombre o SKU" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          <Boton variante="secundario" icono={ScanLine} onClick={() => setEscaneando(true)}>Escanear producto</Boton>
        </div>
        {cargando && <Cargando />}
        {productos && (productos.length === 0 ? <Vacio>No se encontraron productos.</Vacio> : (
          <div className="pos__productos">
            {productos.map((p) => (
              <button key={p.id} type="button" className="pos__producto" disabled={p.stock === 0} onClick={() => carrito.agregar(p)}>
                <div className="pos__imagen">{p.imagenUrl ? <img src={p.imagenUrl} alt="" /> : <Package size={34} aria-hidden="true" />}</div>
                <strong>{p.nombre}</strong>
                <span>{moneda(p.precio)}</span>
                <small className="texto-2">{p.stock === 0 ? "Agotado" : `Stock: ${p.stock}`}</small>
              </button>
            ))}
          </div>
        ))}
      </section>

      <aside className="panel pos__carrito">
        <h2>Carrito</h2>
        {carrito.lineas.length === 0 ? <Vacio>Toca un producto para agregarlo.</Vacio> : (
          <ul className="carrito">
            {carrito.lineas.map(({ producto: p, cantidad }) => (
              <li key={p.id}>
                <div><strong>{p.nombre}</strong><small className="texto-2">{moneda(p.precio)} c/u</small></div>
                <div className="carrito__cantidad">
                  <button type="button" onClick={() => carrito.cambiarCantidad(p.id, cantidad - 1)} aria-label="Quitar uno">−</button>
                  <span>{cantidad}</span>
                  <button type="button" onClick={() => carrito.cambiarCantidad(p.id, cantidad + 1)} disabled={cantidad >= p.stock} aria-label="Agregar uno">+</button>
                </div>
                <strong className="num">{moneda(p.precio * cantidad)}</strong>
              </li>
            ))}
          </ul>
        )}
        <div className="carrito__total"><span>Total</span><strong>{moneda(carrito.total)}</strong></div>
        <Boton icono={Receipt} onClick={cobrar} disabled={!carrito.lineas.length} cargando={enviando}>Registrar venta</Boton>
        {carrito.lineas.length > 0 && <button type="button" className="enlace enlace--icono" onClick={carrito.vaciar}><Trash2 size={15} aria-hidden="true" />Vaciar carrito</button>}
      </aside>

      <EscanerProducto abierto={escaneando} onCerrar={() => setEscaneando(false)} onProducto={carrito.agregar} />
    </div>
  );
}
