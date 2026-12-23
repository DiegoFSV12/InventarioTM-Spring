import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Modal } from "../../shared/ui/Modal.jsx";
import { Boton } from "../../shared/ui/Boton.jsx";

/** Muestra UNA vez el correo y la contraseña generada para entregarlos al empleado. */
export function CredencialesModal({ credenciales, onCerrar }) {
  const [copiado, setCopiado] = useState(false);
  const texto = `Correo: ${credenciales.email}\nContraseña temporal: ${credenciales.password}`;

  async function copiar() {
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
  }

  return (
    <Modal abierto titulo="Credenciales de acceso" onCerrar={onCerrar} ancho={440}>
      <div className="pila">
        <p className="alerta alerta--aviso">Entrégalas al empleado ahora: la contraseña <strong>no se volverá a mostrar</strong>.</p>
        <dl className="credenciales">
          <div><dt>Correo</dt><dd>{credenciales.email}</dd></div>
          <div><dt>Contraseña temporal</dt><dd className="mono">{credenciales.password}</dd></div>
        </dl>
        <p className="texto-2">En su próximo ingreso deberá escanear su rostro y crear su propia contraseña.</p>
        <div className="fila fila--fin">
          <Boton variante="secundario" icono={copiado ? Check : Copy} onClick={copiar}>{copiado ? "Copiado" : "Copiar"}</Boton>
          <Boton onClick={onCerrar}>Listo</Boton>
        </div>
      </div>
    </Modal>
  );
}
