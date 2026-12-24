package com.inventariotm.backend.categorias.infrastructure;

import com.inventariotm.backend.categorias.domain.Categoria;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoriaRepository extends JpaRepository<Categoria, Integer> {
    List<Categoria> findAllByOrderByNombreAsc();
    List<Categoria> findByActivoTrueOrderByNombreAsc();
}
