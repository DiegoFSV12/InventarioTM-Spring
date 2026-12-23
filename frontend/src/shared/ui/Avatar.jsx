import { iniciales } from "../utils/formato.js";

export function Avatar({ usuario, tamano = 40 }) {
  return usuario?.fotoPerfilUrl
    ? <img className="avatar" src={usuario.fotoPerfilUrl} alt="" style={{ width: tamano, height: tamano }} />
    : <span className="avatar avatar--iniciales" style={{ width: tamano, height: tamano, fontSize: tamano * 0.38 }}>{iniciales(usuario)}</span>;
}
