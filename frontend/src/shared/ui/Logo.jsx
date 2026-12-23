import { NOMBRE_TIENDA } from "../../app/config.js";

/**
 * Marca de la app: una caja de inventario (cubo isométrico) dentro de un marco de escaneo facial.
 * Es la misma figura que public/favicon.svg.
 */
export function LogoMarca({ tamano = 40, className = "" }) {
  return (
    <svg className={`logo-marca ${className}`} width={tamano} height={tamano} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#4361ee" />
      <path d="M0 16A16 16 0 0 1 16 0h48v30C44 40 22 30 0 44Z" fill="#fff" opacity=".08" />
      <g fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round">
        <path d="M11 20v-6a3 3 0 0 1 3-3h6" />
        <path d="M44 11h6a3 3 0 0 1 3 3v6" />
        <path d="M53 44v6a3 3 0 0 1-3 3h-6" />
        <path d="M20 53h-6a3 3 0 0 1-3-3v-6" />
      </g>
      <path d="M32 17l14 8-14 8-14-8z" fill="#fff" />
      <path d="M18 25l14 8v16l-14-8z" fill="#c9d4ff" />
      <path d="M46 25l-14 8v16l14-8z" fill="#f4a259" />
      <path d="M25 21l14 8" stroke="#4361ee" strokeOpacity=".35" strokeWidth="2.5" />
    </svg>
  );
}

/** Marca + nombre de la tienda. */
export function Logo({ tamano = 40, subtitulo = "Inventario", className = "" }) {
  return (
    <span className={`logo ${className}`}>
      <LogoMarca tamano={tamano} />
      <span className="logo__texto">
        <strong>{NOMBRE_TIENDA}</strong>
        {subtitulo && <small>{subtitulo}</small>}
      </span>
    </span>
  );
}
