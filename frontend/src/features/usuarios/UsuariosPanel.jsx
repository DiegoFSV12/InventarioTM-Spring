import { useState } from "react";
import { KeyRound, LockOpen, Pencil, UserPlus } from "lucide-react";
import { usuariosApi } from "./usuariosApi.js";
import { UsuarioFormModal } from "./UsuarioFormModal.jsx";
import { CredencialesModal } from "./CredencialesModal.jsx";
import { ACCIONES } from "../acciones/acciones.js";
import { useEjecutarProtegido } from "../acciones/AccionSensibleContext.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { Avatar } from "../../shared/ui/Avatar.jsx";
import { Accion, Boton } from "../../shared/ui/Boton.jsx";
import { Cargando } from "../../shared/ui/Cargando.jsx";
import { Exportar } from "../../shared/ui/Exportar.jsx";
import { Insignia } from "../../shared/ui/Insignia.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";

const COLUMNAS_USUARIOS = [
  { titulo: "Nombre", valor: (u) => u.nombreCompleto },
  { titulo: "Correo", valor: (u) => u.email },
  { titulo: "Teléfono", valor: (u) => u.telefono },
  { titulo: "Rol", valor: (u) => u.rol.nombre },
  { titulo: "Estado", valor: (u) => (u.bloqueadoHasta ? "Bloqueado" : u.activo ? "Activo" : "Inactivo") },
  { titulo: "Primer ingreso pendiente", valor: (u) => (u.debeCambiarPassword ? "Sí" : "No") },
];

export function UsuariosPanel({ roles }) {
  const { usuario: yo } = useAuth();
  const { datos: usuarios, cargando, error, recargar } = useCarga(() => usuariosApi.listar());
  const [editando, setEditando] = useState(null);
  const [credenciales, setCredenciales] = useState(null);
  const ejecutar = useEjecutarProtegido();
  const toast = useToast();
  const avisarError = { onError: (e) => toast(e.message, "error") };

  // Nueva contraseña temporal + rostro borrado: el usuario vuelve a escanearlo al ingresar.
  const restablecer = (u) => ejecutar(ACCIONES.USUARIO_RESTABLECER, `Restablecer contraseña de ${u.nombres}`, async (token) => {
    setCredenciales(await usuariosApi.restablecerAcceso(u.id, token));
    recargar();
  }, avisarError);

  async function desbloquear(u) {
    try {
      await usuariosApi.desbloquear(u.id);
      toast("Usuario desbloqueado");
      recargar();
    } catch (e) {
      toast(e.message, "error");
    }
  }

  return (
    <section className="panel">
      <div className="barra-filtros">
        <p className="texto-2">Cuentas de los empleados. El correo es su usuario de acceso.</p>
        <div className="barra-filtros__acciones">
          <Exportar titulo="Usuarios" archivo="usuarios" columnas={COLUMNAS_USUARIOS} obtenerFilas={() => usuariosApi.listar()} />
          <Boton icono={UserPlus} onClick={() => setEditando({})}>Nuevo empleado</Boton>
        </div>
      </div>
      {cargando && <Cargando />}
      {error && <p className="alerta alerta--error">{error}</p>}
      {usuarios && (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="usuario-celda">
                      <Avatar usuario={u} tamano={36} />
                      <span><strong>{u.nombreCompleto}</strong><br /><small className="texto-2">{u.email}</small></span>
                    </div>
                  </td>
                  <td>{u.rol.nombre}</td>
                  <td>
                    {u.bloqueadoHasta ? <Insignia tono="error">Bloqueado</Insignia>
                      : u.activo ? <Insignia tono="exito">Activo</Insignia> : <Insignia tono="apagado">Inactivo</Insignia>}
                    {u.debeCambiarPassword && <><br /><small className="texto-2">Primer ingreso pendiente</small></>}
                  </td>
                  <td className="tabla__acciones">
                    <Accion icono={Pencil} onClick={() => setEditando(u)}>Editar</Accion>
                    {u.id !== yo.id && <Accion icono={KeyRound} onClick={() => restablecer(u)}>Restablecer contraseña</Accion>}
                    {u.bloqueadoHasta && <Accion icono={LockOpen} onClick={() => desbloquear(u)}>Desbloquear</Accion>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editando && (
        <UsuarioFormModal usuario={editando} roles={roles} esUnoMismo={editando.id === yo.id} onCerrar={() => setEditando(null)}
          onGuardado={(r) => {
            setEditando(null);
            if (r.credenciales) setCredenciales(r.credenciales); else toast("Usuario actualizado");
            recargar();
          }} />
      )}
      {credenciales && <CredencialesModal credenciales={credenciales} onCerrar={() => setCredenciales(null)} />}
    </section>
  );
}
