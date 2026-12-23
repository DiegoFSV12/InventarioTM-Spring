import { useState } from "react";
import { Boton } from "../../../shared/ui/Boton.jsx";
import { Campo } from "../../../shared/ui/Campo.jsx";
import { authApi } from "../authApi.js";

/** La contraseña generada por el admin debe reemplazarse en el primer ingreso. */
export function PasoCambiarPassword({ onAvanzar }) {
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    if (nueva !== confirmar) return setError({ message: "Las contraseñas no coinciden." });
    setError(null);
    setEnviando(true);
    try {
      await authApi.cambiarPassword(nueva);
      await onAvanzar();
    } catch (err) {
      setError(err);
      setEnviando(false);
    }
  }

  return (
    <form className="pila" onSubmit={enviar}>
      <Campo etiqueta="Nueva contraseña" type="password" value={nueva} onChange={(e) => setNueva(e.target.value)}
        error={error?.campo?.("nueva")} ayuda="Mínimo 8 caracteres, con letras y números." autoComplete="new-password" required autoFocus />
      <Campo etiqueta="Confirmar contraseña" type="password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} autoComplete="new-password" required />
      {error && !error.detalles && <p className="alerta alerta--error">{error.message}</p>}
      <Boton type="submit" cargando={enviando}>Guardar y entrar</Boton>
    </form>
  );
}
