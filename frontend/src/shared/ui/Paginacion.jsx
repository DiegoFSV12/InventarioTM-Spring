import { ChevronLeft, ChevronRight } from "lucide-react";

export function Paginacion({ pagina, paginas, total, onCambio }) {
  if (paginas <= 1) return <p className="texto-2 paginacion">{total} registro(s)</p>;
  return (
    <div className="paginacion">
      <span className="texto-2">{total} registros · página {pagina} de {paginas}</span>
      <button type="button" className="paginacion__boton" disabled={pagina <= 1} onClick={() => onCambio(pagina - 1)} aria-label="Página anterior">
        <ChevronLeft size={18} />
      </button>
      <button type="button" className="paginacion__boton" disabled={pagina >= paginas} onClick={() => onCambio(pagina + 1)} aria-label="Página siguiente">
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
