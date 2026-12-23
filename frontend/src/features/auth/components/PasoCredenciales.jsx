import { useState } from "react";
import { LogIn, ScanFace } from "lucide-react";
import { Boton } from "../../../shared/ui/Boton.jsx";
import { Campo } from "../../../shared/ui/Campo.jsx";
import { authApi } from "../authApi.js";

export function PasoCredenciales({ onAvanzar, onIngresarConRostro }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      await authApi.login(email.trim(), password);
      await onAvanzar();
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  }

  return (
    <div className="pila">
      <Boton variante="secundario" icono={ScanFace} onClick={onIngresarConRostro} className="boton--rostro">
        Ingresar con mi rostro
      </Boton>
      <div className="separador"><span>o con tu correo</span></div>
      <form className="pila" onSubmit={enviar}>
        <Campo etiqueta="Correo" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        <Campo etiqueta="Contraseña" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        {error && <p className="alerta alerta--error">{error}</p>}
        <Boton type="submit" icono={LogIn} cargando={enviando}>Ingresar</Boton>
      </form>
    </div>
  );
}
