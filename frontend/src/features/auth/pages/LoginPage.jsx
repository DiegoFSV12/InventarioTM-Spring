import { useState } from "react";
import { Navigate } from "react-router";
import { useAuth } from "../AuthContext.jsx";
import { authApi } from "../authApi.js";
import { PasoCredenciales } from "../components/PasoCredenciales.jsx";
import { PasoLoginRostro } from "../components/PasoLoginRostro.jsx";
import { PasoRegistroInicial } from "../components/PasoRegistroInicial.jsx";
import { PasoRegistrarRostro } from "../components/PasoRegistrarRostro.jsx";
import { PasoCambiarPassword } from "../components/PasoCambiarPassword.jsx";
import { Cargando } from "../../../shared/ui/Cargando.jsx";
import { NOMBRE_TIENDA } from "../../../app/config.js";
import { ArrowUp, Umbrella, Wine } from "lucide-react";
import { EscenaAlmacen } from "../components/EscenaAlmacen.jsx";
import { Logo } from "../../../shared/ui/Logo.jsx";
import { CodigoBarras } from "../../../shared/ui/CodigoBarras.jsx";
import { cuboContorno, destello } from "../../../shared/ui/decoracion.js";

const PASOS = {
  "registro-inicial": { titulo: "Bienvenido", texto: "Crea la cuenta de administrador para empezar.", Componente: PasoRegistroInicial },
  credenciales: { titulo: "Iniciar sesión", texto: "Ingresa con tu rostro o con tu correo y contraseña.", Componente: PasoCredenciales },
  rostro: { titulo: "Ingresa con tu rostro", texto: "Mira a la cámara: te reconoceremos automáticamente.", Componente: PasoLoginRostro, conCamara: true },
  "registrar-rostro": { titulo: "Registra tu rostro", texto: "Es obligatorio en tu primer ingreso. Sigue las 5 indicaciones.", Componente: PasoRegistrarRostro, conCamara: true },
  "cambiar-password": { titulo: "Crea tu contraseña", texto: "Reemplaza la contraseña temporal que te entregaron.", Componente: PasoCambiarPassword },
};

/**
 * Las etapas de un ingreso en curso las decide el servidor (/auth/sesion).
 * Sin ingreso en curso, el usuario elige: rostro o correo y contraseña.
 */
export function LoginPage() {
  const { cargando, usuario, pendiente, requiereRegistroInicial, config, refrescar } = useAuth();
  const [conRostro, setConRostro] = useState(false);

  if (cargando) return <Cargando pantallaCompleta />;
  if (usuario) return <Navigate to="/" replace />;

  const etapa = requiereRegistroInicial ? "registro-inicial" : PASOS[pendiente?.etapa] ? pendiente.etapa : conRostro ? "rostro" : "credenciales";
  const { titulo, texto, Componente, conCamara } = PASOS[etapa];

  async function cancelar() {
    await authApi.cancelar().catch(() => {});
    setConRostro(false);
    await refrescar();
  }

  return (
    <main className="login">
      <FondoLogin />
      <section className="login__escena" aria-hidden="true">
        <EscenaAlmacen />
      </section>
      <section className="login__lado">
        <div className={`caja-login ${conCamara ? "caja-login--ancha" : ""}`}>
          <svg className="caja-login__solapas" viewBox="0 0 1000 44" preserveAspectRatio="none" aria-hidden="true">
            <polygon points="30,44 0,4 492,4 500,44" />
            <polygon points="500,44 508,4 1000,4 970,44" />
          </svg>
          <article className="caja-login__cuerpo">
            <aside className="caja-login__etiqueta">
              <Logo tamano={44} />
              <div className="caja-login__lema">
                <h2>Inventario inteligente</h2>
                <p>Stock, ventas y kardex con acceso por reconocimiento facial.</p>
              </div>
              <ul className="caja-login__simbolos" aria-label="Este lado arriba, frágil, mantener seco">
                <li title="Este lado arriba"><ArrowUp size={16} /><ArrowUp size={16} /></li>
                <li title="Frágil"><Wine size={18} /></li>
                <li title="Mantener seco"><Umbrella size={18} /></li>
              </ul>
              <CodigoBarras codigo={`INV-${new Date().getFullYear()}-000184`} />
              <small className="caja-login__pie">© {new Date().getFullYear()} {NOMBRE_TIENDA}</small>
            </aside>
            <span className="caja-login__cinta" aria-hidden="true" />
            <div className="caja-login__formulario">
              <div>
                <h1>{titulo}</h1>
                <p className="texto-2">{pendiente ? `${pendiente.nombres}, ${texto.charAt(0).toLowerCase()}${texto.slice(1)}` : texto}</p>
              </div>
              <Componente key={etapa} config={config} onAvanzar={refrescar} onIngresarConRostro={() => setConRostro(true)} />
              {pendiente && <button type="button" className="enlace" onClick={cancelar}>Usar otra cuenta</button>}
              {etapa === "rostro" && <button type="button" className="enlace" onClick={() => setConRostro(false)}>Usar correo y contraseña</button>}
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}

// Contornos de cubos isométricos y destellos que adornan el fondo
const CUBOS_FONDO = [
  { x: 110, y: 130, s: 38, opacidad: 0.14 }, { x: 720, y: 70, s: 24, opacidad: 0.12 }, { x: 1370, y: 230, s: 44, opacidad: 0.12 },
  { x: 650, y: 830, s: 30, opacidad: 0.12 }, { x: 1190, y: 845, s: 24, opacidad: 0.1 }, { x: 70, y: 720, s: 28, opacidad: 0.12 },
  { x: 560, y: 470, s: 16, opacidad: 0.1 },
];
const DESTELLOS = [[220, 300, 7], [600, 200, 5], [480, 700, 6], [1300, 120, 6], [1000, 60, 4], [140, 520, 5], [1400, 600, 5]];

/** Fondo decorativo: ondas, ruta punteada, cubos de contorno y destellos. */
function FondoLogin() {
  return (
    <svg className="login__fondo" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth="1.5">
        <path d="M0 130C260 60 520 190 820 120S1260 40 1440 100" />
        <path d="M0 170C300 110 560 230 860 160S1280 90 1440 150" />
        <path d="M0 760C320 690 640 820 980 740S1320 680 1440 720" />
        <circle cx="1380" cy="900" r="260" />
        <circle cx="1380" cy="900" r="340" />
      </g>
      <path className="login__ruta" d="M300 -20C200 200 460 320 360 520S220 800 280 940" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" />
      <circle cx="356" cy="430" r="6" fill="#7dd3c0" opacity=".8" />
      <g fill="none" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round">
        {CUBOS_FONDO.map((c, i) => (
          <path key={i} className="login__cubo" style={{ animationDelay: `${-i * 1.3}s` }} strokeOpacity={c.opacidad} d={cuboContorno(c)} />
        ))}
      </g>
      <g fill="#fff">
        {DESTELLOS.map(([x, y, s], i) => (
          <path key={i} className="login__destello" style={{ animationDelay: `${-i * .7}s` }}
            d={destello(x, y, s)} />
        ))}
      </g>
    </svg>
  );
}
