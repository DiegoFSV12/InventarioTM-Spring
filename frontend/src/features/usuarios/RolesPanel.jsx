import { useState } from "react";
import { Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { rolesApi } from "./usuariosApi.js";
import { ACCIONES } from "../acciones/acciones.js";
import { useEjecutarProtegido } from "../acciones/AccionSensibleContext.jsx";
import { useFormulario } from "../../shared/hooks/useFormulario.js";
import { Modal } from "../../shared/ui/Modal.jsx";
import { Accion, Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { Insignia } from "../../shared/ui/Insignia.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";

export function RolesPanel({ roles, modulos, onCambio }) {
  const [editando, setEditando] = useState(null);
  const ejecutar = useEjecutarProtegido();
  const toast = useToast();
  const nombreModulo = Object.fromEntries(modulos.map((m) => [m.clave, m.nombre]));

  const eliminar = (r) => ejecutar(ACCIONES.ROL_ELIMINAR, `Eliminar rol ${r.nombre}`, async (token) => {
    await rolesApi.eliminar(r.id, token);
    toast("Rol eliminado");
    onCambio();
  }, { onError: (e) => toast(e.message, "error") });

  return (
    <section className="pila">
      <div className="barra-filtros">
        <p className="texto-2">Cada rol define a qué módulos accede. Los cambios se aplican al instante.</p>
        <Boton icono={Plus} onClick={() => setEditando({ modulos: ["dashboard"] })}>Nuevo rol</Boton>
      </div>
      <div className="tarjetas tarjetas--anchas">
        {roles.map((r) => (
          <article key={r.id} className="tarjeta rol">
            <header>
              <h3 className="rol__nombre"><ShieldCheck size={18} aria-hidden="true" />{r.nombre}</h3>
              {r.esSistema ? <Insignia>Sistema</Insignia> : !r.activo && <Insignia tono="apagado">Inactivo</Insignia>}
            </header>
            {r.descripcion && <p className="texto-2">{r.descripcion}</p>}
            <div className="chips">{r.modulos.map((m) => <span key={m} className="chip">{nombreModulo[m] ?? m}</span>)}</div>
            <footer>
              <small className="texto-2">{r.usuarios} usuario(s)</small>
              <span>
                <Accion icono={Pencil} onClick={() => setEditando(r)}>Editar</Accion>
                {!r.esSistema && r.usuarios === 0 && <Accion icono={Trash2} tono="peligro" onClick={() => eliminar(r)}>Eliminar</Accion>}
              </span>
            </footer>
          </article>
        ))}
      </div>
      {editando && <RolModal rol={editando} modulos={modulos} onCerrar={() => setEditando(null)}
        onGuardado={() => { toast("Rol guardado"); setEditando(null); onCambio(); }} />}
    </section>
  );
}

function RolModal({ rol, modulos, onCerrar, onGuardado }) {
  const editando = Boolean(rol.id);
  const f = useFormulario({ nombre: rol.nombre ?? "", descripcion: rol.descripcion ?? "", activo: rol.activo ?? true, modulos: rol.modulos ?? [] });
  const ejecutar = useEjecutarProtegido();
  const v = f.valores;

  const alternarModulo = (clave) => f.setValores({
    ...v, modulos: v.modulos.includes(clave) ? v.modulos.filter((m) => m !== clave) : [...v.modulos, clave],
  });

  function guardar(e) {
    e.preventDefault();
    f.enviar(async () => {
      const datos = { nombre: v.nombre, descripcion: v.descripcion, ...(!rol.esSistema && { modulos: v.modulos, ...(editando && { activo: v.activo }) }) };
      const r = await ejecutar(ACCIONES.ROL_GUARDAR, `${editando ? "Editar" : "Crear"} rol ${v.nombre}`,
        (token) => (editando ? rolesApi.actualizar(rol.id, datos, token) : rolesApi.crear(datos, token)));
      if (r) onGuardado();
    });
  }

  return (
    <Modal abierto titulo={editando ? `Rol: ${rol.nombre}` : "Nuevo rol"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <Campo etiqueta="Nombre" value={v.nombre} onChange={f.cambiar("nombre")} error={f.errorDe("nombre")} required autoFocus />
        <Campo etiqueta="Descripción" value={v.descripcion} onChange={f.cambiar("descripcion")} />
        <fieldset className="modulos" disabled={rol.esSistema}>
          <legend>Módulos con acceso</legend>
          {modulos.map((m) => (
            <label key={m.clave} className="casilla">
              <input type="checkbox" checked={rol.esSistema || v.modulos.includes(m.clave)} disabled={m.clave === "dashboard"}
                onChange={() => alternarModulo(m.clave)} />
              <span><strong>{m.nombre}</strong><br /><small className="texto-2">{m.descripcion}</small></span>
            </label>
          ))}
        </fieldset>
        {rol.esSistema && <p className="texto-2">El Administrador siempre tiene todos los módulos.</p>}
        {editando && !rol.esSistema && <label className="casilla"><input type="checkbox" checked={v.activo} onChange={f.cambiar("activo")} /> Rol activo</label>}
        {f.errorGeneral && <p className="alerta alerta--error">{f.errorGeneral}</p>}
        <div className="fila fila--fin">
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" cargando={f.enviando}>Guardar</Boton>
        </div>
      </form>
    </Modal>
  );
}
