import { FileSpreadsheet, FileText } from "lucide-react";
import { cargaGlobal } from "../api/httpClient.js";
import { useToast } from "./Toasts.jsx";

/**
 * Botones "PDF" y "Excel" para descargar los datos de una tabla con sus filtros actuales.
 * obtenerFilas: async () => filas (todas, no solo la página visible). Ver shared/utils/exportar.js.
 */
export function Exportar({ titulo, archivo, columnas, obtenerFilas, filtros }) {
  const toast = useToast();

  async function exportar(formato) {
    const carga = cargaGlobal.iniciar(formato === "pdf" ? "Generando PDF" : "Generando Excel");
    try {
      const filas = await obtenerFilas();
      if (!filas.length) return toast("No hay datos para exportar con estos filtros", "error");
      const { exportarExcel, exportarPdf } = await import("../utils/exportar.js");
      await (formato === "pdf" ? exportarPdf : exportarExcel)({ titulo, archivo, columnas, filas, filtros });
      toast(formato === "pdf" ? "PDF descargado" : "Excel descargado");
    } catch (e) {
      toast(e.message || "No se pudo exportar", "error");
    } finally {
      cargaGlobal.terminar(carga);
    }
  }

  return (
    <div className="exportar" role="group" aria-label="Exportar">
      <button type="button" className="exportar__boton exportar__boton--pdf" onClick={() => exportar("pdf")} title="Descargar en PDF">
        <FileText size={17} aria-hidden="true" /> PDF
      </button>
      <button type="button" className="exportar__boton exportar__boton--excel" onClick={() => exportar("excel")} title="Descargar en Excel">
        <FileSpreadsheet size={17} aria-hidden="true" /> Excel
      </button>
    </div>
  );
}
