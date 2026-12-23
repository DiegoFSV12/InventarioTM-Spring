import { useState } from "react";
import { ScanFace } from "lucide-react";
import { http, query } from "../../shared/api/httpClient.js";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { Encabezado } from "../../shared/ui/Encabezado.jsx";
import { todasLasPaginas } from "../../shared/utils/exportar.js";
import { Exportar } from "../../shared/ui/Exportar.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { Cargando } from "../../shared/ui/Cargando.jsx";
import { Insignia } from "../../shared/ui/Insignia.jsx";
import { Paginacion } from "../../shared/ui/Paginacion.jsx";
import { Vacio } from "../../shared/ui/Vacio.jsx";
import { Barras } from "../../shared/ui/Barras.jsx";
import { formatoFechaHora, nombreCompleto, porcentaje } from "../../shared/utils/formato.js";

const api = {
  listar: (f) => http.get(`/verificaciones${query(f)}`),
  metricas: (dias) => http.get(`/verificaciones/metricas?dias=${dias}`),
};

const COLUMNAS_VERIFICACIONES = [
  { titulo: "Fecha", valor: (v) => v.creadoEn, tipo: "fecha" },
  { titulo: "Usuario", valor: (v) => nombreCompleto(v.usuario) },
  { titulo: "Correo", valor: (v) => v.usuario.email },
  { titulo: "Tipo", valor: (v) => (v.tipo === "LOGIN" ? "Inicio de sesión" : "Acción sensible") },
  { titulo: "Acción", valor: (v) => v.accion },
  { titulo: "Resultado", valor: (v) => (v.aprobado ? "Aprobado" : "Rechazado") },
  { titulo: "Similitud", valor: (v) => v.similitud, tipo: "porcentaje" },
  { titulo: "Umbral", valor: (v) => v.umbral, tipo: "porcentaje" },
  { titulo: "Calidad", valor: (v) => v.calidad, tipo: "porcentaje" },
  { titulo: "Tiempo (s)", valor: (v) => (v.tiempoMs != null ? Number((v.tiempoMs / 1000).toFixed(1)) : null), tipo: "numero" },
];

export default function VerificacionesPage() {
  const [dias, setDias] = useState(30);
  const [filtros, setFiltros] = useState({ tipo: "", aprobado: "", pagina: 1 });
  const metricas = useCarga(() => api.metricas(dias), [dias]);
  const lista = useCarga(() => api.listar(filtros), [filtros.tipo, filtros.aprobado, filtros.pagina]);
  const filtrar = (campo) => (e) => setFiltros({ ...filtros, [campo]: e.target.value, pagina: 1 });
  const m = metricas.datos;

  return (
    <>
      <Encabezado icono={ScanFace} titulo="Verificaciones faciales" descripcion="Desempeño del reconocimiento facial y registro de cada intento."
        acciones={(
          <Campo etiqueta="Periodo" tipo="select" value={dias} onChange={(e) => setDias(Number(e.target.value))}>
            <option value={7}>7 días</option><option value={30}>30 días</option><option value={90}>90 días</option>
          </Campo>
        )} />
      {metricas.cargando && <Cargando />}
      {m && (
        <>
          <div className="tarjetas">
            <Metrica titulo="Intentos" valor={m.total} />
            <Metrica titulo="Tasa de aprobación" valor={porcentaje(m.total ? (m.aprobadas / m.total) * 100 : 0)} />
            <Metrica titulo="Similitud media (aprobados)" valor={porcentaje(m.similitudAprobadas)} />
            <Metrica titulo="Similitud media (rechazados)" valor={porcentaje(m.similitudRechazadas)} />
            <Metrica titulo="Tiempo promedio" valor={`${(m.tiempoPromedioMs / 1000).toFixed(1)} s`} />
            <Metrica titulo="Calidad promedio" valor={porcentaje(m.calidadPromedio, 0)} />
          </div>
          {m.porDia.length > 0 && (
            <section className="panel">
              <h2>Intentos por día</h2>
              <Barras datos={m.porDia.map((d) => ({ etiqueta: d.dia.slice(5), valores: [d.aprobadas, d.rechazadas] }))}
                series={["Aprobados", "Rechazados"]} />
            </section>
          )}
        </>
      )}
      <section className="panel">
        <div className="barra-filtros">
          <h2>Registro</h2>
          <Campo etiqueta="Tipo" tipo="select" value={filtros.tipo} onChange={filtrar("tipo")}>
            <option value="">Todos</option><option value="LOGIN">Inicio de sesión</option><option value="ACCION_SENSIBLE">Acción sensible</option>
          </Campo>
          <Campo etiqueta="Resultado" tipo="select" value={filtros.aprobado} onChange={filtrar("aprobado")}>
            <option value="">Todos</option><option value="true">Aprobados</option><option value="false">Rechazados</option>
          </Campo>
          <div className="barra-filtros__acciones">
            <Exportar titulo="Verificaciones faciales" archivo="verificaciones" columnas={COLUMNAS_VERIFICACIONES}
              obtenerFilas={() => todasLasPaginas(api.listar, { tipo: filtros.tipo, aprobado: filtros.aprobado })} />
          </div>
        </div>
        {lista.cargando && <Cargando />}
        {lista.datos && (lista.datos.items.length === 0 ? <Vacio>Aún no hay verificaciones.</Vacio> : (
          <>
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead><tr><th>Fecha</th><th>Usuario</th><th>Tipo</th><th>Resultado</th><th className="num">Similitud</th><th className="num">Calidad</th><th className="num">Tiempo</th></tr></thead>
                <tbody>
                  {lista.datos.items.map((v) => (
                    <tr key={v.id}>
                      <td>{formatoFechaHora(v.creadoEn)}</td>
                      <td>{nombreCompleto(v.usuario)}<br /><small className="texto-2">{v.usuario.email}</small></td>
                      <td>{v.tipo === "LOGIN" ? "Inicio de sesión" : <>Acción<br /><small className="texto-2">{v.accion}</small></>}</td>
                      <td><Insignia tono={v.aprobado ? "exito" : "error"}>{v.aprobado ? "Aprobado" : "Rechazado"}</Insignia></td>
                      <td className="num">{porcentaje(v.similitud)}<br /><small className="texto-2">umbral {v.umbral}</small></td>
                      <td className="num">{v.calidad != null ? porcentaje(v.calidad, 0) : "—"}</td>
                      <td className="num">{v.tiempoMs != null ? `${(v.tiempoMs / 1000).toFixed(1)} s` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacion {...lista.datos} onCambio={(pagina) => setFiltros({ ...filtros, pagina })} />
          </>
        ))}
      </section>
    </>
  );
}

const Metrica = ({ titulo, valor }) => <article className="tarjeta"><span className="texto-2">{titulo}</span><strong>{valor}</strong></article>;
