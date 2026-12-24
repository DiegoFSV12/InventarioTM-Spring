package com.inventariotm.backend.modules.http;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.inventariotm.backend.auth.application.AuthService;
import com.inventariotm.backend.modules.application.ModulosService;
import com.inventariotm.backend.shared.http.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
public class ModulosController {
    private final ModulosService service;
    private final AuthService auth;
    private final ObjectMapper mapper;

    public ModulosController(ModulosService service, AuthService auth, ObjectMapper mapper) {
        this.service = service; this.auth = auth; this.mapper = mapper;
    }

    @GetMapping("/api/proveedores") public Object proveedores(@RequestParam Map<String,String> q) { return service.proveedores(mapper.valueToTree(q)); }
    @PostMapping("/api/proveedores") @ResponseStatus(HttpStatus.CREATED)
    public Object crearProveedor(@RequestBody JsonNode body) { return service.guardarProveedor(null, body); }
    @PatchMapping("/api/proveedores/{id}") public Object actualizarProveedor(@PathVariable String id, @RequestBody JsonNode body) { return service.guardarProveedor(id(id), body); }
    @PatchMapping("/api/proveedores/{id}/estado") public Object estadoProveedor(@PathVariable String id, @RequestBody JsonNode body,
            @RequestHeader(value="X-Verificacion-Facial", required=false) String token, HttpServletRequest req) {
        int key=id(id); boolean active=bool(body,"activo"); auth.consumirAccion(token,user(req),"proveedores:cambiar-estado");
        return service.guardarProveedor(key, mapper.createObjectNode().put("activo",active));
    }

    @GetMapping("/api/inventario/movimientos") public Object movimientos(@RequestParam Map<String,String> q) { return service.movimientos(mapper.valueToTree(q)); }
    @GetMapping("/api/inventario/productos") public Object productosInventario(@RequestParam(defaultValue="") String buscar) { return service.productosInventario(buscar); }
    @PostMapping("/api/inventario/entradas") @ResponseStatus(HttpStatus.CREATED)
    public Object entrada(@RequestBody JsonNode body,HttpServletRequest req) { return service.entrada(body,user(req)); }
    @PostMapping("/api/inventario/mermas") @ResponseStatus(HttpStatus.CREATED)
    public Object merma(@RequestBody JsonNode body,@RequestHeader(value="X-Verificacion-Facial",required=false) String token,HttpServletRequest req) {
        int uid=user(req); validarMovimiento(body,false); int verification=auth.consumirAccion(token,uid,"inventario:merma"); return service.merma(body,uid,verification);
    }
    @PostMapping("/api/inventario/ajustes") @ResponseStatus(HttpStatus.CREATED)
    public Object ajuste(@RequestBody JsonNode body,@RequestHeader(value="X-Verificacion-Facial",required=false) String token,HttpServletRequest req) {
        int uid=user(req); validarMovimiento(body,true); int verification=auth.consumirAccion(token,uid,"inventario:ajuste"); return service.ajuste(body,uid,verification);
    }

    @GetMapping("/api/ventas/catalogo") public Object catalogo(@RequestParam(defaultValue="") String buscar) { return service.catalogo(buscar); }
    @GetMapping("/api/ventas") public Object ventas(@RequestParam Map<String,String> q,HttpServletRequest req) { return service.ventas(mapper.valueToTree(q),user(req),admin(req)); }
    @GetMapping("/api/ventas/{id}") public Object venta(@PathVariable String id,HttpServletRequest req) { return service.venta(id(id),user(req),admin(req)); }
    @PostMapping("/api/ventas") @ResponseStatus(HttpStatus.CREATED)
    public Object crearVenta(@RequestBody JsonNode body,HttpServletRequest req) { return service.registrarVenta(body,user(req)); }
    @PostMapping("/api/ventas/{id}/anular") public Object anular(@PathVariable String id,@RequestBody JsonNode body,
            @RequestHeader(value="X-Verificacion-Facial",required=false) String token,HttpServletRequest req) {
        int uid=user(req); if(!admin(req)) throw new ApiException(403,"Solo un administrador puede anular ventas.");
        String motivo=text(body,"motivo",3,200); int verification=auth.consumirAccion(token,uid,"ventas:anular");
        return service.anularVenta(id(id),motivo,uid,verification);
    }

    @GetMapping("/api/usuarios") public Object usuarios() { return service.usuarios(); }
    @PostMapping("/api/usuarios") @ResponseStatus(HttpStatus.CREATED) public Object crearUsuario(@RequestBody JsonNode body) { return service.crearUsuario(body); }
    @PatchMapping("/api/usuarios/{id}") public Object actualizarUsuario(@PathVariable String id,@RequestBody JsonNode body,
            @RequestHeader(value="X-Verificacion-Facial",required=false) String token,HttpServletRequest req) {
        int uid=user(req),key=id(id); auth.consumirAccion(token,uid,"usuarios:editar"); return service.actualizarUsuario(uid,key,body);
    }
    @PostMapping("/api/usuarios/{id}/restablecer-acceso") public Object restablecer(@PathVariable String id,
            @RequestHeader(value="X-Verificacion-Facial",required=false) String token,HttpServletRequest req) {
        int uid=user(req),key=id(id); auth.consumirAccion(token,uid,"usuarios:restablecer"); return service.restablecerAcceso(uid,key);
    }
    @PostMapping("/api/usuarios/{id}/desbloquear") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desbloquear(@PathVariable String id) { service.desbloquear(id(id)); }
    @GetMapping("/api/roles") public Object roles() { return service.roles(); }
    @GetMapping("/api/roles/modulos") public Object modulos() { return service.modulos(); }
    @PostMapping("/api/roles") @ResponseStatus(HttpStatus.CREATED) public Object crearRol(@RequestBody JsonNode body,
            @RequestHeader(value="X-Verificacion-Facial",required=false) String token,HttpServletRequest req) { auth.consumirAccion(token,user(req),"roles:guardar"); return service.guardarRol(null,body); }
    @PatchMapping("/api/roles/{id}") public Object actualizarRol(@PathVariable String id,@RequestBody JsonNode body,
            @RequestHeader(value="X-Verificacion-Facial",required=false) String token,HttpServletRequest req) { auth.consumirAccion(token,user(req),"roles:guardar"); return service.guardarRol(id(id),body); }
    @DeleteMapping("/api/roles/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminarRol(@PathVariable String id,@RequestHeader(value="X-Verificacion-Facial",required=false) String token,HttpServletRequest req) {
        int key=id(id); auth.consumirAccion(token,user(req),"roles:eliminar"); service.eliminarRol(key);
    }

    @GetMapping("/api/perfil") public Object perfil(HttpServletRequest req) { return service.perfil(user(req)); }
    @PatchMapping("/api/perfil") public Object actualizarPerfil(@RequestBody JsonNode body,HttpServletRequest req) { return service.actualizarPerfil(user(req),body); }
    @PutMapping("/api/perfil/password") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarPassword(@RequestBody JsonNode body,HttpServletRequest req) { service.cambiarPassword(user(req),body); }
    @GetMapping("/api/dashboard") public Object dashboard(HttpServletRequest req) { return service.dashboard(user(req),admin(req),modules(req)); }
    @GetMapping("/api/configuracion") public Object configuracion() { return service.configuracion(); }
    @PutMapping("/api/configuracion") public Object actualizarConfiguracion(@RequestBody JsonNode body,
            @RequestHeader(value="X-Verificacion-Facial",required=false) String token,HttpServletRequest req) { auth.consumirAccion(token,user(req),"configuracion:editar"); return service.actualizarConfiguracion(body); }
    @GetMapping("/api/verificaciones") public Object verificaciones(@RequestParam Map<String,String> q) { return service.verificaciones(mapper.valueToTree(q)); }
    @GetMapping("/api/verificaciones/metricas") public Object metricas(@RequestParam(defaultValue="30") int dias) { return service.metricas(dias); }

    @SuppressWarnings("unchecked") private List<String> modules(HttpServletRequest r) { Object v=r.getAttribute("modulos"); return v instanceof List<?> ? (List<String>)v : List.of(); }
    private boolean admin(HttpServletRequest r) { return Boolean.TRUE.equals(r.getAttribute("esAdmin")); }
    private int user(HttpServletRequest r) { Object v=r.getAttribute("usuarioId"); if(v instanceof Integer n)return n; throw new ApiException(401,"Debes iniciar sesión."); }
    private int id(String raw) { try { int n=Integer.parseInt(raw); if(n>0)return n; } catch(NumberFormatException ignored){} throw new ApiException(400,"Datos inválidos."); }
    private boolean bool(JsonNode body,String field) { JsonNode n=body==null?null:body.get(field); if(n==null||!n.isBoolean())throw new ApiException(400,"Datos inválidos."); return n.asBoolean(); }
    private String text(JsonNode body,String field,int min,int max) { JsonNode n=body==null?null:body.get(field); if(n==null||!n.isTextual())throw new ApiException(400,"Datos inválidos."); String s=n.asText().trim(); if(s.length()<min||s.length()>max)throw new ApiException(400,"Datos inválidos."); return s; }
    private void validarMovimiento(JsonNode body,boolean adjustment) { if(body==null||!body.path("productoId").canConvertToInt()||!body.path(adjustment?"stockContado":"cantidad").canConvertToInt()) throw new ApiException(400,"Datos inválidos."); }
}
