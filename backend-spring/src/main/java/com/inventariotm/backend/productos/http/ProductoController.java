package com.inventariotm.backend.productos.http;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.inventariotm.backend.auth.application.AuthService;
import com.inventariotm.backend.productos.application.ProductoService;
import com.inventariotm.backend.shared.http.ApiException;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/productos")
public class ProductoController {
    private static final String ACCION_PRECIO = "productos:cambiar-precio";
    private static final String ACCION_ESTADO = "productos:cambiar-estado";
    private final ProductoService service;
    private final AuthService auth;
    private final ObjectMapper mapper;

    public ProductoController(ProductoService service, AuthService auth, ObjectMapper mapper) {
        this.service = service;
        this.auth = auth;
        this.mapper = mapper;
    }

    @GetMapping
    public Map<String, Object> listar(@RequestParam Map<String, String> query) {
        return service.listar(mapper.valueToTree(query));
    }

    @GetMapping("/opciones")
    public Map<String, Object> opciones() { return service.opciones(); }

    @GetMapping("/{id}")
    public Map<String, Object> obtener(@PathVariable String id) { return service.obtener(id(id)); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> crear(@RequestBody JsonNode body, HttpServletRequest request) {
        return service.crear(body, userId(request));
    }

    @PatchMapping("/{id}")
    public Map<String, Object> actualizar(@PathVariable String id, @RequestBody JsonNode body) {
        return service.actualizar(id(id), body);
    }

    @PatchMapping("/{id}/precio")
    public Map<String, Object> cambiarPrecio(@PathVariable String id, @RequestBody JsonNode body,
                                              @RequestHeader(value = "X-Verificacion-Facial", required = false) String token,
                                              HttpServletRequest request) {
        int productId = id(id);
        JsonNode value = body == null ? null : body.get("precio");
        BigDecimal price;
        try {
            price = value == null ? null : new BigDecimal(value.asText());
            if (price == null || price.signum() < 0 || price.compareTo(new BigDecimal("999999.99")) > 0
                    || price.remainder(new BigDecimal("0.01")).compareTo(BigDecimal.ZERO) != 0) {
                throw new ApiException(400, "Datos inválidos.");
            }
        } catch (NumberFormatException exception) { throw new ApiException(400, "Datos inválidos."); }
        auth.consumirAccion(token, userId(request), ACCION_PRECIO);
        return service.cambiarPrecio(productId, price);
    }

    @PatchMapping("/{id}/estado")
    public Map<String, Object> cambiarEstado(@PathVariable String id, @RequestBody JsonNode body,
                                              @RequestHeader(value = "X-Verificacion-Facial", required = false) String token,
                                              HttpServletRequest request) {
        int productId = id(id);
        JsonNode active = body == null ? null : body.get("activo");
        if (active == null || !active.isBoolean()) throw new ApiException(400, "Datos inválidos.");
        auth.consumirAccion(token, userId(request), ACCION_ESTADO);
        return service.cambiarEstado(productId, active.asBoolean());
    }

    private int id(String value) {
        try {
            int id = Integer.parseInt(value);
            if (id > 0) return id;
        } catch (NumberFormatException ignored) { }
        throw new ApiException(400, "Datos inválidos.");
    }

    private int userId(HttpServletRequest request) {
        Object value = request.getAttribute("usuarioId");
        if (value instanceof Integer id) return id;
        throw new ApiException(401, "Debes iniciar sesión.");
    }
}
