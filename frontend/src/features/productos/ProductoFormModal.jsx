import { Modal } from "../../shared/ui/Modal.jsx";
import { Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { CampoImagen } from "../../shared/ui/CampoImagen.jsx";
import { useFormulario } from "../../shared/hooks/useFormulario.js";
import { productosApi } from "./productosApi.js";

const vacio = { sku: "", nombre: "", descripcion: "", categoriaId: "", proveedorId: "", precio: "", costo: "", stockMinimo: 5, stockInicial: 0, imagen: null };

/** Crear o editar un producto. Precio y stock no se editan aquí (precio: acción protegida; stock: kardex). */
export function ProductoFormModal({ producto, opciones, onCerrar, onGuardado }) {
  const editando = Boolean(producto?.id);
  const f = useFormulario(editando ? {
    ...vacio, ...producto, descripcion: producto.descripcion ?? "",
    categoriaId: producto.categoriaId ?? "", proveedorId: producto.proveedorId ?? "", imagen: producto.imagenUrl,
  } : vacio);
  const v = f.valores;

  function guardar(e) {
    e.preventDefault();
    f.enviar(async () => {
      const datos = {
        sku: v.sku, nombre: v.nombre, descripcion: v.descripcion,
        categoriaId: v.categoriaId ? Number(v.categoriaId) : null,
        proveedorId: v.proveedorId ? Number(v.proveedorId) : null,
        costo: Number(v.costo || 0), stockMinimo: Number(v.stockMinimo),
        ...(v.imagen !== producto?.imagenUrl && { imagen: v.imagen }),
      };
      const guardado = editando
        ? await productosApi.actualizar(producto.id, datos)
        : await productosApi.crear({ ...datos, precio: Number(v.precio), stockInicial: Number(v.stockInicial || 0) });
      onGuardado(guardado, editando);
    });
  }

  return (
    <Modal abierto titulo={editando ? "Editar producto" : "Nuevo producto"} onCerrar={onCerrar} ancho={640}>
      <form className="pila" onSubmit={guardar}>
        <div className="rejilla rejilla--sku">
          <Campo etiqueta="SKU" value={v.sku} onChange={f.cambiar("sku")} error={f.errorDe("sku")} required />
          <Campo etiqueta="Nombre" value={v.nombre} onChange={f.cambiar("nombre")} error={f.errorDe("nombre")} required />
        </div>
        <Campo etiqueta="Descripción" tipo="textarea" rows={2} value={v.descripcion} onChange={f.cambiar("descripcion")} />
        <div className="rejilla">
          <Campo etiqueta="Categoría" tipo="select" value={v.categoriaId} onChange={f.cambiar("categoriaId")}>
            <option value="">Sin categoría</option>
            {opciones?.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </Campo>
          <Campo etiqueta="Proveedor" tipo="select" value={v.proveedorId} onChange={f.cambiar("proveedorId")}>
            <option value="">Sin proveedor</option>
            {opciones?.proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </Campo>
          {!editando && <Campo etiqueta="Precio de venta (S/)" type="number" step="0.01" min="0" value={v.precio} onChange={f.cambiar("precio")} error={f.errorDe("precio")} required />}
          <Campo etiqueta="Costo (S/)" type="number" step="0.01" min="0" value={v.costo} onChange={f.cambiar("costo")} error={f.errorDe("costo")} />
          {!editando && <Campo etiqueta="Stock inicial" type="number" min="0" value={v.stockInicial} onChange={f.cambiar("stockInicial")} ayuda="Queda registrado en el kardex." />}
          <Campo etiqueta="Stock mínimo" type="number" min="0" value={v.stockMinimo} onChange={f.cambiar("stockMinimo")} error={f.errorDe("stockMinimo")} ayuda="Avisa cuando el stock baja de aquí." />
        </div>
        <CampoImagen valor={v.imagen} onCambio={f.cambiar("imagen")} />
        {editando && <p className="texto-2">El precio se cambia con «Precio» (pide tu rostro) y el stock desde Inventario.</p>}
        {f.errorGeneral && <p className="alerta alerta--error">{f.errorGeneral}</p>}
        <div className="fila fila--fin">
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" cargando={f.enviando}>Guardar</Boton>
        </div>
      </form>
    </Modal>
  );
}
