import { lazy } from "react";
import { Boxes, LayoutDashboard, Package, ScanFace, Settings, ShoppingCart, Truck, Users } from "lucide-react";

const MARCA_RECARGA = "recargado-por-version";

/**
 * Carga diferida de una página. Si falla porque se publicó una versión nueva
 * (los archivos cambian de nombre en cada despliegue), recarga UNA vez para traerla.
 */
const pagina = (importar) => lazy(() => importar()
  .then((m) => { sessionStorage.removeItem(MARCA_RECARGA); return m; })
  .catch((error) => {
    if (sessionStorage.getItem(MARCA_RECARGA)) throw error;
    sessionStorage.setItem(MARCA_RECARGA, "1");
    window.location.reload();
    return new Promise(() => {}); // espera la recarga
  }));

// Registro de módulos del frontend. La "clave" coincide con la tabla `modulos`
// del backend: el menú y las rutas aparecen solo si el rol tiene esa clave.
// Agregar un módulo = agregar una línea aquí (y su carpeta en features/).
export const MODULOS = [
  { clave: "dashboard", Icono: LayoutDashboard, ruta: "/", etiqueta: "Dashboard", Pagina: pagina(() => import("../features/dashboard/DashboardPage.jsx")) },
  { clave: "ventas", Icono: ShoppingCart, ruta: "/ventas", etiqueta: "Ventas", Pagina: pagina(() => import("../features/ventas/VentasPage.jsx")) },
  { clave: "productos", Icono: Package, ruta: "/productos", etiqueta: "Productos", Pagina: pagina(() => import("../features/productos/ProductosPage.jsx")) },
  { clave: "inventario", Icono: Boxes, ruta: "/inventario", etiqueta: "Inventario", Pagina: pagina(() => import("../features/inventario/InventarioPage.jsx")) },
  { clave: "proveedores", Icono: Truck, ruta: "/proveedores", etiqueta: "Proveedores", Pagina: pagina(() => import("../features/proveedores/ProveedoresPage.jsx")) },
  { clave: "usuarios", Icono: Users, ruta: "/usuarios", etiqueta: "Usuarios y roles", Pagina: pagina(() => import("../features/usuarios/UsuariosPage.jsx")) },
  { clave: "verificaciones", Icono: ScanFace, ruta: "/verificaciones", etiqueta: "Verificaciones", Pagina: pagina(() => import("../features/verificaciones/VerificacionesPage.jsx")) },
  { clave: "configuracion", Icono: Settings, ruta: "/configuracion", etiqueta: "Configuración", Pagina: pagina(() => import("../features/configuracion/ConfiguracionPage.jsx")) },
];

/** Páginas disponibles para todo usuario con sesión (no dependen del rol). */
export const PerfilPage = pagina(() => import("../features/perfil/PerfilPage.jsx"));
