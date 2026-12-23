import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, LoaderCircle, Umbrella, Wine } from "lucide-react";

/**
 * Indicador de carga.
 * - Normal: discreto, dentro de una página.
 * - pantallaCompleta: la caja animada sobre el fondo de la app (arranque, sesión).
 */
export function Cargando({ pantallaCompleta = false, texto = "Cargando" }) {
  if (pantallaCompleta) return <CargandoCaja texto={texto} />;
  return (
    <div className="cargando" role="status">
      <span><LoaderCircle className="girando" size={20} aria-hidden="true" /> {texto}…</span>
    </div>
  );
}

// Solapas de la caja: cerradas y abiertas (mismo orden de vértices para poder animarlas).
const SOLAPA_IZQ = { cerrada: "16,29 32,20 40,24.5 24,33.5", abierta: "16,29 32,20 26,6 10,15" };
const SOLAPA_DER = { cerrada: "24,33.5 40,24.5 48,29 32,38", abierta: "40,24 56,15 48,29 32,38" };
const animarSolapa = (s) => (
  <animate attributeName="points" dur="2s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.3;.55;.85;1"
    keySplines=".4 0 .2 1;0 0 1 1;.4 0 .2 1;0 0 1 1" values={`${s.cerrada};${s.abierta};${s.abierta};${s.cerrada};${s.cerrada}`} />
);

/** Caja isométrica que abre y cierra sus solapas mientras rebota. */
export function CajaAnimada({ tamano = 76 }) {
  return (
    <svg className="caja-animada" width={tamano} height={tamano} viewBox="0 0 64 64" aria-hidden="true">
      <ellipse className="caja-animada__sombra" cx="32" cy="59" rx="15" ry="3" />
      <g className="caja-animada__cuerpo">
        <polygon points="16,29 32,20 48,29 32,38" fill="#2c3a8f" />
        <polygon points="16,29 32,38 32,56 16,47" fill="#c9d4ff" />
        <polygon points="48,29 32,38 32,56 48,47" fill="#f4a259" />
        <polygon points={SOLAPA_IZQ.cerrada} fill="#ffffff">{animarSolapa(SOLAPA_IZQ)}</polygon>
        <polygon points={SOLAPA_DER.cerrada} fill="#e3e9ff">{animarSolapa(SOLAPA_DER)}</polygon>
      </g>
    </svg>
  );
}

// Caja de carga vista de frente y un poco desde arriba: las solapas se abren, salta un cubo y se cierran.
// Mismo orden de vértices en cada estado para poder animarlos (bisagra primero).
const SOLAPA_CARGA_IZQ = { cerrada: "0,92 14,72 120,72 120,92", abierta: "0,92 14,72 -26,42 -46,64" };
const SOLAPA_CARGA_DER = { cerrada: "240,92 226,72 120,72 120,92", abierta: "240,92 226,72 266,42 286,64" };
const SOLAPA_CARGA_FONDO = { cerrada: "14,72 226,72 226,72 14,72", abierta: "14,72 226,72 214,40 26,40" };
const CICLO = { dur: "2.4s", repeatCount: "indefinite", calcMode: "spline", keyTimes: "0;.25;.6;.85;1", keySplines: ".4 0 .2 1;0 0 1 1;.4 0 .2 1;0 0 1 1" };
const animarSolapaCarga = (s) => <animate attributeName="points" {...CICLO} values={`${s.cerrada};${s.abierta};${s.abierta};${s.cerrada};${s.cerrada}`} />;

function TapaCaja() {
  return (
    <svg className="carga__tapa" viewBox="-50 0 340 92" aria-hidden="true">
      <polygon points={SOLAPA_CARGA_FONDO.cerrada} fill="#aebcf7">{animarSolapaCarga(SOLAPA_CARGA_FONDO)}</polygon>
      <polygon points="0,92 14,72 226,72 240,92" fill="#1b2063" />
      {/* Cubo que asoma y salta mientras la caja está abierta */}
      <g>
        <animateTransform attributeName="transform" type="translate" dur="2.4s" repeatCount="indefinite" calcMode="spline"
          keyTimes="0;.3;.43;.56;1" keySplines="0 0 1 1;.2 .7 .3 1;.6 0 .8 .3;0 0 1 1" values="0 0;0 0;0 -56;0 0;0 0" />
        <polygon points="120,80 140,91.5 120,103 100,91.5" fill="#ffffff" />
        <polygon points="100,91.5 120,103 120,126 100,114.5" fill="#c9d4ff" />
        <polygon points="140,91.5 120,103 120,126 140,114.5" fill="#f4a259" />
      </g>
      <polygon points={SOLAPA_CARGA_IZQ.cerrada} fill="#dfe5ff">{animarSolapaCarga(SOLAPA_CARGA_IZQ)}</polygon>
      <polygon points={SOLAPA_CARGA_DER.cerrada} fill="#c8d2ff">{animarSolapaCarga(SOLAPA_CARGA_DER)}</polygon>
    </svg>
  );
}

/**
 * Indicador de carga con forma de caja de envío: solapas que se abren, cinta de embalaje,
 * símbolos de manipulación y una etiqueta con el texto.
 * `superpuesto`: cubre toda la pantalla difuminando la página. Usa la capa superior del navegador
 * (popover) para quedar centrado y por encima de todo, incluso de las ventanas modales.
 */
export function CargandoCaja({ texto = "Cargando", superpuesto = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (superpuesto) ref.current?.showPopover?.();
  }, [superpuesto]);

  const contenido = (
    <div ref={ref} popover={superpuesto ? "manual" : undefined} className={`carga ${superpuesto ? "carga--superpuesta" : ""}`} role="status" aria-live="polite">
      <div className="carga__caja">
        <TapaCaja />
        <div className="carga__frente">
          <span className="carga__cinta" aria-hidden="true" />
          <span className="carga__simbolos" aria-hidden="true"><ArrowUp size={14} /><ArrowUp size={14} /></span>
          <span className="carga__simbolos carga__simbolos--der" aria-hidden="true"><Wine size={14} /><Umbrella size={14} /></span>
          <div className="carga__etiqueta">
            <strong>{texto}…</strong>
            <span className="carga__puntos" aria-hidden="true"><i /><i /><i /></span>
          </div>
        </div>
      </div>
    </div>
  );
  return superpuesto ? createPortal(contenido, document.body) : contenido;
}
