import { Link } from "react-router";
import { Activity, ArrowRight, Boxes, CalendarRange, Package, PackageX, Percent, ScanFace, Timer, TrendingUp, Wallet } from "lucide-react";
import { NOMBRE_TIENDA } from "../../app/config.js";
import { IlustracionInventario } from "../../shared/ui/IlustracionInventario.jsx";
import { http } from "../../shared/api/httpClient.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { Cargando } from "../../shared/ui/Cargando.jsx";
import { Barras } from "../../shared/ui/Barras.jsx";
import { Insignia } from "../../shared/ui/Insignia.jsx";
import { moneda, porcentaje } from "../../shared/utils/formato.js";

/** Cada sección aparece solo si el rol tiene el módulo correspondiente (lo decide el backend). */
export default function DashboardPage() {
  const { usuario } = useAuth();
  const { datos, cargando, error } = useCarga(() => http.get("/dashboard"));

  return (
    <>
      <section className="bienvenida">
        <div className="bienvenida__texto">
          <p className="bienvenida__etiqueta">{NOMBRE_TIENDA} · {usuario.rol.nombre}</p>
          <h1>Hola, {usuario.nombres.split(" ")[0]}</h1>
          <p>Este es el resumen de hoy: ventas, stock y actividad del reconocimiento facial.</p>
        </div>
        <IlustracionInventario className="bienvenida__ilustracion" />
      </section>
      {cargando && <Cargando />}
      {error && <p className="alerta alerta--error">{error}</p>}
      {datos?.ventas && <SeccionVentas v={datos.ventas} />}
      {datos?.inventario && <SeccionInventario i={datos.inventario} />}
      {datos?.ia && <SeccionIA ia={datos.ia} />}
    </>
  );
}

/** Indicador con icono. tono: primario | exito | alerta | error | info */
const Tarjeta = ({ titulo, valor, nota, icono: Icono, tono = "primario" }) => (
  <article className="tarjeta tarjeta--indicador">
    <span className={`tarjeta__icono tono--${tono}`}><Icono size={22} aria-hidden="true" /></span>
    <div>
      <span className="texto-2">{titulo}</span>
      <strong>{valor}</strong>
      {nota && <small className="texto-2">{nota}</small>}
    </div>
  </article>
);

function SeccionVentas({ v }) {
  const semana = v.semana.reduce((s, d) => s + d.total, 0);
  return (
    <section className="pila">
      <h2>{v.soloPropias ? "Tus ventas" : "Ventas"}</h2>
      <div className="tarjetas">
        <Tarjeta titulo="Vendido hoy" valor={moneda(v.hoy.total)} nota={`${v.hoy.cantidad} venta(s)`} icono={Wallet} tono="exito" />
        <Tarjeta titulo="Últimos 7 días" valor={moneda(semana)} icono={CalendarRange} />
      </div>
      <section className="panel">
        <h3 className="panel__titulo"><TrendingUp size={18} aria-hidden="true" /> Ventas por día</h3>
        <Barras datos={v.semana.map((d) => ({ etiqueta: d.dia.slice(5), valores: [d.total] }))} formato={(n) => `S/ ${Math.round(n)}`} />
      </section>
    </section>
  );
}

function SeccionInventario({ i }) {
  return (
    <section className="pila">
      <h2>Inventario</h2>
      <div className="tarjetas">
        <Tarjeta titulo="Productos activos" valor={i.productos} icono={Package} />
        <Tarjeta titulo="Valor del inventario" valor={moneda(i.valorInventario)} nota="a precio de costo" icono={Boxes} tono="info" />
        <Tarjeta titulo="Con stock bajo" valor={i.conStockBajo} nota={`${i.agotados} agotado(s)`} icono={PackageX} tono={i.conStockBajo ? "alerta" : "exito"} />
        <Tarjeta titulo="Movimientos hoy" valor={i.movimientosHoy} nota="entradas, mermas y ajustes" icono={Activity} />
      </div>
      {i.stockBajo.length > 0 && (
        <section className="panel">
          <h3 className="panel__titulo"><PackageX size={18} aria-hidden="true" /> Reponer pronto</h3>
          <ul className="lista-simple">
            {i.stockBajo.map((p) => (
              <li key={p.id}>
                <span>{p.nombre} <small className="texto-2">{p.sku}</small></span>
                <Insignia tono={p.stock === 0 ? "error" : "alerta"}>{p.stock} / mín. {p.stockMinimo}</Insignia>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}

function SeccionIA({ ia }) {
  return (
    <section className="pila">
      <h2>Reconocimiento facial <small className="texto-2">últimos 30 días</small></h2>
      <div className="tarjetas">
        <Tarjeta titulo="Verificaciones" valor={ia.total} icono={ScanFace} />
        <Tarjeta titulo="Tasa de aprobación" valor={porcentaje(ia.total ? (ia.aprobadas / ia.total) * 100 : 0)} icono={Percent} tono="exito" />
        <Tarjeta titulo="Similitud media" valor={porcentaje(ia.similitudAprobadas)} nota="en intentos aprobados" icono={Activity} tono="info" />
        <Tarjeta titulo="Tiempo promedio" valor={`${(ia.tiempoPromedioMs / 1000).toFixed(1)} s`} icono={Timer} tono="alerta" />
      </div>
      <Link to="/verificaciones" className="enlace enlace--icono">Ver detalle de verificaciones <ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
  );
}
