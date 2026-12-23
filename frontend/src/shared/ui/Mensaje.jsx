import { SearchX } from "lucide-react";

export function Mensaje({ titulo, texto, icono: Icono = SearchX }) {
  return (
    <div className="mensaje">
      <span className="mensaje__icono"><Icono size={28} aria-hidden="true" /></span>
      <h2>{titulo}</h2>
      {texto && <p className="texto-2">{texto}</p>}
    </div>
  );
}
