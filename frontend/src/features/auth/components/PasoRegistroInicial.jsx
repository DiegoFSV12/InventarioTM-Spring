import { useState } from "react";
import { Boton } from "../../../shared/ui/Boton.jsx";
import { Campo } from "../../../shared/ui/Campo.jsx";
import { authApi } from "../authApi.js";

/** Primera cuenta del sistema (Administrador). Luego se registra su rostro. */
export function PasoRegistroInicial({ onAvanzar }) {
  const [f, setF] = useState({ nombres: "", apellidos: "", email: "", password: "", confirmar: "" });
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const cambiar = (campo) => (e) => setF({ ...f, [campo]: e.target.value });

  async function enviar(e) {
    e.preventDefault();
    if (f.password !== f.confirmar) return setError({ message: "Las contraseñas no coinciden." });
    setError(null);
    setEnviando(true);
    try {
      const { confirmar: _, ...datos } = f;
      await authApi.registroInicial(datos);
      await onAvanzar();
    } catch (err) {
      setError(err);
      setEnviando(false);
    }
  }

  return (
    <form className="pila" onSubmit={enviar}>
      <div className="fila">
        <Campo etiqueta="Nombres" value={f.nombres} onChange={cambiar("nombres")} error={error?.campo?.("nombres")} required autoFocus />
        <Campo etiqueta="Apellidos" value={f.apellidos} onChange={cambiar("apellidos")} error={error?.campo?.("apellidos")} required />
      </div>
      <Campo etiqueta="Correo" type="email" value={f.email} onChange={cambiar("email")} error={error?.campo?.("email")} autoComplete="username" required />
      <Campo etiqueta="Contraseña" type="password" value={f.password} onChange={cambiar("password")} error={error?.campo?.("password")}
        ayuda="Mínimo 8 caracteres, con letras y números." autoComplete="new-password" required />
      <Campo etiqueta="Confirmar contraseña" type="password" value={f.confirmar} onChange={cambiar("confirmar")} autoComplete="new-password" required />
      {error && !error.detalles && <p className="alerta alerta--error">{error.message}</p>}
      <Boton type="submit" cargando={enviando}>Crear cuenta de administrador</Boton>
    </form>
  );
}
