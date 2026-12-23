import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { LogOut, Menu, ScanFace, UserRound } from "lucide-react";
import { MODULOS } from "../../app/modulos.js";
import { NOMBRE_TIENDA } from "../../app/config.js";
import { useAuth } from "../../features/auth/AuthContext.jsx";
import { useValidarSesionAlNavegar } from "../../features/auth/useValidarSesionAlNavegar.js";
import { AccionSensibleProvider } from "../../features/acciones/AccionSensibleContext.jsx";
import { Avatar } from "../ui/Avatar.jsx";
import { Cargando } from "../ui/Cargando.jsx";
import { LogoMarca } from "../ui/Logo.jsx";
import { cuboContorno, destello } from "../ui/decoracion.js";
import { Reloj } from "./Reloj.jsx";

const CLAVE_CONTRAIDA = "menu-contraido";
const esMovil = () => window.matchMedia("(max-width: 900px)").matches;

/**
 * Estructura de la app: menú lateral + barra superior + contenido.
 * Escritorio: el botón de menú contrae la barra lateral a solo iconos.
 * Móvil: el mismo botón abre el menú como panel deslizable.
 */
export function AppLayout() {
  const { usuario, tieneModulo, cerrarSesion } = useAuth();
  const visibles = MODULOS.filter((m) => tieneModulo(m.clave));
  const { pathname } = useLocation();
  const [contraida, setContraida] = useState(() => localStorage.getItem(CLAVE_CONTRAIDA) === "1");
  const [abiertaMovil, setAbiertaMovil] = useState(false);

  useEffect(() => setAbiertaMovil(false), [pathname]);
  useValidarSesionAlNavegar(pathname);

  function alternarMenu() {
    if (esMovil()) return setAbiertaMovil((a) => !a);
    setContraida((c) => {
      localStorage.setItem(CLAVE_CONTRAIDA, c ? "0" : "1");
      return !c;
    });
  }

  return (
    <AccionSensibleProvider>
      <div className={`app ${contraida ? "app--contraida" : ""} ${abiertaMovil ? "app--menu-abierto" : ""}`}>
        <aside className="lateral" aria-label="Menú principal">
          <FondoLateral />
          <div className="lateral__marca">
            <LogoMarca tamano={38} />
            <span>{NOMBRE_TIENDA}</span>
          </div>
          <p className="lateral__seccion">Menú</p>
          <nav className="lateral__nav">
            {visibles.map(({ clave, ruta, etiqueta, Icono }) => (
              <NavLink key={clave} to={ruta} end={ruta === "/"} title={etiqueta}>
                <Icono size={20} aria-hidden="true" /><span>{etiqueta}</span>
              </NavLink>
            ))}
          </nav>
          <p className="lateral__seccion">Cuenta</p>
          <nav className="lateral__nav">
            <NavLink to="/perfil" title="Mi perfil"><UserRound size={20} aria-hidden="true" /><span>Mi perfil</span></NavLink>
          </nav>
          <div className="lateral__pie">
            <ScanFace size={20} aria-hidden="true" />
            <span>Acceso protegido con reconocimiento facial</span>
          </div>
        </aside>
        <button type="button" className="app__velo" aria-label="Cerrar menú" onClick={() => setAbiertaMovil(false)} tabIndex={-1} />

        <div className="app__principal">
          <header className="superior">
            <button type="button" className="superior__boton" onClick={alternarMenu} aria-label="Mostrar u ocultar el menú">
              <Menu size={22} />
            </button>
            <p className="superior__saludo">
              Bienvenido al panel de <strong>{usuario.rol.nombre}</strong>
            </p>
            <div className="superior__derecha">
              <Reloj />
              <NavLink to="/perfil" className="superior__perfil" title="Mi perfil">
                <Avatar usuario={usuario} tamano={34} />
                <span>{usuario.nombres.split(" ")[0]}</span>
              </NavLink>
              <button type="button" className="superior__boton superior__salir" onClick={cerrarSesion} title="Cerrar sesión" aria-label="Cerrar sesión">
                <LogOut size={20} />
              </button>
            </div>
          </header>
          <main className="contenido">
            <Suspense fallback={<Cargando />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </AccionSensibleProvider>
  );
}

// Mismo lenguaje visual que el fondo del login: ondas, ruta punteada, cubos de contorno y destellos.
const CUBOS_LATERAL = [
  { x: 214, y: 150, s: 26, opacidad: 0.13 }, { x: 40, y: 430, s: 18, opacidad: 0.1 },
  { x: 200, y: 620, s: 32, opacidad: 0.12 }, { x: 60, y: 820, s: 22, opacidad: 0.1 },
];
const DESTELLOS_LATERAL = [[150, 300, 5], [228, 480, 4], [30, 620, 5], [180, 880, 4]];

function FondoLateral() {
  return (
    <svg className="lateral__fondo" viewBox="0 0 260 1000" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <g fill="none" stroke="#fff" strokeOpacity=".06" strokeWidth="1.5">
        <path d="M-10 250C60 210 130 290 270 230" />
        <path d="M-10 285C70 245 140 325 270 265" />
        <path d="M-10 760C80 720 150 800 270 740" />
        <circle cx="250" cy="1010" r="120" />
        <circle cx="250" cy="1010" r="170" />
      </g>
      <path className="login__ruta" d="M120 -20C40 160 220 280 150 460S40 700 110 1020" fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" />
      <circle cx="152" cy="452" r="4" fill="#7dd3c0" opacity=".7" />
      <g fill="none" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round">
        {CUBOS_LATERAL.map((c, i) => (
          <path key={i} className="login__cubo" style={{ animationDelay: `${-i * 1.5}s` }} strokeOpacity={c.opacidad} d={cuboContorno(c)} />
        ))}
      </g>
      <g fill="#fff">
        {DESTELLOS_LATERAL.map(([x, y, s], i) => (
          <path key={i} className="login__destello" style={{ animationDelay: `${-i * .9}s` }} d={destello(x, y, s)} />
        ))}
      </g>
    </svg>
  );
}
