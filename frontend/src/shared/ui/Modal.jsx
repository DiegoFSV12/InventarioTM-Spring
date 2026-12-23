import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Ventana modal accesible basada en <dialog>. */
export function Modal({ abierto, titulo, onCerrar, children, ancho = 520, pie }) {
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog ref={ref} className="modal" style={{ "--ancho": `${ancho}px` }} onCancel={(e) => { e.preventDefault(); onCerrar?.(); }}>
      {abierto && (
        <>
          <header className="modal__cabecera">
            <h2>{titulo}</h2>
            {onCerrar && <button type="button" className="modal__cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={20} /></button>}
          </header>
          <div className="modal__cuerpo">{children}</div>
          {pie && <footer className="modal__pie">{pie}</footer>}
        </>
      )}
    </dialog>
  );
}
