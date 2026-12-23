// Acciones sensibles (mismas claves que el backend: shared/domain/acciones.js).
export const ACCIONES = Object.freeze({
  PRODUCTO_PRECIO: "productos:cambiar-precio",
  PRODUCTO_ESTADO: "productos:cambiar-estado",
  PROVEEDOR_ESTADO: "proveedores:cambiar-estado",
  INVENTARIO_MERMA: "inventario:merma",
  INVENTARIO_AJUSTE: "inventario:ajuste",
  VENTA_ANULAR: "ventas:anular",
  USUARIO_EDITAR: "usuarios:editar",
  USUARIO_RESTABLECER: "usuarios:restablecer",
  ROL_GUARDAR: "roles:guardar",
  ROL_ELIMINAR: "roles:eliminar",
  CONFIGURACION_EDITAR: "configuracion:editar",
});
