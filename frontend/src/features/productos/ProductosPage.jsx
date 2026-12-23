import { useState } from "react";
import { Ban, CircleCheck, Package, Pencil, Plus, Tag, Tags } from "lucide-react";
import { productosApi } from "./productosApi.js";
import { ProductoFormModal } from "./ProductoFormModal.jsx";
import { PrecioModal } from "./PrecioModal.jsx";
import { CategoriasPanel } from "../categorias/CategoriasPanel.jsx";
import { ACCIONES } from "../acciones/acciones.js";
import { useEjecutarProtegido } from "../acciones/AccionSensibleContext.jsx";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { useDebounce } from "../../shared/hooks/useDebounce.js";
import { Encabezado } from "../../shared/ui/Encabezado.jsx";
import { todasLasPaginas } from "../../shared/utils/exportar.js";
import { Exportar } from "../../shared/ui/Exportar.jsx";
import { Pestanas } from "../../shared/ui/Pestanas.jsx";
import { Accion, Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { Cargando } from "../../shared/ui/Cargando.jsx";
import { Insignia } from "../../shared/ui/Insignia.jsx";
import { Paginacion } from "../../shared/ui/Paginacion.jsx";
import { Vacio } from "../../shared/ui/Vacio.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";
import { moneda } from "../../shared/utils/formato.js";

export default function ProductosPage() {
  const [pestana, setPestana] = useState("productos");
  return (
    <>
      <Encabezado icono={Package} titulo="Productos" descripcion="Catálogo, precios y categorías." />
      <Pestanas valor={pestana} onCambio={setPestana} opciones={[{ valor: "productos", etiqueta: "Productos", icono: Package }, { valor: "categorias", etiqueta: "Categorías", icono: Tags }]} />
      {pestana === "productos" ? <Catalogo /> : <CategoriasPanel />}
    </>
  );
}

const COLUMNAS_PRODUCTOS = [
  { titulo: "SKU", valor: (p) => p.sku },
  { titulo: "Producto", valor: (p) => p.nombre },
  { titulo: "Categoría", valor: (p) => p.categoria?.nombre },
  { titulo: "Precio", valor: (p) => p.precio, tipo: "moneda" },
  { titulo: "Costo", valor: (p) => p.costo, tipo: "moneda" },
  { titulo: "Stock", valor: (p) => p.stock, tipo: "numero" },
  { titulo: "Stock mínimo", valor: (p) => p.stockMinimo, tipo: "numero" },
  { titulo: "Estado", valor: (p) => (p.activo ? "Activo" : "Inactivo") },
];

function Catalogo() {
  const [filtros, setFiltros] = useState({ buscar: "", categoriaId: "", estado: "activos", stockBajo: false, pagina: 1 });
  const buscar = useDebounce(filtros.buscar);
  const { datos, cargando, error, recargar } = useCarga(
    () => productosApi.listar({ ...filtros, buscar, stockBajo: filtros.stockBajo || undefined }),
    [buscar, filtros.categoriaId, filtros.estado, filtros.stockBajo, filtros.pagina],
  );
  const { datos: opciones } = useCarga(() => productosApi.opciones());
  const [editando, setEditando] = useState(null);
  const [precio, setPrecio] = useState(null);
  const ejecutar = useEjecutarProtegido();
  const toast = useToast();
  const filtrar = (campo) => (e) => setFiltros({ ...filtros, [campo]: e.target.type === "checkbox" ? e.target.checked : e.target.value, pagina: 1 });

  async function cambiarPrecio(nuevo) {
    await ejecutar(ACCIONES.PRODUCTO_PRECIO, `Cambiar precio de ${precio.nombre}`, async (token) => {
      await productosApi.cambiarPrecio(precio.id, nuevo, token);
      toast("Precio actualizado");
      setPrecio(null);
      recargar();
    }, { onError: (e) => toast(e.message, "error") });
  }

  async function alternarEstado(p) {
    const accion = p.activo ? "Desactivar" : "Activar";
    await ejecutar(ACCIONES.PRODUCTO_ESTADO, `${accion} ${p.nombre}`, async (token) => {
      await productosApi.cambiarEstado(p.id, !p.activo, token);
      toast(`Producto ${p.activo ? "desactivado" : "activado"}`);
      recargar();
    }, { onError: (e) => toast(e.message, "error") });
  }

  return (
    <section className="panel">
      <div className="barra-filtros">
        <Campo etiqueta="Buscar" placeholder="Nombre o SKU" value={filtros.buscar} onChange={filtrar("buscar")} />
        <Campo etiqueta="Categoría" tipo="select" value={filtros.categoriaId} onChange={filtrar("categoriaId")}>
          <option value="">Todas</option>
          {opciones?.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </Campo>
        <Campo etiqueta="Estado" tipo="select" value={filtros.estado} onChange={filtrar("estado")}>
          <option value="activos">Activos</option><option value="inactivos">Inactivos</option><option value="todos">Todos</option>
        </Campo>
        <label className="casilla"><input type="checkbox" checked={filtros.stockBajo} onChange={filtrar("stockBajo")} /> Solo stock bajo</label>
        <div className="barra-filtros__acciones">
          <Exportar titulo="Catálogo de productos" archivo="productos" columnas={COLUMNAS_PRODUCTOS}
            filtros={`estado ${filtros.estado}${filtros.stockBajo ? ", solo stock bajo" : ""}${buscar ? `, "${buscar}"` : ""}`}
            obtenerFilas={() => todasLasPaginas(productosApi.listar, { ...filtros, buscar, stockBajo: filtros.stockBajo || undefined })} />
          <Boton icono={Plus} onClick={() => setEditando({})}>Nuevo producto</Boton>
        </div>
      </div>

      {cargando && <Cargando />}
      {error && <p className="alerta alerta--error">{error}</p>}
      {datos && (datos.items.length === 0 ? <Vacio>No hay productos con esos filtros.</Vacio> : (
        <>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead><tr><th /><th>Producto</th><th>Categoría</th><th className="num">Precio</th><th className="num">Stock</th><th>Estado</th><th /></tr></thead>
              <tbody>
                {datos.items.map((p) => (
                  <tr key={p.id}>
                    <td><div className="miniatura">{p.imagenUrl ? <img src={p.imagenUrl} alt="" /> : <Package size={20} aria-hidden="true" />}</div></td>
                    <td><strong>{p.nombre}</strong><br /><small className="texto-2">{p.sku}</small></td>
                    <td>{p.categoria?.nombre ?? "—"}</td>
                    <td className="num">{moneda(p.precio)}</td>
                    <td className="num">
                      {p.stock}{" "}
                      {p.stock === 0 ? <Insignia tono="error">Agotado</Insignia> : p.stock <= p.stockMinimo && <Insignia tono="alerta">Bajo</Insignia>}
                    </td>
                    <td><Insignia tono={p.activo ? "exito" : "apagado"}>{p.activo ? "Activo" : "Inactivo"}</Insignia></td>
                    <td className="tabla__acciones">
                      <Accion icono={Pencil} onClick={() => setEditando(p)}>Editar</Accion>
                      <Accion icono={Tag} onClick={() => setPrecio(p)}>Precio</Accion>
                      <Accion icono={p.activo ? Ban : CircleCheck} tono={p.activo ? "peligro" : "normal"} onClick={() => alternarEstado(p)}>{p.activo ? "Desactivar" : "Activar"}</Accion>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion {...datos} onCambio={(pagina) => setFiltros({ ...filtros, pagina })} />
        </>
      ))}

      {editando && (
        <ProductoFormModal producto={editando} opciones={opciones} onCerrar={() => setEditando(null)}
          onGuardado={(_, edito) => { toast(edito ? "Producto actualizado" : "Producto creado"); setEditando(null); recargar(); }} />
      )}
      {precio && <PrecioModal producto={precio} onCerrar={() => setPrecio(null)} onConfirmar={cambiarPrecio} />}
    </section>
  );
}
