/** Gráfico de barras simple (sin librerías). datos: [{ etiqueta, valores: [n1, n2?] }]. */
export function Barras({ datos, series = [], formato = (v) => v }) {
  const max = Math.max(1, ...datos.map((d) => d.valores.reduce((a, b) => a + b, 0)));
  return (
    <div className="barras">
      {series.length > 1 && (
        <div className="barras__leyenda">
          {series.map((s, i) => <span key={s}><i className={`serie-${i}`} />{s}</span>)}
        </div>
      )}
      <div className="barras__grafico">
        {datos.map((d) => {
          const total = d.valores.reduce((a, b) => a + b, 0);
          return (
            <div key={d.etiqueta} className="barras__columna" title={`${d.etiqueta}: ${d.valores.map(formato).join(" / ")}`}>
              <span className="barras__valor">{total ? formato(total) : ""}</span>
              <div className="barras__pila" style={{ height: `${(total / max) * 100}%` }}>
                {d.valores.map((v, i) => <div key={i} className={`serie-${i}`} style={{ flexGrow: v }} />)}
              </div>
              <span className="barras__etiqueta">{d.etiqueta}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
