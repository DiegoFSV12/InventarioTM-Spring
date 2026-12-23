import { useState } from "react";
import { Ban, CircleCheck, Pencil, Plus, Truck } from "lucide-react";
import { proveedoresApi } from "./proveedoresApi.js";
import { ACCIONES } from "../acciones/acciones.js";
import { useEjecutarProtegido } from "../acciones/AccionSensibleContext.jsx";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { useDebounce } from "../../shared/hooks/useDebounce.js";
import { useFormulario } from "../../shared/hooks/useFormulario.js";
import { Encabezado } from "../../shared/ui/Encabezado.jsx";
import { Exportar } from "../../shared/ui/Exportar.jsx";
import { Accion, Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { Cargando } from "../../shared/ui/Cargando.jsx";
import { Insignia } from "../../shared/ui/Insignia.jsx";
import { Modal } from "../../shared/ui/Modal.jsx";
import { Vacio } from "../../shared/ui/Vacio.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";

const COLUMNAS_PROVEEDORES = [
  { titulo: "Proveedor", valor: (p) => p.nombre },
  { titulo: "RUC", valor: (p) => p.ruc },
  { titulo: "Teléfono", valor: (p) => p.telefono },
  { titulo: "Correo", valor: (p) => p.email },
  { titulo: "Dirección", valor: (p) => p.direccion },
  { titulo: "Productos", valor: (p) => p._count.productos, tipo: "numero" },
  { titulo: "Estado", valor: (p) => (p.activo ? "Activo" : "Inactivo") },
];

export default function ProveedoresPage() {
  const [buscar, setBuscar] = useState("");
  const [estado, setEstado] = useState("activos");
  const termino = useDebounce(buscar);
  const { datos, cargando, error, recargar } = useCarga(() => proveedoresApi.listar({ buscar: termino, estado }), [termino, estado]);
  const [editando, setEditando] = useState(null);
  const ejecutar = useEjecutarProtegido();
  const toast = useToast();

  async function alternar(p) {
    await ejecutar(ACCIONES.PROVEEDOR_ESTADO, `${p.activo ? "Desactivar" : "Activar"} ${p.nombre}`, async (token) => {
      await proveedoresApi.cambiarEstado(p.id, !p.activo, token);
      toast(p.activo ? "Proveedor desactivado" : "Proveedor activado");
      recargar();
    }, { onError: (e) => toast(e.message, "error") });
  }

  return (
    <>
      <Encabezado icono={Truck} titulo="Proveedores" descripcion="Empresas que abastecen la tienda." />
      <section className="panel">
        <div className="barra-filtros">
          <Campo etiqueta="Buscar" placeholder="Nombre o RUC" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          <Campo etiqueta="Estado" tipo="select" value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="activos">Activos</option><option value="inactivos">Inactivos</option><option value="todos">Todos</option>
          </Campo>
          <div className="barra-filtros__acciones">
            <Exportar titulo="Proveedores" archivo="proveedores" columnas={COLUMNAS_PROVEEDORES} filtros={`estado ${estado}${termino ? `, "${termino}"` : ""}`}
              obtenerFilas={() => proveedoresApi.listar({ buscar: termino, estado })} />
            <Boton icono={Plus} onClick={() => setEditando({})}>Nuevo proveedor</Boton>
          </div>
        </div>
        {cargando && <Cargando />}
        {error && <p className="alerta alerta--error">{error}</p>}
        {datos && (datos.length === 0 ? <Vacio>No hay proveedores.</Vacio> : (
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead><tr><th>Proveedor</th><th>RUC</th><th>Contacto</th><th className="num">Productos</th><th>Estado</th><th /></tr></thead>
              <tbody>
                {datos.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.nombre}</strong>{p.direccion && <><br /><small className="texto-2">{p.direccion}</small></>}</td>
                    <td>{p.ruc ?? "—"}</td>
                    <td>{p.telefono ?? "—"}{p.email && <><br /><small className="texto-2">{p.email}</small></>}</td>
                    <td className="num">{p._count.productos}</td>
                    <td><Insignia tono={p.activo ? "exito" : "apagado"}>{p.activo ? "Activo" : "Inactivo"}</Insignia></td>
                    <td className="tabla__acciones">
                      <Accion icono={Pencil} onClick={() => setEditando(p)}>Editar</Accion>
                      <Accion icono={p.activo ? Ban : CircleCheck} tono={p.activo ? "peligro" : "normal"} onClick={() => alternar(p)}>{p.activo ? "Desactivar" : "Activar"}</Accion>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>
      {editando && <ProveedorModal proveedor={editando} onCerrar={() => setEditando(null)}
        onGuardado={() => { toast("Proveedor guardado"); setEditando(null); recargar(); }} />}
    </>
  );
}

function ProveedorModal({ proveedor, onCerrar, onGuardado }) {
  const editando = Boolean(proveedor.id);
  const f = useFormulario({
    nombre: proveedor.nombre ?? "", ruc: proveedor.ruc ?? "", telefono: proveedor.telefono ?? "",
    email: proveedor.email ?? "", direccion: proveedor.direccion ?? "",
  });

  function guardar(e) {
    e.preventDefault();
    f.enviar(async (v) => {
      await (editando ? proveedoresApi.actualizar(proveedor.id, v) : proveedoresApi.crear(v));
      onGuardado();
    });
  }

  return (
    <Modal abierto titulo={editando ? "Editar proveedor" : "Nuevo proveedor"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <Campo etiqueta="Razón social" value={f.valores.nombre} onChange={f.cambiar("nombre")} error={f.errorDe("nombre")} required autoFocus />
        <div className="fila">
          <Campo etiqueta="RUC" inputMode="numeric" maxLength={11} value={f.valores.ruc} onChange={f.cambiar("ruc")} error={f.errorDe("ruc")} />
          <Campo etiqueta="Teléfono" value={f.valores.telefono} onChange={f.cambiar("telefono")} error={f.errorDe("telefono")} />
        </div>
        <Campo etiqueta="Correo" type="email" value={f.valores.email} onChange={f.cambiar("email")} error={f.errorDe("email")} />
        <Campo etiqueta="Dirección" value={f.valores.direccion} onChange={f.cambiar("direccion")} error={f.errorDe("direccion")} />
        {f.errorGeneral && <p className="alerta alerta--error">{f.errorGeneral}</p>}
        <div className="fila fila--fin">
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" cargando={f.enviando}>Guardar</Boton>
        </div>
      </form>
    </Modal>
  );
}
