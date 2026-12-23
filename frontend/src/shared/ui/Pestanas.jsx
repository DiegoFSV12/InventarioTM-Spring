/** opciones: [{ valor, etiqueta, icono? }] (icono: componente de lucide-react). */
export function Pestanas({ opciones, valor, onCambio }) {
  return (
    <div className="pestanas" role="tablist">
      {opciones.map((o) => (
        <button key={o.valor} type="button" role="tab" aria-selected={valor === o.valor}
          className={valor === o.valor ? "activa" : ""} onClick={() => onCambio(o.valor)}>
          {o.icono && <o.icono size={16} aria-hidden="true" />}
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}
