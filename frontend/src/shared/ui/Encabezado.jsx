/** Título de página. `icono`: componente de lucide-react (normalmente el del módulo). */
export function Encabezado({ titulo, descripcion, acciones, icono: Icono }) {
  return (
    <header className="encabezado">
      <div className="encabezado__titulo">
        {Icono && <span className="encabezado__icono"><Icono size={22} aria-hidden="true" /></span>}
        <div>
          <h1>{titulo}</h1>
          {descripcion && <p className="texto-2">{descripcion}</p>}
        </div>
      </div>
      {acciones && <div className="encabezado__acciones">{acciones}</div>}
    </header>
  );
}
