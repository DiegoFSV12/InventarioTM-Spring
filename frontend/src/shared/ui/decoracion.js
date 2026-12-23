/** Trazos decorativos compartidos por los fondos (login y menú lateral). */

/** Contorno de un cubo isométrico centrado en (x, y) con lado s. */
export const cuboContorno = ({ x, y, s }) => {
  const a = 0.866 * s, b = 0.5 * s;
  return `M${x} ${y - s}L${x + a} ${y - b}L${x + a} ${y + b}L${x} ${y + s}L${x - a} ${y + b}L${x - a} ${y - b}Z`
    + `M${x - a} ${y - b}L${x} ${y}L${x + a} ${y - b}M${x} ${y}L${x} ${y + s}`;
};

/** Destello de cuatro puntas centrado en (x, y) con radio s. */
export const destello = (x, y, s) =>
  `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;
