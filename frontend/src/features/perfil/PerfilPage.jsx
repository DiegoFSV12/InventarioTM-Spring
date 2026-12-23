import { http } from "../../shared/api/httpClient.js";
import { KeyRound, Save, UserRound } from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import { useFormulario } from "../../shared/hooks/useFormulario.js";
import { Encabezado } from "../../shared/ui/Encabezado.jsx";
import { Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { CampoImagen } from "../../shared/ui/CampoImagen.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";
import { formatoFecha } from "../../shared/utils/formato.js";

export default function PerfilPage() {
  const { usuario } = useAuth();
  return (
    <>
      <Encabezado icono={UserRound} titulo="Mi perfil" descripcion="Tus datos personales y tu contraseña." />
      <div className="columnas">
        <DatosPersonales usuario={usuario} />
        <div className="pila">
          <CambiarPassword />
          {!usuario.esAdmin && (
            <section className="panel">
              <h2>Rostro registrado</h2>
              <div className="usuario-celda">
                {usuario.rostro?.fotoUrl && <img className="foto-registro" src={usuario.rostro.fotoUrl} alt="Foto de registro facial" />}
                <p className="texto-2">
                  Registrado el {formatoFecha(usuario.rostro?.registradoEn)}. Es tu llave de acceso: solo el administrador puede restablecerlo.
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function DatosPersonales({ usuario }) {
  const { actualizarUsuario } = useAuth();
  const toast = useToast();
  const f = useFormulario({
    nombres: usuario.nombres, apellidos: usuario.apellidos, email: usuario.email,
    telefono: usuario.telefono ?? "", foto: usuario.fotoPerfilUrl, passwordActual: "",
  });
  const v = f.valores;
  const cambiaEmail = v.email.trim().toLowerCase() !== usuario.email;

  function guardar(e) {
    e.preventDefault();
    f.enviar(async () => {
      const datos = { nombres: v.nombres, apellidos: v.apellidos, telefono: v.telefono, email: v.email };
      if (v.foto !== usuario.fotoPerfilUrl) datos.foto = v.foto;
      if (cambiaEmail) datos.passwordActual = v.passwordActual;
      const actualizado = await http.patch("/perfil", datos);
      actualizarUsuario(actualizado);
      f.setValores({ ...v, foto: actualizado.fotoPerfilUrl, passwordActual: "" });
      toast("Perfil actualizado");
    });
  }

  return (
    <section className="panel">
      <h2>Datos personales</h2>
      <form className="pila" onSubmit={guardar}>
        <CampoImagen etiqueta="Foto de perfil" valor={v.foto} onCambio={f.cambiar("foto")} redonda recortar />
        <div className="fila">
          <Campo etiqueta="Nombres" value={v.nombres} onChange={f.cambiar("nombres")} error={f.errorDe("nombres")} required />
          <Campo etiqueta="Apellidos" value={v.apellidos} onChange={f.cambiar("apellidos")} error={f.errorDe("apellidos")} required />
        </div>
        <Campo etiqueta="Correo" type="email" value={v.email} onChange={f.cambiar("email")} error={f.errorDe("email")} required />
        {cambiaEmail && (
          <Campo etiqueta="Contraseña actual" type="password" value={v.passwordActual} onChange={f.cambiar("passwordActual")}
            ayuda="Necesaria para cambiar tu correo (es tu usuario de acceso)." required />
        )}
        <Campo etiqueta="Teléfono" value={v.telefono} onChange={f.cambiar("telefono")} error={f.errorDe("telefono")} />
        <p className="texto-2">Rol: <strong>{usuario.rol.nombre}</strong> (lo asigna el administrador).</p>
        {f.errorGeneral && <p className="alerta alerta--error">{f.errorGeneral}</p>}
        <div><Boton type="submit" icono={Save} cargando={f.enviando}>Guardar cambios</Boton></div>
      </form>
    </section>
  );
}

function CambiarPassword() {
  const toast = useToast();
  const f = useFormulario({ actual: "", nueva: "", confirmar: "" });
  const v = f.valores;

  function guardar(e) {
    e.preventDefault();
    if (v.nueva !== v.confirmar) return toast("Las contraseñas nuevas no coinciden.", "error");
    f.enviar(async () => {
      await http.put("/perfil/password", { actual: v.actual, nueva: v.nueva });
      f.setValores({ actual: "", nueva: "", confirmar: "" });
      toast("Contraseña actualizada");
    });
  }

  return (
    <section className="panel">
      <h2>Contraseña</h2>
      <form className="pila" onSubmit={guardar}>
        <Campo etiqueta="Contraseña actual" type="password" value={v.actual} onChange={f.cambiar("actual")} autoComplete="current-password" required />
        <Campo etiqueta="Nueva contraseña" type="password" value={v.nueva} onChange={f.cambiar("nueva")} error={f.errorDe("nueva")}
          ayuda="Mínimo 8 caracteres, con letras y números." autoComplete="new-password" required />
        <Campo etiqueta="Confirmar nueva contraseña" type="password" value={v.confirmar} onChange={f.cambiar("confirmar")} autoComplete="new-password" required />
        {f.errorGeneral && <p className="alerta alerta--error">{f.errorGeneral}</p>}
        <div><Boton type="submit" icono={KeyRound} cargando={f.enviando}>Cambiar contraseña</Boton></div>
      </form>
    </section>
  );
}
