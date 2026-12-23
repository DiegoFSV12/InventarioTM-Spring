import { useState } from "react";
import { Ban, CircleCheck, Plus } from "lucide-react";
import { categoriasApi } from "./categoriasApi.js";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { Accion, Boton } from "../../shared/ui/Boton.jsx";
import { Campo } from "../../shared/ui/Campo.jsx";
import { Cargando } from "../../shared/ui/Cargando.jsx";
import { Insignia } from "../../shared/ui/Insignia.jsx";
import { Vacio } from "../../shared/ui/Vacio.jsx";
import { useToast } from "../../shared/ui/Toasts.jsx";

export function CategoriasPanel() {
  const { datos: categorias, cargando, error, recargar } = useCarga(() => categoriasApi.listar({ inactivas: true }));
  const [nombre, setNombre] = useState("");
  const [errorForm, setErrorForm] = useState("");
  const toast = useToast();

  async function crear(e) {
    e.preventDefault();
    try {
      await categoriasApi.crear(nombre.trim());
      setNombre("");
      setErrorForm("");
      toast("Categoría creada");
      recargar();
    } catch (err) {
      setErrorForm(err.campo?.("nombre") ?? err.message);
    }
  }

  async function alternar(c) {
    try {
      await categoriasApi.actualizar(c.id, { activo: !c.activo });
      recargar();
    } catch (err) {
      toast(err.message, "error");
    }
  }

  return (
    <section className="panel">
      <form className="fila" onSubmit={crear}>
        <Campo etiqueta="Nueva categoría" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errorForm} required />
        <Boton type="submit" icono={Plus}>Agregar</Boton>
      </form>
      {cargando && <Cargando />}
      {error && <p className="alerta alerta--error">{error}</p>}
      {categorias && (categorias.length === 0 ? <Vacio>Aún no hay categorías.</Vacio> : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead><tr><th>Nombre</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {categorias.map((c) => (
                <tr key={c.id}>
                  <td>{c.nombre}</td>
                  <td><Insignia tono={c.activo ? "exito" : "apagado"}>{c.activo ? "Activa" : "Inactiva"}</Insignia></td>
                  <td className="tabla__acciones">
                    <Accion icono={c.activo ? Ban : CircleCheck} tono={c.activo ? "peligro" : "normal"} onClick={() => alternar(c)}>{c.activo ? "Desactivar" : "Activar"}</Accion>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
