import { NOMBRE_TIENDA } from "../../app/config.js";
import { formatoFechaHora, moneda } from "./formato.js";

/**
 * Exportación de tablas a PDF y Excel. Las librerías se cargan solo al exportar.
 *
 * columnas: [{ titulo, valor: (fila) => dato, tipo?: "texto" | "numero" | "moneda" | "fecha" | "porcentaje", ancho? }]
 */

const AZUL = [67, 97, 238];
const ESPACIOS_FINOS = new RegExp("[\u202f\u2009]", "g");
const MARINO = [20, 29, 51];

const textoDe = (c, fila) => {
  const v = c.valor(fila);
  if (v === null || v === undefined || v === "") return "—";
  if (c.tipo === "moneda") return moneda(v);
  if (c.tipo === "fecha") return formatoFechaHora(v);
  if (c.tipo === "porcentaje") return `${Number(v).toFixed(1)} %`;
  return String(v);
};

const ahora = () => formatoFechaHora(new Date());
const nombreArchivo = (archivo) => `${archivo}-${new Date().toISOString().slice(0, 10)}`;

function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** El logo (favicon.svg) convertido a PNG para incrustarlo en el PDF. */
async function logoPng() {
  try {
    const img = new Image();
    img.src = "/favicon.svg";
    await img.decode();
    const lienzo = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
    lienzo.getContext("2d").drawImage(img, 0, 0, 128, 128);
    return lienzo.toDataURL("image/png");
  } catch {
    return null;
  }
}

export async function exportarPdf({ titulo, archivo, columnas, filas, filtros }) {
  const [{ jsPDF }, { default: autoTable }, logo] = await Promise.all([import("jspdf"), import("jspdf-autotable"), logoPng()]);
  const doc = new jsPDF({ orientation: columnas.length > 5 ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const ancho = doc.internal.pageSize.getWidth();

  // Cabecera de marca
  doc.setFillColor(...MARINO);
  doc.rect(0, 0, ancho, 26, "F");
  if (logo) doc.addImage(logo, "PNG", 12, 6, 14, 14);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(titulo, logo ? 30 : 12, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`${NOMBRE_TIENDA} · Inventario`, logo ? 30 : 12, 19);
  doc.text(`Generado: ${ahora()}`, ancho - 12, 13, { align: "right" });
  doc.text(`${filas.length} registro(s)`, ancho - 12, 19, { align: "right" });

  let y = 33;
  if (filtros) {
    doc.setTextColor(100, 112, 138);
    doc.text(`Filtros: ${filtros}`, 12, y);
    y += 5;
  }

  autoTable(doc, {
    startY: y,
    head: [columnas.map((c) => c.titulo)],
    // Las fuentes estándar del PDF no tienen espacios finos (U+202F/U+2009) que a veces usa Intl
    body: filas.map((f) => columnas.map((c) => textoDe(c, f).replace(ESPACIOS_FINOS, " "))),
    margin: { left: 12, right: 12 },
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: 2.4, textColor: [24, 33, 58], lineColor: [227, 231, 239], lineWidth: 0.1 },
    headStyles: { fillColor: AZUL, textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [247, 248, 252] },
    columnStyles: Object.fromEntries(columnas.map((c, i) => [i, ["numero", "moneda", "porcentaje"].includes(c.tipo) ? { halign: "right" } : {}])),
    didDrawPage: () => {
      const alto = doc.internal.pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(150, 158, 175);
      doc.text(`Página ${doc.getNumberOfPages()}`, ancho - 12, alto - 7, { align: "right" });
      doc.text(NOMBRE_TIENDA, 12, alto - 7);
    },
  });

  doc.save(`${nombreArchivo(archivo)}.pdf`);
}

const FORMATO_EXCEL = { moneda: '"S/" #,##0.00', numero: "#,##0", porcentaje: '0.0" %"', fecha: "dd/mm/yyyy hh:mm" };

export async function exportarExcel({ titulo, archivo, columnas, filas, filtros }) {
  const { default: ExcelJS } = await import("exceljs");
  const libro = new ExcelJS.Workbook();
  libro.creator = NOMBRE_TIENDA;
  const hoja = libro.addWorksheet(titulo.slice(0, 31), { views: [{ state: "frozen", ySplit: 4 }] });

  // Título, subtítulo y encabezados con los colores de la app
  hoja.mergeCells(1, 1, 1, columnas.length);
  Object.assign(hoja.getCell(1, 1), { value: titulo, font: { bold: true, size: 15, color: { argb: "FFFFFFFF" } } });
  hoja.getCell(1, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF141D33" } };
  hoja.getRow(1).height = 26;
  hoja.mergeCells(2, 1, 2, columnas.length);
  Object.assign(hoja.getCell(2, 1), {
    value: `${NOMBRE_TIENDA} · Generado: ${ahora()} · ${filas.length} registro(s)${filtros ? ` · Filtros: ${filtros}` : ""}`,
    font: { size: 9, color: { argb: "FF64708A" } },
  });

  const encabezado = hoja.getRow(4);
  columnas.forEach((c, i) => {
    const celda = encabezado.getCell(i + 1);
    celda.value = c.titulo;
    celda.font = { bold: true, color: { argb: "FFFFFFFF" } };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4361EE" } };
    celda.alignment = { vertical: "middle" };
  });
  encabezado.height = 20;

  filas.forEach((f, n) => {
    const fila = hoja.getRow(5 + n);
    columnas.forEach((c, i) => {
      const crudo = c.valor(f);
      const celda = fila.getCell(i + 1);
      if (crudo === null || crudo === undefined || crudo === "") celda.value = "";
      // Excel no maneja zonas horarias: se guarda la hora de Lima (UTC-5, sin horario de verano)
      else if (c.tipo === "fecha") celda.value = new Date(new Date(crudo).getTime() - 5 * 3600 * 1000);
      else if (["numero", "moneda", "porcentaje"].includes(c.tipo)) celda.value = Number(crudo);
      else celda.value = String(crudo);
      if (FORMATO_EXCEL[c.tipo]) celda.numFmt = FORMATO_EXCEL[c.tipo];
      if (n % 2) celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F8FC" } };
    });
  });

  hoja.columns.forEach((col, i) => {
    const c = columnas[i];
    col.width = c.ancho ?? Math.min(45, Math.max(c.titulo.length, ...filas.slice(0, 200).map((f) => textoDe(c, f).length)) + 3);
  });
  hoja.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + filas.length, column: columnas.length } };

  const buffer = await libro.xlsx.writeBuffer();
  descargar(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${nombreArchivo(archivo)}.xlsx`);
}

/** Trae todas las páginas de un listado paginado ({ items, paginas }). */
export async function todasLasPaginas(listar, filtros = {}) {
  const filas = [];
  for (let pagina = 1, paginas = 1; pagina <= paginas; pagina++) {
    const r = await listar({ ...filtros, pagina, porPagina: 100 });
    filas.push(...r.items);
    paginas = r.paginas;
  }
  return filas;
}
