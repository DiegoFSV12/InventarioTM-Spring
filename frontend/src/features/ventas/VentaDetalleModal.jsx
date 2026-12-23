import { useState } from "react";
import { Ban } from "lucide-react";
import { ventasApi } from "./ventasApi.js";
import { ACCIONES } from "../acciones/acciones.js";
import { useEjecutarProtegido } from "../acciones/AccionSensibleContext.jsx";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { Modal } from "../../shared/ui/Modal.jsx";
import { Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { Cargando } from "../../shared/ui/Cargando.jsx";
import { Insignia } from "../../shared/ui/Insignia.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";
import { formatoFechaHora, moneda, nombreCompleto } from "../../shared/utils/formato.js";

export function VentaDetalleModal({ ventaId, puedeAnular, onCerrar, onAnulada }) {
  const { datos: v, cargando, error, recargar } = useCarga(() => ventasApi.obtener(ventaId), [ventaId]);
  const [motivo, setMotivo] = useState("");
  const [anulando, setAnulando] = useState(false);
  const ejecutar = useEjecutarProtegido();
  const toast = useToast();

  async function anular(e) {
    e.preventDefault();
    setAnulando(true);
    await ejecutar(ACCIONES.VENTA_ANULAR, `Anular venta #${ventaId}`, async (token) => {
      await ventasApi.anular(ventaId, motivo, token);
      toast("Venta anulada: el stock fue devuelto");
      recargar();
      onAnulada();
    }, { onError: (err) => toast(err.message, "error") });
    setAnulando(false);
  }

  return (
    <Modal abierto titulo={`Venta #${ventaId}`} onCerrar={onCerrar} ancho={560}>
      {cargando && <Cargando />}
      {error && <p className="alerta alerta--error">{error}</p>}
      {v && (
        <div className="pila">
          <p className="texto-2">
            {formatoFechaHora(v.creadoEn)} · {nombreCompleto(v.vendedor)} ·{" "}
            <Insignia tono={v.estado === "ANULADA" ? "error" : "exito"}>{v.estado === "ANULADA" ? "Anulada" : "Completada"}</Insignia>
          </p>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead><tr><th>Producto</th><th className="num">Cant.</th><th className="num">Precio</th><th className="num">Subtotal</th></tr></thead>
              <tbody>
                {v.detalles.map((d) => (
                  <tr key={d.id}><td>{d.producto.nombre}</td><td className="num">{d.cantidad}</td><td className="num">{moneda(d.precioUnitario)}</td><td className="num">{moneda(d.subtotal)}</td></tr>
                ))}
              </tbody>
              <tfoot><tr><th colSpan={3}>Total</th><th className="num">{moneda(v.total)}</th></tr></tfoot>
            </table>
          </div>
          {v.estado === "ANULADA" && (
            <p className="alerta alerta--error">Anulada por {nombreCompleto(v.anuladaPor)} el {formatoFechaHora(v.anuladaEn)}: {v.motivoAnulacion}</p>
          )}
          {puedeAnular && v.estado === "COMPLETADA" && (
            <form className="fila" onSubmit={anular}>
              <Campo etiqueta="Motivo de anulación" value={motivo} onChange={(e) => setMotivo(e.target.value)} required minLength={3} />
              <Boton type="submit" variante="peligro" icono={Ban} cargando={anulando}>Anular venta</Boton>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
