import { useState } from "react";
import { History, Plus, ShoppingCart } from "lucide-react";
import { NuevaVenta } from "./NuevaVenta.jsx";
import { HistorialVentas } from "./HistorialVentas.jsx";
import { Encabezado } from "../../shared/ui/Encabezado.jsx";
import { Pestanas } from "../../shared/ui/Pestanas.jsx";

export default function VentasPage() {
  const [pestana, setPestana] = useState("nueva");
  return (
    <>
      <Encabezado icono={ShoppingCart} titulo="Ventas" descripcion="Registra ventas y consulta el historial." />
      <Pestanas valor={pestana} onCambio={setPestana} opciones={[{ valor: "nueva", etiqueta: "Nueva venta", icono: Plus }, { valor: "historial", etiqueta: "Historial", icono: History }]} />
      {pestana === "nueva" ? <NuevaVenta /> : <HistorialVentas />}
    </>
  );
}
