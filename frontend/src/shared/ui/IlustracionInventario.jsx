/**
 * Ilustración de un almacén: estante con cajas, panel de control y escaneo facial.
 * SVG propio (sin imágenes externas): nítido en cualquier pantalla. Pensado para fondo oscuro.
 */
const AZUL = "#5b7cfa";
const AZUL_CLARO = "#a5b6fb";
const AMBAR = "#f4a259";
const CLARO = "#e8edfb";

function Caja({ x, y, w, h, color }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="3" fill={color} />
      <rect x={x} y={y} width={w} height={h * 0.18} rx="3" fill="#fff" opacity=".18" />
      <rect x={x + w / 2 - 5} y={y} width="10" height={h * 0.42} fill="#fff" opacity=".35" />
      <rect x={x + w - 22} y={y + h - 15} width="14" height="8" rx="1.5" fill="#fff" opacity=".75" />
    </g>
  );
}

const CAJAS = [
  // estante superior (base y=120)
  { x: 60, y: 72, w: 70, h: 48, color: AZUL }, { x: 136, y: 86, w: 52, h: 34, color: AMBAR }, { x: 194, y: 64, w: 66, h: 56, color: AZUL_CLARO },
  // estante medio (base y=210)
  { x: 58, y: 166, w: 56, h: 44, color: AMBAR }, { x: 120, y: 150, w: 80, h: 60, color: CLARO }, { x: 206, y: 172, w: 56, h: 38, color: AZUL },
  // estante inferior (base y=300)
  { x: 60, y: 248, w: 90, h: 52, color: AZUL_CLARO }, { x: 156, y: 262, w: 50, h: 38, color: AZUL }, { x: 212, y: 240, w: 50, h: 60, color: AMBAR },
  // cajas en el piso
  { x: 300, y: 290, w: 62, h: 48, color: AZUL }, { x: 368, y: 304, w: 44, h: 34, color: AMBAR }, { x: 312, y: 254, w: 44, h: 36, color: CLARO },
];

export function IlustracionInventario({ className }) {
  return (
    <svg className={className} viewBox="0 0 480 370" role="img" aria-label="Almacén con estantes, cajas y un panel de control">
      <ellipse cx="240" cy="340" rx="225" ry="16" fill="#000" opacity=".2" />

      {/* Estante */}
      <g fill="#46557a">
        <rect x="40" y="40" width="10" height="300" rx="2" />
        <rect x="270" y="40" width="10" height="300" rx="2" />
      </g>
      <g fill="#64749c">
        <rect x="34" y="120" width="252" height="9" rx="2" />
        <rect x="34" y="210" width="252" height="9" rx="2" />
        <rect x="34" y="300" width="252" height="9" rx="2" />
      </g>
      {CAJAS.map((c) => <Caja key={`${c.x}-${c.y}`} {...c} />)}

      {/* Panel de control con gráfico */}
      <g>
        <rect x="300" y="36" width="160" height="196" rx="14" fill="#fff" />
        <circle cx="318" cy="54" r="4" fill={AMBAR} />
        <circle cx="331" cy="54" r="4" fill={AZUL_CLARO} />
        <rect x="318" y="72" width="70" height="8" rx="4" fill="#c9d3f2" />
        <rect x="318" y="86" width="44" height="6" rx="3" fill="#e1e7f8" />
        <line x1="316" y1="206" x2="444" y2="206" stroke="#dbe2f5" strokeWidth="2" />
        <rect x="320" y="160" width="16" height="46" rx="3" fill={AZUL_CLARO} />
        <rect x="344" y="136" width="16" height="70" rx="3" fill={AZUL_CLARO} />
        <rect x="368" y="148" width="16" height="58" rx="3" fill={AZUL} />
        <rect x="392" y="114" width="16" height="92" rx="3" fill={AZUL} />
        <polyline points="328,150 352,126 376,138 400,104 424,90" fill="none" stroke={AMBAR} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="424" cy="90" r="5" fill={AMBAR} />
      </g>

      {/* Insignia de escaneo facial */}
      <g transform="translate(398 196)">
        <rect width="70" height="70" rx="16" fill="#1d2a4d" stroke={AZUL_CLARO} strokeWidth="2" />
        <g fill="none" stroke={AZUL_CLARO} strokeWidth="3.5" strokeLinecap="round">
          <path d="M14 24 V16 a2 2 0 0 1 2 -2 H24" />
          <path d="M46 14 H54 a2 2 0 0 1 2 2 V24" />
          <path d="M56 46 V54 a2 2 0 0 1 -2 2 H46" />
          <path d="M24 56 H16 a2 2 0 0 1 -2 -2 V46" />
        </g>
        <circle cx="35" cy="31" r="9" fill="none" stroke="#fff" strokeWidth="3" />
        <path d="M22 51 a13 11 0 0 1 26 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        <line x1="12" y1="36" x2="58" y2="36" stroke={AMBAR} strokeWidth="2.5" strokeLinecap="round" opacity=".9" />
      </g>

      {/* Destellos */}
      <g fill="#fff" opacity=".45">
        <circle cx="300" cy="14" r="3" />
        <circle cx="20" cy="90" r="2.5" />
        <circle cx="462" cy="22" r="2" />
        <circle cx="290" cy="262" r="2" />
      </g>
    </svg>
  );
}
