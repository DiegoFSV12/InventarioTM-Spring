import { useState } from "react";
import { ShieldCheck, Users } from "lucide-react";
import { rolesApi } from "./usuariosApi.js";
import { UsuariosPanel } from "./UsuariosPanel.jsx";
import { RolesPanel } from "./RolesPanel.jsx";
import { useCarga } from "../../shared/hooks/useCarga.js";
import { Encabezado } from "../../shared/ui/Encabezado.jsx";
import { Pestanas } from "../../shared/ui/Pestanas.jsx";
import { Cargando } from "../../shared/ui/Cargando.jsx";

export default function UsuariosPage() {
  const [pestana, setPestana] = useState("usuarios");
  const { datos, cargando, error, recargar } = useCarga(() => Promise.all([rolesApi.listar(), rolesApi.modulos()]));
  const [roles, modulos] = datos ?? [];

  return (
    <>
      <Encabezado icono={Users} titulo="Usuarios y roles" descripcion="Cuentas de empleados y permisos por módulo." />
      <Pestanas valor={pestana} onCambio={setPestana} opciones={[{ valor: "usuarios", etiqueta: "Usuarios", icono: Users }, { valor: "roles", etiqueta: "Roles", icono: ShieldCheck }]} />
      {cargando && !datos && <Cargando />}
      {error && <p className="alerta alerta--error">{error}</p>}
      {datos && (pestana === "usuarios"
        ? <UsuariosPanel roles={roles} />
        : <RolesPanel roles={roles} modulos={modulos} onCambio={recargar} />)}
    </>
  );
}
