import { useState } from "react";
import { Modal } from "../../shared/ui/Modal.jsx";
import { Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { moneda } from "../../shared/utils/formato.js";

export function PrecioModal({ producto, onCerrar, onConfirmar }) {
  const [precio, setPrecio] = useState(String(producto.precio));
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    await onConfirmar(Number(precio));
    setEnviando(false);
  }

  return (
    <Modal abierto titulo={`Precio de ${producto.nombre}`} onCerrar={onCerrar} ancho={420}>
      <form className="pila" onSubmit={enviar}>
        <p className="texto-2">Precio actual: <strong>{moneda(producto.precio)}</strong>. Al guardar se pedirá tu rostro.</p>
        <Campo etiqueta="Nuevo precio (S/)" type="number" step="0.01" min="0" value={precio} onChange={(e) => setPrecio(e.target.value)} required autoFocus />
        <div className="fila fila--fin">
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" cargando={enviando}>Guardar precio</Boton>
        </div>
      </form>
    </Modal>
  );
}
