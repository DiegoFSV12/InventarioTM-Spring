/** Código de barras decorativo (no codificado): barras de grosor variable a partir del texto. */
export function CodigoBarras({ codigo, className = "" }) {
  const barras = [];
  let x = 0;
  for (const [i, c] of [...codigo.repeat(2)].entries()) {
    const grosor = 1 + (c.charCodeAt(0) + i) % 3;
    barras.push(<rect key={i} x={x} y="0" width={grosor} height="34" />);
    x += grosor + 1.5 + ((c.charCodeAt(0) * 7 + i) % 2);
  }
  return (
    <figure className={`codigo-barras ${className}`}>
      <svg viewBox={`0 0 ${x} 34`} preserveAspectRatio="none" aria-hidden="true">{barras}</svg>
      <figcaption>{codigo}</figcaption>
    </figure>
  );
}
