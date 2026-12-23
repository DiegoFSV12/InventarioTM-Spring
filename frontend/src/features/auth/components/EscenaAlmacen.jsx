/**
 * Escena isométrica animada del login: una caja grande que se arma por piezas,
 * una cinta transportadora que le lleva cajas, un láser que lee su etiqueta
 * y un operario en su consola. Solo SVG + CSS (clases escena__* en global.css).
 */

// Proyección isométrica: (x, y, z) del "mundo" → punto en pantalla.
const ORIGEN = { x: 400, y: 190 };
const COS = 0.866;
const SEN = 0.5;
const punto = (x, y, z = 0) => `${(ORIGEN.x + (x - y) * COS).toFixed(1)},${(ORIGEN.y + (x + y) * SEN - z).toFixed(1)}`;
const poligono = (...vertices) => vertices.map((v) => punto(...v)).join(" ");
const xy = (x, y, z = 0) => punto(x, y, z).split(",").map(Number);

/** Caras visibles de un prisma: superior, frontal (y máx., izquierda) y lateral (x máx., derecha). */
function prisma(x, y, z, ancho, fondo, alto) {
  return {
    arriba: poligono([x, y, z + alto], [x + ancho, y, z + alto], [x + ancho, y + fondo, z + alto], [x, y + fondo, z + alto]),
    frente: poligono([x, y + fondo, z], [x + ancho, y + fondo, z], [x + ancho, y + fondo, z + alto], [x, y + fondo, z + alto]),
    lado: poligono([x + ancho, y, z], [x + ancho, y + fondo, z], [x + ancho, y + fondo, z + alto], [x + ancho, y, z + alto]),
  };
}

function Prisma({ p, colores: [arriba, frente, lado], className, style }) {
  return (
    <g className={className} style={style}>
      <polygon points={p.frente} fill={frente} />
      <polygon points={p.lado} fill={lado} />
      <polygon points={p.arriba} fill={arriba} />
    </g>
  );
}

const AZUL = ["#8ea6ff", "#5b7cfa", "#3651d4"];
const AMBAR = ["#ffd29b", "#f4a259", "#d9853c"];
const CLARO = ["#ffffff", "#e3e8f6", "#c3cbe2"];

// Caja grande
const CAJA = { x: 0, y: 0, z: 0, ancho: 150, fondo: 110, alto: 130 };
const caja = prisma(CAJA.x, CAJA.y, CAJA.z, CAJA.ancho, CAJA.fondo, CAJA.alto);
const etiqueta = prisma(22, 110, 38, 76, 8, 50);
const barras = [28, 31, 36, 38, 43, 47, 49, 54, 58, 61, 66, 70, 72, 77, 81, 84, 88].map((x, i) => ({
  desde: xy(x, 118, 46), hasta: xy(x, 118, 80), grosor: i % 3 === 0 ? 2.6 : 1.3,
}));
const laser = { desde: xy(26, 119, 42), hasta: xy(26, 119, 84) };

// Cinta transportadora (corre en el eje y, hacia la caja)
const cinta = prisma(45, 125, 0, 60, 205, 10);
const rodillos = Array.from({ length: 12 }, (_, i) => 135 + i * 20).map((y) => ({ desde: xy(47, y, 10), hasta: xy(103, y, 10) }));
const riel = prisma(122, 150, 0, 26, 180, 6);

// Cajas que viajan sobre la cinta
const VIAJERAS = [
  { p: prisma(58, 292, 10, 34, 30, 26), colores: AMBAR, retraso: "0s" },
  { p: prisma(60, 294, 10, 30, 26, 32), colores: AZUL, retraso: "-2.3s" },
  { p: prisma(57, 292, 10, 36, 30, 22), colores: CLARO, retraso: "-4.6s" },
];

// Consola del operario
const consola = prisma(-12, 272, 0, 38, 42, 52);
const pantalla = poligono([-7, 277, 52], [21, 277, 52], [21, 309, 52], [-7, 309, 52]);
const centroPantalla = xy(7, 293, 52);

// Piso: cuadrícula isométrica que se desvanece hacia los bordes
const PISO = [
  ...Array.from({ length: 13 }, (_, i) => -260 + i * 50).map((y) => [xy(-260, y), xy(340, y)]),
  ...Array.from({ length: 13 }, (_, i) => -260 + i * 50).map((x) => [xy(x, -260), xy(x, 340)]),
];

// Rack del fondo (detrás de la consola)
const RACK = { x: -140, y: 60, ancho: 80, fondo: 90 };
const POSTE = ["#5a6a96", "#3c4a72", "#2f3b60"];
const TABLA = ["#7d8cb8", "#56658f", "#46557a"];
const NIVELES = [0, 50, 100, 146];
const CAJAS_RACK = [
  [{ y: 68, ancho: 50, alto: 30, colores: AMBAR }, { y: 108, ancho: 56, alto: 38, colores: AZUL }],
  [{ y: 70, ancho: 56, alto: 40, colores: CLARO }, { y: 112, ancho: 48, alto: 26, colores: AMBAR }],
  [{ y: 66, ancho: 52, alto: 34, colores: AZUL }, { y: 110, ancho: 54, alto: 30, colores: CLARO }],
];
const postes = [[RACK.x, RACK.y], [RACK.x + RACK.ancho - 6, RACK.y], [RACK.x, RACK.y + RACK.fondo - 6], [RACK.x + RACK.ancho - 6, RACK.y + RACK.fondo - 6]]
  .map(([x, y]) => prisma(x, y, 0, 6, 6, 150));

// Palé con cajas apiladas (delante, a la derecha)
const MADERA = ["#e0aa72", "#b77b45", "#9c6536"];
const pale = prisma(200, 150, 0, 70, 60, 8);
const CAJAS_PALE = [
  { p: prisma(204, 154, 8, 30, 26, 26), colores: AMBAR },
  { p: prisma(204, 182, 8, 30, 26, 26), colores: AZUL },
  { p: prisma(236, 154, 8, 30, 26, 26), colores: CLARO },
  { p: prisma(236, 182, 8, 30, 26, 26), colores: AMBAR },
  { p: prisma(214, 164, 34, 40, 36, 24), colores: AZUL },
];

// Cubos que flotan alrededor (posición en pantalla y tamaño)
const cubito = (lado) => prisma(0, 0, 0, lado, lado, lado);
const FLOTANTES = [
  { x: 540, y: 40, lado: 20, colores: AMBAR, retraso: "0s" },
  { x: 70, y: 430, lado: 16, colores: AZUL, retraso: "-1.5s" },
  { x: 330, y: 10, lado: 13, colores: CLARO, retraso: "-.8s" },
  { x: 590, y: 220, lado: 11, colores: AZUL, retraso: "-2.2s" },
];

export function EscenaAlmacen({ className = "" }) {
  return (
    <svg className={`escena ${className}`} viewBox="0 -40 620 560" role="img" aria-label="Almacén automatizado: una cinta transportadora lleva cajas mientras un operario supervisa desde su consola">
      <defs>
        <clipPath id="escena-cinta"><polygon points={cinta.arriba} /></clipPath>
        <radialGradient id="escena-desvanecer" cx="50%" cy="50%" r="50%">
          <stop offset=".35" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="escena-mascara-piso"><ellipse cx="330" cy="300" rx="320" ry="210" fill="url(#escena-desvanecer)" /></mask>
        <radialGradient id="escena-luz" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#6d8bff" stopOpacity=".35" />
          <stop offset="1" stopColor="#6d8bff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="380" cy="250" rx="230" ry="180" fill="url(#escena-luz)" />

      {/* Piso */}
      <g mask="url(#escena-mascara-piso)" stroke="#fff" strokeOpacity=".09" strokeWidth="1">
        {PISO.map(([a, b], i) => <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />)}
      </g>

      {/* Rack del fondo: postes traseros, niveles con sus cajas y postes delanteros */}
      <g className="escena__rack">
        <polygon points={poligono([RACK.x - 8, RACK.y - 8, 0], [RACK.x + RACK.ancho + 8, RACK.y - 8, 0], [RACK.x + RACK.ancho + 8, RACK.y + RACK.fondo + 8, 0], [RACK.x - 8, RACK.y + RACK.fondo + 8, 0])} fill="#070a26" opacity=".3" />
        {postes.slice(0, 3).map((p, i) => <Prisma key={i} p={p} colores={POSTE} />)}
        {NIVELES.map((z, n) => (
          <g key={z}>
            <Prisma p={prisma(RACK.x, RACK.y, z, RACK.ancho, RACK.fondo, 5)} colores={TABLA} />
            {CAJAS_RACK[n]?.map((c, i) => (
              <Prisma key={i} p={prisma(RACK.x + 10, c.y, z + 5, c.ancho, 34, c.alto)} colores={c.colores}
                className="escena__caja-rack" style={{ animationDelay: `${n * 0.6 + i * 0.3}s` }} />
            ))}
          </g>
        ))}
        <Prisma p={postes[3]} colores={POSTE} />
        <circle className="escena__led" cx={xy(-60, 150, 140)[0] + 4} cy={xy(-60, 150, 140)[1]} r="2.6" fill="#7dd3c0" />
      </g>

      {/* Plataformas y sombras */}
      <polygon points={poligono([-22, -22, 0], [172, -22, 0], [172, 132, 0], [-22, 132, 0])} fill="#fff" fillOpacity=".04" stroke="#fff" strokeOpacity=".22" strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points={poligono([4, 4, 0], [162, 4, 0], [162, 120, 0], [4, 120, 0])} fill="#070a26" opacity=".35" />

      {/* Caja grande: cada pieza llega desde su lado (--desde) */}
      <g className="escena__caja">
        <polygon className="escena__pieza" style={{ "--desde": "translate(-46px, 26px)", animationDelay: "0s" }} points={caja.frente} fill={AZUL[1]} />
        <polygon className="escena__pieza" style={{ "--desde": "translate(46px, 26px)", animationDelay: ".15s" }} points={caja.lado} fill={AZUL[2]} />
        <polygon className="escena__pieza" style={{ "--desde": "translate(0, -54px)", animationDelay: ".3s" }} points={caja.arriba} fill={AZUL[0]} />
        <polygon className="escena__pieza" style={{ "--desde": "translate(0, -70px)", animationDelay: ".55s" }}
          points={poligono([0, 48, 130], [150, 48, 130], [150, 62, 130], [0, 62, 130])} fill="#fff" fillOpacity=".35" />
        <g className="escena__pieza" style={{ "--desde": "translate(-70px, 40px)", animationDelay: ".75s" }}>
          <Prisma p={etiqueta} colores={CLARO} />
          {barras.map((b, i) => (
            <line key={i} x1={b.desde[0]} y1={b.desde[1]} x2={b.hasta[0]} y2={b.hasta[1]} stroke="#26305e" strokeWidth={b.grosor} />
          ))}
        </g>
        <line className="escena__laser" x1={laser.desde[0]} y1={laser.desde[1]} x2={laser.hasta[0]} y2={laser.hasta[1]} />
      </g>

      {/* Riel ámbar y cinta transportadora */}
      <polygon points={poligono([30, 116, 0], [160, 116, 0], [160, 342, 0], [30, 342, 0])} fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="1.5" strokeLinejoin="round" />
      <Prisma p={riel} colores={AMBAR} />
      <Prisma p={cinta} colores={CLARO} />
      <g clipPath="url(#escena-cinta)">
        <g className="escena__rodillos">
          {rodillos.map((r, i) => <line key={i} x1={r.desde[0]} y1={r.desde[1]} x2={r.hasta[0]} y2={r.hasta[1]} stroke="#c3cbe2" strokeWidth="1.6" />)}
        </g>
      </g>
      {VIAJERAS.map((v, i) => (
        <Prisma key={i} p={v.p} colores={v.colores} className="escena__viajera" style={{ animationDelay: v.retraso }} />
      ))}

      {/* Consola */}
      <path d={`M${xy(26, 300)[0]} ${xy(26, 300)[1]} L${xy(45, 300)[0]} ${xy(45, 300)[1]}`} stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
      <Prisma p={consola} colores={CLARO} />
      <polygon points={pantalla} fill="#f4a259" />
      <ellipse className="escena__pulso" cx={centroPantalla[0]} cy={centroPantalla[1]} rx="9" ry="5.2" fill="none" stroke="#fff" strokeWidth="2" />
      <ellipse cx={centroPantalla[0]} cy={centroPantalla[1]} rx="3.5" ry="2" fill="#fff" />

      {/* Operario */}
      <g className="escena__operario">
        <ellipse cx="92" cy="352" rx="22" ry="9" fill="#e8ecf7" opacity=".85" />
        <ellipse cx="92" cy="352" rx="28" ry="12" fill="none" stroke="#fff" strokeOpacity=".25" />
        <rect x="83" y="302" width="7" height="46" rx="3" fill="#3651d4" />
        <rect x="93" y="302" width="7" height="44" rx="3" fill="#4361ee" />
        <ellipse cx="86" cy="349" rx="6" ry="3" fill="#141d33" />
        <ellipse cx="97" cy="347" rx="6" ry="3" fill="#141d33" />
        <path d="M78 266c0-8 6-13 14-13s14 5 14 13v40H78z" fill="#f4f6fd" />
        <rect x="78" y="286" width="28" height="5" fill="#f4a259" />
        <path d="M80 268l-3 30" stroke="#e3e8f6" strokeWidth="6" strokeLinecap="round" />
        <g className="escena__brazo">
          <path d="M103 266l20 22" stroke="#f4f6fd" strokeWidth="6.5" strokeLinecap="round" />
          <circle cx="124" cy="289" r="3.6" fill="#f2c4a0" />
        </g>
        <circle cx="93" cy="242" r="10" fill="#f2c4a0" />
        <path d="M83 241c0-8 5-12 11-12 5 0 9 3 10 8-4-2-9-1-12 2-2-1-5 0-6 4z" fill="#1b1f3b" />
      </g>

      {/* Palé con cajas */}
      <polygon points={poligono([194, 144, 0], [276, 144, 0], [276, 216, 0], [194, 216, 0])} fill="#070a26" opacity=".3" />
      <Prisma p={pale} colores={MADERA} />
      {CAJAS_PALE.map((c, i) => <Prisma key={i} p={c.p} colores={c.colores} />)}

      {/* Cubos flotantes */}
      {FLOTANTES.map((f, i) => (
        <g key={i} transform={`translate(${f.x - ORIGEN.x} ${f.y - ORIGEN.y})`}>
          <Prisma p={cubito(f.lado)} colores={f.colores} className="escena__orbe" style={{ animationDelay: f.retraso }} />
        </g>
      ))}

      {/* Esferas flotantes */}
      <g className="escena__orbe">
        <circle cx="205" cy="232" r="11" fill="#4361ee" />
        <circle cx="201" cy="228" r="3.5" fill="#fff" opacity=".5" />
      </g>
      <ellipse className="escena__sombra-orbe" cx="205" cy="262" rx="8" ry="3" fill="#fff" opacity=".3" />
      <g className="escena__orbe" style={{ animationDelay: "-1.2s" }}>
        <circle cx="300" cy="420" r="13" fill="#f4a259" />
        <circle cx="295" cy="415" r="4" fill="#fff" opacity=".45" />
      </g>
      <ellipse className="escena__sombra-orbe" cx="300" cy="452" rx="9" ry="3.2" fill="#fff" opacity=".3" style={{ animationDelay: "-1.2s" }} />
      <g className="escena__orbe" style={{ animationDelay: "-.6s" }}>
        <circle cx="560" cy="318" r="5.5" fill="#ff5d73" />
      </g>
      <g fill="#fff" opacity=".4">
        <circle cx="520" cy="40" r="2.5" /><circle cx="140" cy="150" r="2" /><circle cx="575" cy="420" r="2" /><circle cx="40" cy="300" r="2" />
      </g>
    </svg>
  );
}
