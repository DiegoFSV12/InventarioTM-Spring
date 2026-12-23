import { usuariosApi } from "./usuariosApi.js";
import { ACCIONES } from "../acciones/acciones.js";
import { useEjecutarProtegido } from "../acciones/AccionSensibleContext.jsx";
import { useFormulario } from "../../shared/hooks/useFormulario.js";
import { Modal } from "../../shared/ui/Modal.jsx";
import { Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";

export function UsuarioFormModal({ usuario, roles, esUnoMismo, onCerrar, onGuardado }) {
  const editando = Boolean(usuario.id);
  const f = useFormulario({
    nombres: usuario.nombres ?? "", apellidos: usuario.apellidos ?? "", email: usuario.email ?? "",
    telefono: usuario.telefono ?? "", rolId: usuario.rol?.id ?? roles.find((r) => !r.esSistema)?.id ?? "",
    activo: usuario.activo ?? true,
  });
  const ejecutar = useEjecutarProtegido();
  const v = f.valores;

  function guardar(e) {
    e.preventDefault();
    f.enviar(async () => {
      const datos = { nombres: v.nombres, apellidos: v.apellidos, email: v.email, telefono: v.telefono };
      if (!esUnoMismo) Object.assign(datos, { rolId: Number(v.rolId), ...(editando && { activo: v.activo }) });
      // Crear no requiere rostro (solo genera credenciales); editar a alguien sí.
      const r = editando
        ? await ejecutar(ACCIONES.USUARIO_EDITAR, `Editar a ${usuario.nombres}`, (token) => usuariosApi.actualizar(usuario.id, datos, token))
        : await usuariosApi.crear(datos);
      if (r) onGuardado(r);
    });
  }

  return (
    <Modal abierto titulo={editando ? "Editar usuario" : "Nuevo empleado"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        <div className="fila">
          <Campo etiqueta="Nombres" value={v.nombres} onChange={f.cambiar("nombres")} error={f.errorDe("nombres")} required autoFocus />
          <Campo etiqueta="Apellidos" value={v.apellidos} onChange={f.cambiar("apellidos")} error={f.errorDe("apellidos")} required />
        </div>
        <Campo etiqueta="Correo (será su usuario)" type="email" value={v.email} onChange={f.cambiar("email")} error={f.errorDe("email")} required />
        <div className="fila">
          <Campo etiqueta="Teléfono" value={v.telefono} onChange={f.cambiar("telefono")} error={f.errorDe("telefono")} />
          <Campo etiqueta="Rol" tipo="select" value={v.rolId} onChange={f.cambiar("rolId")} disabled={esUnoMismo} required>
            {roles.filter((r) => r.activo).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
          </Campo>
        </div>
        {editando && !esUnoMismo && (
          <label className="casilla"><input type="checkbox" checked={v.activo} onChange={f.cambiar("activo")} /> Cuenta activa</label>
        )}
        {!editando && <p className="texto-2">Se generará una contraseña temporal. Al guardar se pedirá tu rostro.</p>}
        {f.errorGeneral && <p className="alerta alerta--error">{f.errorGeneral}</p>}
        <div className="fila fila--fin">
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" cargando={f.enviando}>{editando ? "Guardar" : "Crear cuenta"}</Boton>
        </div>
      </form>
    </Modal>
  );
}
