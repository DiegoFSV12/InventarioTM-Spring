package com.inventariotm.backend.categorias.application;

import com.inventariotm.backend.categorias.domain.Categoria;
import com.inventariotm.backend.categorias.infrastructure.CategoriaRepository;
import com.inventariotm.backend.shared.http.ApiException;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CategoriaService {
    private static final String DUPLICADA = "Ya existe una categoría con ese nombre.";
    private final CategoriaRepository repository;

    public CategoriaService(CategoriaRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<Categoria> listar(boolean incluirInactivas) {
        return incluirInactivas
                ? repository.findAllByOrderByNombreAsc()
                : repository.findByActivoTrueOrderByNombreAsc();
    }

    @Transactional
    public Categoria crear(String nombre) {
        try {
            return repository.saveAndFlush(new Categoria(nombre));
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(409, DUPLICADA);
        }
    }

    @Transactional
    public Categoria actualizar(Integer id, String nombre, Boolean activo) {
        Categoria categoria = repository.findById(id)
                .orElseThrow(() -> new ApiException(404, "La categoría no existe."));
        if (nombre != null) categoria.setNombre(nombre);
        if (activo != null) categoria.setActivo(activo);
        try {
            return repository.saveAndFlush(categoria);
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(409, DUPLICADA);
        }
    }
}
