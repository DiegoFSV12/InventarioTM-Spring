package com.inventariotm.backend.productos.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.inventariotm.backend.shared.http.ApiException;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductoService {
    private static final String SELECT_PRODUCTO = """
            select p.id, p.sku, p.nombre, p.descripcion, p.categoria_id, p.proveedor_id, p.precio, p.costo,
                   p.stock, p.stock_minimo, p.imagen_url, p.activo, p.creado_en, p.actualizado_en,
                   c.nombre as categoria_nombre, pr.nombre as proveedor_nombre
            from productos p
            left join categorias c on c.id = p.categoria_id
            left join proveedores pr on pr.id = p.proveedor_id
            """;
    private final JdbcTemplate jdbc;
    private final Path storageDir;

    public ProductoService(JdbcTemplate jdbc, @Value("${app.storage-dir}") String storageDir) {
        this.jdbc = jdbc;
        this.storageDir = Path.of(storageDir).toAbsolutePath().normalize();
    }

    public Map<String, Object> listar(JsonNode query) {
        int pagina = integer(query, "pagina", 1, 1, Integer.MAX_VALUE);
        int porPagina = integer(query, "porPagina", 20, 1, 100);
        String buscar = query.path("buscar").asText("").trim();
        if (buscar.length() > 60) throw new ApiException(400, "Datos inválidos.");
        String estado = query.path("estado").asText("activos");
        if (!List.of("activos", "inactivos", "todos").contains(estado)) throw new ApiException(400, "Datos inválidos.");
        Integer categoriaId = optionalPositiveInteger(query.get("categoriaId"));
        String stockValue = query.path("stockBajo").asText("false");
        if (!List.of("true", "false").contains(stockValue)) throw new ApiException(400, "Datos inválidos.");
        boolean stockBajo = stockValue.equals("true");

        StringBuilder where = new StringBuilder(" where 1=1");
        List<Object> args = new ArrayList<>();
        if (!buscar.isBlank()) {
            where.append(" and (p.nombre ilike ? or p.sku ilike ?)");
            args.add("%" + buscar + "%"); args.add("%" + buscar + "%");
        }
        if (categoriaId != null) { where.append(" and p.categoria_id = ?"); args.add(categoriaId); }
        if (estado.equals("activos")) where.append(" and p.activo = true");
        else if (estado.equals("inactivos")) where.append(" and p.activo = false");
        if (stockBajo) where.append(" and p.stock <= p.stock_minimo");
        Integer total = jdbc.queryForObject("select count(*) from productos p" + where, Integer.class, args.toArray());
        List<Object> pageArgs = new ArrayList<>(args);
        pageArgs.add(porPagina); pageArgs.add((pagina - 1) * porPagina);
        List<Map<String, Object>> items = jdbc.query(SELECT_PRODUCTO + where + " order by p.nombre asc limit ? offset ?",
                (rs, row) -> producto(rs), pageArgs.toArray());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items); result.put("total", total); result.put("pagina", pagina); result.put("porPagina", porPagina);
        result.put("paginas", Math.max(1, (int) Math.ceil(total / (double) porPagina)));
        return result;
    }

    public Map<String, Object> opciones() {
        List<Map<String, Object>> categorias = jdbc.query("select id, nombre from categorias where activo = true order by nombre asc",
                (rs, row) -> Map.of("id", rs.getInt("id"), "nombre", rs.getString("nombre")));
        List<Map<String, Object>> proveedores = jdbc.query("select id, nombre from proveedores where activo = true order by nombre asc",
                (rs, row) -> Map.of("id", rs.getInt("id"), "nombre", rs.getString("nombre")));
        return Map.of("categorias", categorias, "proveedores", proveedores);
    }

    public Map<String, Object> obtener(int id) { return buscar(id); }

    @Transactional
    public Map<String, Object> crear(JsonNode body, Integer usuarioId) {
        String sku = texto(body, "sku", 2, 30).toUpperCase();
        String nombre = texto(body, "nombre", 2, 80);
        String descripcion = textoOpcional(body, "descripcion", 300);
        Integer categoriaId = optionalPositiveInteger(body.get("categoriaId"));
        Integer proveedorId = optionalPositiveInteger(body.get("proveedorId"));
        BigDecimal precio = dinero(body, "precio", true);
        BigDecimal costo = dinero(body, "costo", true);
        int stockMinimo = integer(body, "stockMinimo", -1, 0, 100_000);
        int stockInicial = integer(body, "stockInicial", 0, 0, 100_000);
        String image = saveImage(image(body, "imagen"));
        int id;
        try {
            id = jdbc.queryForObject("""
                    insert into productos (sku, nombre, descripcion, categoria_id, proveedor_id, precio, costo,
                        stock, stock_minimo, imagen_url, activo, creado_en, actualizado_en)
                    values (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, true, now(), now()) returning id
                    """, Integer.class, sku, nombre, descripcion, categoriaId, proveedorId, precio, costo, stockMinimo, image);
        } catch (DataIntegrityViolationException exception) {
            if (skuExists(sku)) throw new ApiException(409, "Ya existe un producto con ese SKU.");
            throw exception;
        }
        if (stockInicial > 0) registrarStockInicial(id, stockInicial, costo, usuarioId);
        return buscar(id);
    }

    @Transactional
    public Map<String, Object> actualizar(int id, JsonNode body) {
        buscar(id);
        List<String> sets = new ArrayList<>();
        List<Object> args = new ArrayList<>();
        if (body.has("sku")) { sets.add("sku = ?"); args.add(texto(body, "sku", 2, 30).toUpperCase()); }
        if (body.has("nombre")) { sets.add("nombre = ?"); args.add(texto(body, "nombre", 2, 80)); }
        if (body.has("descripcion")) { sets.add("descripcion = ?"); args.add(textoOpcional(body, "descripcion", 300)); }
        if (body.has("categoriaId")) { sets.add("categoria_id = ?"); args.add(optionalPositiveInteger(body.get("categoriaId"))); }
        if (body.has("proveedorId")) { sets.add("proveedor_id = ?"); args.add(optionalPositiveInteger(body.get("proveedorId"))); }
        if (body.has("costo")) { sets.add("costo = ?"); args.add(dinero(body, "costo", true)); }
        if (body.has("stockMinimo")) { sets.add("stock_minimo = ?"); args.add(integer(body, "stockMinimo", -1, 0, 100_000)); }
        if (body.has("imagen")) { sets.add("imagen_url = ?"); args.add(saveImage(image(body, "imagen"))); }
        if (sets.isEmpty()) throw new ApiException(400, "No hay cambios.");
        sets.add("actualizado_en = now()");
        args.add(id);
        try { jdbc.update("update productos set " + String.join(", ", sets) + " where id = ?", args.toArray()); }
        catch (DataIntegrityViolationException exception) {
            if (body.has("sku") && skuExists(texto(body, "sku", 2, 30).toUpperCase())) throw new ApiException(409, "Ya existe un producto con ese SKU.");
            throw exception;
        }
        return buscar(id);
    }

    @Transactional
    public Map<String, Object> cambiarPrecio(int id, BigDecimal precio) {
        buscar(id);
        jdbc.update("update productos set precio = ?, actualizado_en = now() where id = ?", precio, id);
        return buscar(id);
    }

    @Transactional
    public Map<String, Object> cambiarEstado(int id, boolean activo) {
        buscar(id);
        jdbc.update("update productos set activo = ?, actualizado_en = now() where id = ?", activo, id);
        return buscar(id);
    }

    private Map<String, Object> buscar(int id) {
        Map<String, Object> product = jdbc.query(SELECT_PRODUCTO + " where p.id = ?", rs -> rs.next() ? producto(rs) : null, id);
        if (product == null) throw new ApiException(404, "El producto no existe.");
        return product;
    }

    private Map<String, Object> producto(java.sql.ResultSet rs) throws java.sql.SQLException {
        Map<String, Object> product = new LinkedHashMap<>();
        product.put("id", rs.getInt("id")); product.put("sku", rs.getString("sku"));
        product.put("nombre", rs.getString("nombre")); product.put("descripcion", rs.getString("descripcion"));
        product.put("categoriaId", nullableInteger(rs, "categoria_id")); product.put("proveedorId", nullableInteger(rs, "proveedor_id"));
        product.put("precio", rs.getBigDecimal("precio")); product.put("costo", rs.getBigDecimal("costo"));
        product.put("stock", rs.getInt("stock")); product.put("stockMinimo", rs.getInt("stock_minimo"));
        product.put("imagenUrl", rs.getString("imagen_url")); product.put("activo", rs.getBoolean("activo"));
        product.put("creadoEn", rs.getTimestamp("creado_en")); product.put("actualizadoEn", rs.getTimestamp("actualizado_en"));
        product.put("categoria", nested(rs.getObject("categoria_nombre"), nullableInteger(rs, "categoria_id")));
        product.put("proveedor", nested(rs.getObject("proveedor_nombre"), nullableInteger(rs, "proveedor_id")));
        return product;
    }

    private Map<String, Object> nested(Object name, Integer id) {
        if (name == null || id == null) return null;
        return Map.of("id", id, "nombre", name);
    }

    private Integer nullableInteger(java.sql.ResultSet rs, String column) throws java.sql.SQLException {
        int value = rs.getInt(column); return rs.wasNull() ? null : value;
    }

    private void registrarStockInicial(int productId, int amount, BigDecimal cost, int userId) {
        jdbc.update("update productos set stock = ?, actualizado_en = now() where id = ?", amount, productId);
        jdbc.update("""
                insert into movimientos_inventario (producto_id, tipo, motivo, cantidad, stock_anterior, stock_nuevo,
                    costo_unitario, usuario_id, nota, creado_en)
                values (?, 'ENTRADA'::\"TipoMovimiento\", 'COMPRA'::\"MotivoMovimiento\", ?, 0, ?, ?, ?, 'Stock inicial', now())
                """, productId, amount, amount, cost, userId);
    }

    private boolean skuExists(String sku) {
        return Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from productos where sku = ?)", Boolean.class, sku));
    }
    private String texto(JsonNode body, String name, int min, int max) {
        JsonNode node = body == null ? null : body.get(name);
        if (node == null || !node.isTextual()) throw new ApiException(400, "Datos inválidos.");
        String value = node.asText().trim();
        if (value.length() < min) throw new ApiException(400, "Mínimo " + min + " caracteres.");
        if (value.length() > max) throw new ApiException(400, "Máximo " + max + " caracteres.");
        return value;
    }
    private String textoOpcional(JsonNode body, String name, int max) {
        JsonNode node = body.get(name);
        if (node == null || node.isNull()) return null;
        if (!node.isTextual()) throw new ApiException(400, "Datos inválidos.");
        String value = node.asText().trim();
        if (value.length() > max) throw new ApiException(400, "Datos inválidos.");
        return value.isEmpty() ? null : value;
    }
    private BigDecimal dinero(JsonNode body, String name, boolean required) {
        JsonNode node = body == null ? null : body.get(name);
        if (node == null || node.isNull()) { if (required) throw new ApiException(400, "Datos inválidos."); return null; }
        try {
            BigDecimal value = node.isNumber() ? node.decimalValue() : new BigDecimal(node.asText());
            if (value.signum() < 0 || value.compareTo(new BigDecimal("999999.99")) > 0
                    || value.remainder(new BigDecimal("0.01")).compareTo(BigDecimal.ZERO) != 0) throw new ApiException(400, "Datos inválidos.");
            return value;
        } catch (NumberFormatException exception) { throw new ApiException(400, "Datos inválidos."); }
    }
    private int integer(JsonNode body, String name, int defaultValue, int min, int max) {
        JsonNode node = body == null ? null : body.get(name);
        if (node == null && defaultValue >= 0) return defaultValue;
        if (node == null || node.isNull()) throw new ApiException(400, "Datos inválidos.");
        int value;
        try { value = Integer.parseInt(node.asText()); }
        catch (NumberFormatException exception) { throw new ApiException(400, "Datos inválidos."); }
        if (value < min || value > max) throw new ApiException(400, "Datos inválidos.");
        return value;
    }
    private Integer optionalPositiveInteger(JsonNode node) {
        if (node == null || node.isNull()) return null;
        try {
            int value = Integer.parseInt(node.asText());
            if (value < 1) throw new ApiException(400, "Datos inválidos.");
            return value;
        } catch (NumberFormatException exception) { throw new ApiException(400, "Datos inválidos."); }
    }
    private String image(JsonNode body, String name) {
        JsonNode node = body == null ? null : body.get(name);
        if (node == null || node.isNull()) return null;
        if (!node.isTextual() || !node.asText().startsWith("data:image/")) throw new ApiException(400, "Imagen inválida.");
        return node.asText();
    }
    private String saveImage(String dataUrl) {
        if (dataUrl == null) return null;
        int comma = dataUrl.indexOf(',');
        if (comma < 0) throw new ApiException(400, "Imagen inválida.");
        try {
            Path directory = storageDir.resolve("productos"); Files.createDirectories(directory);
            String name = UUID.randomUUID() + ".jpg";
            Files.write(directory.resolve(name), Base64.getDecoder().decode(dataUrl.substring(comma + 1)));
            return "/uploads/productos/" + name;
        } catch (IllegalArgumentException | IOException exception) { throw new ApiException(400, "Imagen inválida."); }
    }
}
