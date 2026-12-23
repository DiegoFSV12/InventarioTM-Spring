import { useState } from "react";
import { Lock, PackageMinus, PackagePlus, Save, SlidersHorizontal } from "lucide-react";
import { inventarioApi } from "./inventarioApi.js";
import { BuscadorProducto } from "./BuscadorProducto.jsx";
import { ACCIONES } from "../acciones/acciones.js";
import { useEjecutarProtegido } from "../acciones/AccionSensibleContext.jsx";
import { useFormulario } from "../../shared/hooks/useFormulario.js";
import { Pestanas } from "../../shared/ui/Pestanas.jsx";
import { Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";

const TIPOS = [
  { valor: "entrada", etiqueta: "Entrada (compra)", icono: PackagePlus },
  { valor: "merma", etiqueta: "Merma", icono: PackageMinus },
  { valor: "ajuste", etiqueta: "Ajuste por conteo", icono: SlidersHorizontal },
];
const vacio = { cantidad: "", stockContado: "", costoUnitario: "", nota: "" };

export function MovimientoForm({ onRegistrado }) {
  const [tipo, setTipo] = useState("entrada");
  const [producto, setProducto] = useState(null);
  const f = useFormulario(vacio);
  const ejecutar = useEjecutarProtegido();
  const toast = useToast();
  const v = f.valores;

  function terminar() {
    toast("Movimiento registrado");
    f.setValores(vacio);
    setProducto(null);
    onRegistrado();
  }

  function registrar(e) {
    e.preventDefault();
    if (!producto) return toast("Elige un producto.", "error");
    const base = { productoId: producto.id, nota: v.nota || undefined };
    f.enviar(async () => {
      if (tipo === "entrada") {
        await inventarioApi.entrada({ ...base, cantidad: Number(v.cantidad), costoUnitario: v.costoUnitario ? Number(v.costoUnitario) : undefined });
        return terminar();
      }
      const [accion, descripcion, llamar, datos] = tipo === "merma"
        ? [ACCIONES.INVENTARIO_MERMA, `Merma de ${producto.nombre}`, inventarioApi.merma, { ...base, cantidad: Number(v.cantidad) }]
        : [ACCIONES.INVENTARIO_AJUSTE, `Ajuste de ${producto.nombre}`, inventarioApi.ajuste, { ...base, stockContado: Number(v.stockContado) }];
      const hecho = await ejecutar(accion, descripcion, async (token) => { await llamar(datos, token); return true; });
      if (hecho) terminar();
    });
  }

  return (
    <section className="panel">
      <h2>Registrar movimiento</h2>
      <Pestanas opciones={TIPOS} valor={tipo} onCambio={(t) => { setTipo(t); f.setValores(vacio); }} />
      <form className="pila" onSubmit={registrar}>
        <BuscadorProducto buscarProductos={inventarioApi.productos} seleccionado={producto} onElegir={setProducto} />
        <div className="fila">
          {tipo === "ajuste" ? (
            <Campo etiqueta="Stock contado" type="number" min="0" value={v.stockContado} onChange={f.cambiar("stockContado")}
              error={f.errorDe("stockContado")} ayuda={producto ? `En sistema: ${producto.stock}` : undefined} required />
          ) : (
            <Campo etiqueta="Cantidad" type="number" min="1" value={v.cantidad} onChange={f.cambiar("cantidad")} error={f.errorDe("cantidad")} required />
          )}
          {tipo === "entrada" && (
            <Campo etiqueta="Costo unitario (S/)" type="number" step="0.01" min="0" value={v.costoUnitario} onChange={f.cambiar("costoUnitario")}
              ayuda="Opcional: actualiza el costo del producto." />
          )}
        </div>
        <Campo etiqueta={tipo === "merma" ? "Motivo de la merma" : "Nota"} value={v.nota} onChange={f.cambiar("nota")} error={f.errorDe("nota")}
          required={tipo === "merma"} placeholder={tipo === "merma" ? "Ej.: producto dañado" : "Opcional"} />
        {tipo !== "entrada" && (
          <p className="nota-segura"><Lock size={15} aria-hidden="true" />Esta acción se confirma con tu rostro.</p>
        )}
        {f.errorGeneral && <p className="alerta alerta--error">{f.errorGeneral}</p>}
        <Boton type="submit" icono={Save} cargando={f.enviando}>Registrar</Boton>
      </form>
    </section>
  );
}
