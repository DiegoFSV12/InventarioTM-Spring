package com.inventariotm.backend.categorias.http;

import com.inventariotm.backend.categorias.application.CategoriaService;
import com.inventariotm.backend.categorias.domain.Categoria;
import com.inventariotm.backend.shared.http.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/categorias")
public class CategoriaController {
    private final CategoriaService service;

    public CategoriaController(CategoriaService service) {
        this.service = service;
    }

    @GetMapping
    public List<Categoria> listar(@RequestParam(defaultValue = "false") String inactivas) {
        if (!inactivas.equals("true") && !inactivas.equals("false")) {
            throw new ApiException(400, "Datos inválidos.");
        }
        return service.listar(inactivas.equals("true"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Categoria crear(@Valid @RequestBody CrearCategoriaRequest request) {
        return service.crear(validarNombre(request.nombre()));
    }

    @PatchMapping("/{id}")
    public Categoria actualizar(@PathVariable String id, @RequestBody ActualizarCategoriaRequest request) {
        int categoriaId;
        try {
            categoriaId = Integer.parseInt(id);
            if (categoriaId < 1) throw new NumberFormatException();
        } catch (NumberFormatException exception) {
            throw new ApiException(400, "Datos inválidos.");
        }
        if (request.nombre() == null && request.activo() == null) {
            throw new ApiException(400, "No hay cambios.");
        }
        String nombre = request.nombre() == null ? null : validarNombre(request.nombre());
        return service.actualizar(categoriaId, nombre, request.activo());
    }

    private String validarNombre(String nombre) {
        if (nombre == null) throw new ApiException(400, "Datos inválidos.");
        String limpio = nombre.trim();
        if (limpio.length() < 2) throw new ApiException(400, "Mínimo 2 caracteres.");
        if (limpio.length() > 60) throw new ApiException(400, "Datos inválidos.");
        return limpio;
    }

    public record CrearCategoriaRequest(@NotNull @Size(max = 60) String nombre) {}
    public record ActualizarCategoriaRequest(String nombre, Boolean activo) {}
}
