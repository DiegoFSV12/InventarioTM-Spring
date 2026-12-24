package com.inventariotm.backend.modules.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.inventariotm.backend.shared.http.ApiException;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Application services for the remaining API modules, backed by the existing PostgreSQL schema. */
@Service
public class ModulosService {
    private static final ZoneId LIMA = ZoneId.of("America/Lima");
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    private final JdbcTemplate jdbc;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder(10);
    private final ObjectMapper mapper;
    private final Path storageDir;
    private final SecureRandom random = new SecureRandom();

    public ModulosService(JdbcTemplate jdbc, ObjectMapper mapper, @Value("${app.storage-dir}") String storageDir) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.storageDir = Path.of(storageDir).toAbsolutePath().normalize();
    }

    // Proveedores
    public List<Map<String, Object>> proveedores(JsonNode q) {
        String estado = q.path("estado").asText("activos");
        if (!List.of("activos", "inactivos", "todos").contains(estado)) throw bad();
        String buscar = q.path("buscar").asText("").trim();
        if (buscar.length() > 60) throw bad();
        StringBuilder sql = new StringBuilder("select p.*, (select count(*) from productos x where x.proveedor_id = p.id) productos_count from proveedores p where 1=1");
        List<Object> args = new ArrayList<>();
        if (estado.equals("activos")) sql.append(" and p.activo = true"); else if (estado.equals("inactivos")) sql.append(" and p.activo = false");
        if (!buscar.isBlank()) { sql.append(" and (p.nombre ilike ? or p.ruc ilike ?)"); args.add("%" + buscar + "%"); args.add("%" + buscar + "%"); }
        sql.append(" order by p.nombre asc");
        return jdbc.query(sql.toString(), (rs, row) -> {
            Map<String, Object> p = new LinkedHashMap<>(); p.put("id", rs.getInt("id")); p.put("nombre", rs.getString("nombre"));
            p.put("ruc", rs.getString("ruc")); p.put("telefono", rs.getString("telefono")); p.put("email", rs.getString("email"));
            p.put("direccion", rs.getString("direccion")); p.put("activo", rs.getBoolean("activo"));
            p.put("creadoEn", rs.getTimestamp("creado_en")); p.put("actualizadoEn", rs.getTimestamp("actualizado_en"));
            p.put("_count", Map.of("productos", rs.getInt("productos_count"))); return p;
        }, args.toArray());
    }
    public Map<String, Object> guardarProveedor(Integer id, JsonNode body) {
        if (id != null) proveedor(id);
        boolean partial = id != null;
        String nombre = body.has("nombre") ? texto(body, "nombre", 2, 100) : null;
        String ruc = body.has("ruc") ? ruc(body.get("ruc")) : null;
        String telefono = body.has("telefono") ? textoOpcional(body, "telefono", 20) : null;
        String email = body.has("email") ? emailOpcional(body.get("email")) : null;
        String direccion = body.has("direccion") ? textoOpcional(body, "direccion", 200) : null;
        if (!partial && nombre == null) throw bad();
        if (partial && !body.fieldNames().hasNext()) throw new ApiException(400, "No hay cambios.");
        try {
            Integer providerId;
            if (!partial) providerId = jdbc.queryForObject("""
                    insert into proveedores (nombre, ruc, telefono, email, direccion, activo, creado_en, actualizado_en)
                    values (?, ?, ?, ?, ?, true, now(), now()) returning id
                    """, Integer.class, nombre, ruc, telefono, email, direccion);
            else {
                List<String> sets = new ArrayList<>(); List<Object> args = new ArrayList<>();
                if (body.has("nombre")) { sets.add("nombre = ?"); args.add(nombre); }
                if (body.has("ruc")) { sets.add("ruc = ?"); args.add(ruc); }
                if (body.has("telefono")) { sets.add("telefono = ?"); args.add(telefono); }
                if (body.has("email")) { sets.add("email = ?"); args.add(email); }
                if (body.has("direccion")) { sets.add("direccion = ?"); args.add(direccion); }
                if (body.has("activo")) { sets.add("activo = ?"); args.add(bool(body, "activo")); }
                if (sets.isEmpty()) throw new ApiException(400, "No hay cambios.");
                sets.add("actualizado_en = now()"); args.add(id);
                jdbc.update("update proveedores set " + String.join(", ", sets) + " where id = ?", args.toArray()); providerId = id;
            }
            return proveedor(providerId);
        } catch (DataIntegrityViolationException exception) { throw new ApiException(409, "Ya existe un proveedor con ese RUC."); }
    }
    private Map<String, Object> proveedor(int id) {
        Map<String, Object> p = jdbc.query("select * from proveedores where id = ?", rs -> rs.next() ? proveedorRow(rs) : null, id);
        if (p == null) throw new ApiException(404, "El proveedor no existe."); return p;
    }
    private Map<String, Object> proveedorRow(ResultSet rs) throws SQLException {
        Map<String, Object> p = new LinkedHashMap<>(); p.put("id", rs.getInt("id")); p.put("nombre", rs.getString("nombre"));
        p.put("ruc", rs.getString("ruc")); p.put("telefono", rs.getString("telefono")); p.put("email", rs.getString("email"));
        p.put("direccion", rs.getString("direccion")); p.put("activo", rs.getBoolean("activo"));
        p.put("creadoEn", rs.getTimestamp("creado_en")); p.put("actualizadoEn", rs.getTimestamp("actualizado_en")); return p;
    }

    // Inventario and kardex
    public Map<String, Object> movimientos(JsonNode q) {
        int page = integer(q, "pagina", 1, 1, Integer.MAX_VALUE); int size = integer(q, "porPagina", 20, 1, 100);
        Integer product = optionalId(q.get("productoId")); String type = q.path("tipo").asText("");
        if (!type.isEmpty() && !List.of("ENTRADA", "SALIDA", "AJUSTE").contains(type)) throw bad();
        Instant from = date(q.get("desde")); Instant to = date(q.get("hasta"));
        StringBuilder where = new StringBuilder(" where 1=1"); List<Object> args = new ArrayList<>();
        if (product != null) { where.append(" and m.producto_id = ?"); args.add(product); }
        if (!type.isEmpty()) { where.append(" and m.tipo = ?::\"TipoMovimiento\""); args.add(type); }
        if (from != null) { where.append(" and m.creado_en >= ?"); args.add(Timestamp.from(from)); }
        if (to != null) { where.append(" and m.creado_en <= ?"); args.add(Timestamp.from(to)); }
        int total = jdbc.queryForObject("select count(*) from movimientos_inventario m" + where, Integer.class, args.toArray());
        List<Object> pageArgs = new ArrayList<>(args); pageArgs.add(size); pageArgs.add((page - 1) * size);
        List<Map<String, Object>> items = jdbc.query("""
                select m.*, p.sku, p.nombre producto_nombre, u.nombres, u.apellidos, vf.similitud
                from movimientos_inventario m join productos p on p.id = m.producto_id
                join usuarios u on u.id = m.usuario_id left join verificaciones_faciales vf on vf.id = m.verificacion_id
                """ + where + " order by m.id desc limit ? offset ?", (rs, row) -> movimientoRow(rs), pageArgs.toArray());
        return pagina(items, total, page, size);
    }
    public List<Map<String, Object>> productosInventario(String buscar) { return resumenProductos(buscar, false, 30); }
    @Transactional
    public Map<String, Object> entrada(JsonNode body, int userId) {
        int productId = requiredId(body, "productoId"); int qty = integer(body, "cantidad", -1, 1, 100_000);
        BigDecimal cost = body.hasNonNull("costoUnitario") ? money(body.get("costoUnitario"), true) : null;
        String note = body.has("nota") ? textoOpcional(body, "nota", 200) : null;
        Map<String, Object> move = registrarMovimiento(productId, qty, "ENTRADA", "COMPRA", userId, null, null, cost, note);
        if (cost != null) jdbc.update("update productos set costo = ?, actualizado_en = now() where id = ?", cost, productId);
        return move;
    }
    @Transactional
    public Map<String, Object> merma(JsonNode body, int userId, int verificationId) {
        int productId = requiredId(body, "productoId"); int qty = integer(body, "cantidad", -1, 1, 100_000);
        String note = texto(body, "nota", 3, 200);
        return registrarMovimiento(productId, -qty, "SALIDA", "MERMA", userId, verificationId, null, null, note);
    }
    @Transactional
    public Map<String, Object> ajuste(JsonNode body, int userId, int verificationId) {
        int productId = requiredId(body, "productoId"); int counted = integer(body, "stockContado", -1, 0, 1_000_000);
        String note = body.has("nota") ? textoOpcional(body, "nota", 200) : null;
        Integer current = jdbc.query("select stock from productos where id = ? for update", rs -> rs.next() ? rs.getInt(1) : null, productId);
        if (current == null) throw new ApiException(404, "El producto no existe.");
        int delta = counted - current;
        if (delta == 0) throw new ApiException(400, "El conteo coincide con el stock actual: no hay nada que ajustar.");
        return registrarMovimiento(productId, delta, "AJUSTE", "CONTEO", userId, verificationId, null, null, note);
    }
    private Map<String, Object> registrarMovimiento(int productId, int delta, String type, String reason, int userId,
                                                    Integer verificationId, Integer saleId, BigDecimal cost, String note) {
        Integer newStock = jdbc.query("""
                update productos set stock = stock + ?, actualizado_en = now()
                where id = ? and stock + ? >= 0 returning stock
                """, rs -> rs.next() ? rs.getInt(1) : null, delta, productId, delta);
        if (newStock == null) {
            Integer oldStock = jdbc.query("select stock from productos where id = ?", rs -> rs.next() ? rs.getInt(1) : null, productId);
            if (oldStock == null) throw new ApiException(404, "El producto no existe.");
            Map<String, Object> product = jdbc.query("select nombre from productos where id = ?", rs -> rs.next() ? Map.of("nombre", rs.getString(1)) : Map.of(), productId);
            throw new ApiException(409, "Stock insuficiente de \"" + product.get("nombre") + "\" (disponible: " + oldStock + ").");
        }
        int oldStock = newStock - delta;
        Integer moveId = jdbc.queryForObject("""
                insert into movimientos_inventario (producto_id, tipo, motivo, cantidad, stock_anterior, stock_nuevo,
                    costo_unitario, usuario_id, verificacion_id, venta_id, nota, creado_en)
                values (?, ?::\"TipoMovimiento\", ?::\"MotivoMovimiento\", ?, ?, ?, ?, ?, ?, ?, ?, now()) returning id
                """, Integer.class, productId, type, reason, delta, oldStock, newStock, cost, userId, verificationId, saleId, note);
        return movimiento(moveId);
    }
    private Map<String, Object> movimiento(int id) {
        return jdbc.query("""
                select m.*, p.sku, p.nombre producto_nombre, u.nombres, u.apellidos, vf.similitud
                from movimientos_inventario m join productos p on p.id = m.producto_id
                join usuarios u on u.id = m.usuario_id left join verificaciones_faciales vf on vf.id = m.verificacion_id
                where m.id = ?
                """, rs -> rs.next() ? movimientoRow(rs) : null, id);
    }
    private Map<String, Object> movimientoRow(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>(); m.put("id", rs.getInt("id")); m.put("productoId", rs.getInt("producto_id"));
        m.put("tipo", rs.getString("tipo")); m.put("motivo", rs.getString("motivo")); m.put("cantidad", rs.getInt("cantidad"));
        m.put("stockAnterior", rs.getInt("stock_anterior")); m.put("stockNuevo", rs.getInt("stock_nuevo"));
        m.put("costoUnitario", rs.getBigDecimal("costo_unitario")); m.put("usuarioId", rs.getInt("usuario_id"));
        m.put("verificacionId", nullableInt(rs, "verificacion_id")); m.put("ventaId", nullableInt(rs, "venta_id"));
        m.put("nota", rs.getString("nota")); m.put("creadoEn", rs.getTimestamp("creado_en"));
        m.put("producto", Map.of("id", rs.getInt("producto_id"), "sku", rs.getString("sku"), "nombre", rs.getString("producto_nombre")));
        m.put("usuario", Map.of("nombres", rs.getString("nombres"), "apellidos", rs.getString("apellidos")));
        Integer verificationId = nullableInt(rs, "verificacion_id");
        m.put("verificacion", verificationId == null || rs.getObject("similitud") == null ? null : Map.of("similitud", rs.getDouble("similitud")));
        return m;
    }

    // Sales
    public List<Map<String, Object>> catalogo(String buscar) { return resumenProductos(buscar, true, 40); }
    public Map<String, Object> ventas(JsonNode q, int userId, boolean admin) {
        int page = integer(q, "pagina", 1, 1, Integer.MAX_VALUE); int size = integer(q, "porPagina", 20, 1, 100);
        String state = q.path("estado").asText(""); if (!state.isEmpty() && !List.of("COMPLETADA", "ANULADA").contains(state)) throw bad();
        Integer seller = admin ? optionalId(q.get("vendedorId")) : Integer.valueOf(userId);
        Instant from = date(q.get("desde")); Instant to = date(q.get("hasta"));
        StringBuilder where = new StringBuilder(" where 1=1"); List<Object> args = new ArrayList<>();
        if (seller != null) { where.append(" and v.vendedor_id = ?"); args.add(seller); }
        if (!state.isEmpty()) { where.append(" and v.estado = ?::\"EstadoVenta\""); args.add(state); }
        if (from != null) { where.append(" and v.creado_en >= ?"); args.add(Timestamp.from(from)); }
        if (to != null) { where.append(" and v.creado_en <= ?"); args.add(Timestamp.from(to)); }
        int total = jdbc.queryForObject("select count(*) from ventas v" + where, Integer.class, args.toArray());
        List<Object> pageArgs = new ArrayList<>(args); pageArgs.add(size); pageArgs.add((page - 1) * size);
        List<Map<String, Object>> items = jdbc.query("""
                select v.*, u.nombres, u.apellidos, (select count(*) from venta_detalle d where d.venta_id = v.id) detalle_count
                from ventas v join usuarios u on u.id = v.vendedor_id
                """ + where + " order by v.id desc limit ? offset ?", (rs, row) -> ventaResumen(rs), pageArgs.toArray());
        return pagina(items, total, page, size);
    }
    public Map<String, Object> venta(int id, int userId, boolean admin) {
        Map<String, Object> v = jdbc.query("""
                select v.*, u.nombres vendedor_nombres, u.apellidos vendedor_apellidos,
                       au.nombres anulador_nombres, au.apellidos anulador_apellidos
                from ventas v join usuarios u on u.id = v.vendedor_id left join usuarios au on au.id = v.anulada_por_id
                where v.id = ?
                """, rs -> rs.next() ? ventaCompleta(rs) : null, id);
        if (v == null) throw new ApiException(404, "La venta no existe.");
        if (!admin && !Integer.valueOf(userId).equals(v.get("vendedorId"))) throw new ApiException(403, "Solo puedes ver tus propias ventas.");
        List<Map<String, Object>> details = jdbc.query("""
                select d.*, p.sku, p.nombre, p.imagen_url from venta_detalle d join productos p on p.id = d.producto_id
                where d.venta_id = ? order by d.id
                """, (rs, row) -> {
                    Map<String, Object> d = new LinkedHashMap<>(); d.put("id", rs.getInt("id")); d.put("ventaId", rs.getInt("venta_id"));
                    d.put("productoId", rs.getInt("producto_id")); d.put("cantidad", rs.getInt("cantidad"));
                    d.put("precioUnitario", rs.getBigDecimal("precio_unitario")); d.put("subtotal", rs.getBigDecimal("subtotal"));
                    Map<String, Object> product = new LinkedHashMap<>(); product.put("id", rs.getInt("producto_id"));
                    product.put("sku", rs.getString("sku")); product.put("nombre", rs.getString("nombre")); product.put("imagenUrl", rs.getString("imagen_url"));
                    d.put("producto", product);
                    return d;
                }, id);
        v.put("detalles", details); return v;
    }
    @Transactional
    public Map<String, Object> registrarVenta(JsonNode body, int sellerId) {
        JsonNode items = body == null ? null : body.get("items");
        if (items == null || !items.isArray() || items.isEmpty() || items.size() > 100) throw bad();
        Map<Integer, Integer> quantities = new LinkedHashMap<>();
        for (JsonNode item : items) {
            int productId = requiredId(item, "productoId"); int quantity = integer(item, "cantidad", -1, 1, 10_000);
            quantities.merge(productId, quantity, Integer::sum);
        }
        List<Integer> ids = new ArrayList<>(quantities.keySet());
        List<Map<String, Object>> products = new ArrayList<>();
        for (Integer id : ids) {
            Map<String, Object> product = jdbc.query("select id, nombre, precio, activo from productos where id = ? for update",
                    rs -> {
                        if (!rs.next()) return null;
                        Map<String, Object> p = new LinkedHashMap<>(); p.put("id", rs.getInt("id")); p.put("nombre", rs.getString("nombre"));
                        p.put("precio", rs.getBigDecimal("precio")); p.put("activo", rs.getBoolean("activo")); return p;
                    }, id);
            if (product != null) products.add(product);
        }
        if (products.size() != quantities.size()) throw new ApiException(404, "Algún producto ya no existe.");
        Map<Integer, Map<String, Object>> productMap = new LinkedHashMap<>(); products.forEach(p -> productMap.put((Integer) p.get("id"), p));
        for (Map<String, Object> p : products) if (!(Boolean) p.get("activo")) throw new ApiException(409, "\"" + p.get("nombre") + "\" ya no está a la venta.");
        List<Map<String, Object>> lines = new ArrayList<>(); long totalCents = 0;
        for (Integer id : ids) {
            Map<String, Object> p = productMap.get(id); int qty = quantities.get(id); BigDecimal unit = (BigDecimal) p.get("precio");
            long unitCents = unit.movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValue();
            long subtotalCents = unitCents * qty; totalCents += subtotalCents;
            lines.add(Map.of("id", id, "cantidad", qty, "precioUnitario", unit, "subtotal", BigDecimal.valueOf(subtotalCents, 2)));
        }
        int saleId = jdbc.queryForObject("insert into ventas (vendedor_id, total, estado, creado_en) values (?, ?, 'COMPLETADA', now()) returning id",
                Integer.class, sellerId, BigDecimal.valueOf(totalCents, 2));
        for (Map<String, Object> line : lines) {
            int productId = (Integer) line.get("id"); int qty = (Integer) line.get("cantidad");
            jdbc.update("insert into venta_detalle (venta_id, producto_id, cantidad, precio_unitario, subtotal) values (?, ?, ?, ?, ?)",
                    saleId, productId, qty, line.get("precioUnitario"), line.get("subtotal"));
            registrarMovimiento(productId, -qty, "SALIDA", "VENTA", sellerId, null, saleId, null, null);
        }
        return venta(saleId, sellerId, true);
    }
    @Transactional
    public Map<String, Object> anularVenta(int id, String motivo, int adminId, int verificationId) {
        Map<String, Object> current = venta(id, adminId, true);
        int changed = jdbc.update("""
                update ventas set estado = 'ANULADA', anulada_por_id = ?, anulada_en = now(), motivo_anulacion = ?
                where id = ? and estado = 'COMPLETADA'
                """, adminId, motivo, id);
        if (changed != 1) throw new ApiException(409, "La venta ya estaba anulada.");
        @SuppressWarnings("unchecked") List<Map<String, Object>> details = (List<Map<String, Object>>) current.get("detalles");
        for (Map<String, Object> d : details) {
            registrarMovimiento((Integer) d.get("productoId"), (Integer) d.get("cantidad"), "ENTRADA", "DEVOLUCION_VENTA",
                    adminId, verificationId, id, null, "Anulación de venta #" + id);
        }
        return venta(id, adminId, true);
    }

    // Users and profile
    public List<Map<String, Object>> usuarios() {
        List<Integer> ids = jdbc.query("select id from usuarios order by activo desc, nombres asc", (rs, row) -> rs.getInt(1));
        return ids.stream().map(this::usuarioPublico).toList();
    }
    @Transactional
    public Map<String, Object> crearUsuario(JsonNode body) {
        String first = texto(body, "nombres", 2, 60); String last = texto(body, "apellidos", 2, 60);
        String email = email(body.get("email")); String phone = body.has("telefono") ? textoOpcional(body, "telefono", 20) : null;
        int roleId = requiredId(body, "rolId"); requireActiveRole(roleId);
        String password = temporaryPassword();
        try {
            int id = jdbc.queryForObject("""
                    insert into usuarios (nombres, apellidos, email, telefono, password_hash, debe_cambiar_password, rol_id, activo,
                        creado_en, actualizado_en) values (?, ?, ?, ?, ?, true, ?, true, now(), now()) returning id
                    """, Integer.class, first, last, email, phone, passwords.encode(password), roleId);
            return Map.of("usuario", usuarioPublico(id), "credenciales", Map.of("email", email, "password", password));
        } catch (DataIntegrityViolationException exception) { throw new ApiException(409, "Ya existe un usuario con ese correo."); }
    }
    @Transactional
    public Map<String, Object> actualizarUsuario(int adminId, int id, JsonNode body) {
        Map<String, Object> current = usuario(id);
        if (id == adminId && (Boolean.FALSE.equals(booleanOrNull(body, "activo")) || body.has("rolId")))
            throw new ApiException(403, "No puedes desactivarte ni cambiar tu propio rol.");
        List<String> sets = new ArrayList<>(); List<Object> args = new ArrayList<>();
        if (body.has("nombres")) { sets.add("nombres = ?"); args.add(texto(body, "nombres", 2, 60)); }
        if (body.has("apellidos")) { sets.add("apellidos = ?"); args.add(texto(body, "apellidos", 2, 60)); }
        if (body.has("email")) { sets.add("email = ?"); args.add(email(body.get("email"))); }
        if (body.has("telefono")) { sets.add("telefono = ?"); args.add(textoOpcional(body, "telefono", 20)); }
        if (body.has("rolId")) { int roleId = requiredId(body, "rolId"); requireActiveRole(roleId); sets.add("rol_id = ?"); args.add(roleId); }
        if (body.has("activo")) { sets.add("activo = ?"); args.add(bool(body, "activo")); }
        if (sets.isEmpty()) throw new ApiException(400, "No hay cambios.");
        sets.add("actualizado_en = now()"); args.add(id);
        try { jdbc.update("update usuarios set " + String.join(", ", sets) + " where id = ?", args.toArray()); }
        catch (DataIntegrityViolationException exception) { throw new ApiException(409, "Ya existe un usuario con ese correo."); }
        return usuarioPublico(id);
    }
    @Transactional
    public Map<String, Object> restablecerAcceso(int adminId, int id) {
        if (id == adminId) throw new ApiException(403, "Cambia tu propia contraseña desde Mi perfil.");
        Map<String, Object> u = usuario(id); String password = temporaryPassword();
        jdbc.update("""
                update usuarios set password_hash = ?, debe_cambiar_password = true, intentos_fallidos = 0,
                    bloqueado_hasta = null, actualizado_en = now() where id = ?
                """, passwords.encode(password), id);
        jdbc.update("delete from rostros where usuario_id = ?", id);
        return Map.of("email", u.get("email"), "password", password);
    }
    public void desbloquear(int id) { usuario(id); jdbc.update("update usuarios set intentos_fallidos = 0, bloqueado_hasta = null where id = ?", id); }
    public Map<String, Object> perfil(int id) { return usuarioPublico(id); }
    @Transactional
    public Map<String, Object> actualizarPerfil(int id, JsonNode body) {
        Map<String, Object> existing = usuario(id);
        if (body.has("email")) {
            String email = email(body.get("email"));
            if (!email.equals(existing.get("email"))) verifyCurrentPassword(id, body.path("passwordActual").asText(""), "Para cambiar tu correo confirma tu contraseña actual.");
        }
        List<String> sets = new ArrayList<>(); List<Object> args = new ArrayList<>();
        if (body.has("nombres")) { sets.add("nombres = ?"); args.add(texto(body, "nombres", 2, 60)); }
        if (body.has("apellidos")) { sets.add("apellidos = ?"); args.add(texto(body, "apellidos", 2, 60)); }
        if (body.has("email")) { sets.add("email = ?"); args.add(email(body.get("email"))); }
        if (body.has("telefono")) { sets.add("telefono = ?"); args.add(textoOpcional(body, "telefono", 20)); }
        if (body.has("foto")) { sets.add("foto_perfil_url = ?"); args.add(saveImage(image(body.get("foto"), "foto"), "perfiles")); }
        if (sets.isEmpty()) throw new ApiException(400, "No hay cambios.");
        sets.add("actualizado_en = now()"); args.add(id);
        try { jdbc.update("update usuarios set " + String.join(", ", sets) + " where id = ?", args.toArray()); }
        catch (DataIntegrityViolationException exception) { throw new ApiException(409, "Ese correo ya está en uso."); }
        return usuarioPublico(id);
    }
    public void cambiarPassword(int id, JsonNode body) {
        String current = body.path("actual").asText(""); String next = newPassword(body, "nueva");
        verifyCurrentPassword(id, current, "La contraseña actual no es correcta.");
        jdbc.update("update usuarios set password_hash = ?, actualizado_en = now() where id = ?", passwords.encode(next), id);
    }

    // Roles
    public List<Map<String, Object>> roles() {
        List<Integer> ids = jdbc.query("select id from roles order by es_sistema desc, nombre asc", (rs, row) -> rs.getInt(1));
        return ids.stream().map(this::rol).toList();
    }
    public List<Map<String, Object>> modulos() {
        return jdbc.query("select id, clave, nombre, descripcion, orden from modulos order by orden asc", (rs, row) -> {
            Map<String, Object> m = new LinkedHashMap<>(); m.put("id", rs.getInt("id")); m.put("clave", rs.getString("clave"));
            m.put("nombre", rs.getString("nombre")); m.put("descripcion", rs.getString("descripcion")); m.put("orden", rs.getInt("orden")); return m;
        });
    }
    @Transactional
    public Map<String, Object> guardarRol(Integer id, JsonNode body) {
        Map<String, Object> current = id == null ? null : rol(id);
        String name = body.has("nombre") ? texto(body, "nombre", 2, 40) : null;
        String description = body.has("descripcion") ? textoOpcional(body, "descripcion", 160) : null;
        Boolean active = body.has("activo") ? bool(body, "activo") : null;
        List<String> modules = body.has("modulos") ? stringList(body.get("modulos"), 20) : null;
        if (id == null && modules == null) throw bad();
        if (id != null && !body.fieldNames().hasNext()) throw new ApiException(400, "No hay cambios.");
        if (current != null && Boolean.TRUE.equals(current.get("esSistema")) && (modules != null || Boolean.FALSE.equals(active)))
            throw new ApiException(409, "El rol Administrador siempre tiene todos los módulos y no se puede desactivar.");
        if (modules != null && !modules.contains("dashboard")) modules.add(0, "dashboard");
        if (modules != null && modules.isEmpty()) throw new ApiException(400, "Elige al menos un módulo.");
        try {
            int roleId;
            if (id == null) roleId = jdbc.queryForObject("insert into roles (nombre, descripcion, activo, es_sistema, creado_en, actualizado_en) values (?, ?, true, false, now(), now()) returning id", Integer.class, name, description);
            else {
                List<String> sets = new ArrayList<>(); List<Object> args = new ArrayList<>();
                if (body.has("nombre")) { sets.add("nombre = ?"); args.add(name); }
                if (body.has("descripcion")) { sets.add("descripcion = ?"); args.add(description); }
                if (body.has("activo")) { sets.add("activo = ?"); args.add(active); }
                if (!sets.isEmpty()) { sets.add("actualizado_en = now()"); args.add(id); jdbc.update("update roles set " + String.join(", ", sets) + " where id = ?", args.toArray()); }
                roleId = id;
            }
            if (modules != null) {
                jdbc.update("delete from rol_modulos where rol_id = ?", roleId);
                for (String module : modules) jdbc.update("insert into rol_modulos (rol_id, modulo_id) select ?, id from modulos where clave = ? on conflict do nothing", roleId, module);
            }
            return rol(roleId);
        } catch (DataIntegrityViolationException exception) { throw new ApiException(409, "Ya existe un rol con ese nombre."); }
    }
    @Transactional
    public void eliminarRol(int id) {
        Map<String, Object> role = rol(id);
        if (Boolean.TRUE.equals(role.get("esSistema"))) throw new ApiException(409, "El rol Administrador no se puede eliminar.");
        int count = (Integer) role.get("usuarios");
        if (count > 0) throw new ApiException(409, "No se puede eliminar: " + count + " usuario(s) tienen este rol.");
        jdbc.update("delete from roles where id = ?", id);
    }

    // Settings
    public Map<String, Object> configuracion() { return Map.of("umbral", threshold()); }
    public Map<String, Object> actualizarConfiguracion(JsonNode body) {
        int value = integer(body, "umbral", -1, 50, 99);
        jdbc.update("""
                insert into configuracion (clave, valor, actualizado_en) values ('umbral_similitud', ?, now())
                on conflict (clave) do update set valor = excluded.valor, actualizado_en = now()
                """, Integer.toString(value));
        return configuracion();
    }
    public double threshold() {
        String value = jdbc.query("select valor from configuracion where clave = 'umbral_similitud'", rs -> rs.next() ? rs.getString(1) : null);
        try { double threshold = Double.parseDouble(value); return threshold > 0 ? threshold : 80; }
        catch (RuntimeException exception) { return 80; }
    }

    // Verification audit and metrics
    public Map<String, Object> verificaciones(JsonNode q) {
        int page = integer(q, "pagina", 1, 1, Integer.MAX_VALUE); int size = integer(q, "porPagina", 20, 1, 100);
        Integer user = optionalId(q.get("usuarioId")); String type = q.path("tipo").asText("");
        if (!type.isEmpty() && !List.of("LOGIN", "ACCION_SENSIBLE").contains(type)) throw bad();
        String approved = q.path("aprobado").asText(""); if (!approved.isEmpty() && !List.of("true", "false").contains(approved)) throw bad();
        StringBuilder where = new StringBuilder(" where 1=1"); List<Object> args = new ArrayList<>();
        if (user != null) { where.append(" and v.usuario_id = ?"); args.add(user); }
        if (!type.isEmpty()) { where.append(" and v.tipo = ?::\"TipoVerificacion\""); args.add(type); }
        if (!approved.isEmpty()) { where.append(" and v.aprobado = ?"); args.add(Boolean.parseBoolean(approved)); }
        int total = jdbc.queryForObject("select count(*) from verificaciones_faciales v" + where, Integer.class, args.toArray());
        List<Object> pagArgs = new ArrayList<>(args); pagArgs.add(size); pagArgs.add((page - 1) * size);
        List<Map<String, Object>> items = jdbc.query("""
                select v.*, u.nombres, u.apellidos, u.email from verificaciones_faciales v join usuarios u on u.id = v.usuario_id
                """ + where + " order by v.creado_en desc limit ? offset ?", (rs, row) -> verificationRow(rs), pagArgs.toArray());
        return pagina(items, total, page, size);
    }
    public Map<String, Object> metricas(int days) {
        if (days < 1 || days > 365) throw bad();
        Timestamp from = Timestamp.from(startDay(days - 1));
        Map<String, Object> metrics = jdbc.query("""
                select count(*)::int total, count(*) filter (where aprobado)::int aprobadas,
                    coalesce(avg(similitud) filter (where aprobado), 0)::float8 similitud_aprobadas,
                    coalesce(avg(similitud) filter (where not aprobado), 0)::float8 similitud_rechazadas,
                    coalesce(avg(tiempo_ms), 0)::float8 tiempo_promedio_ms,
                    coalesce(avg(calidad), 0)::float8 calidad_promedio
                from verificaciones_faciales where creado_en >= ?
                """, rs -> {
            Map<String, Object> out = new LinkedHashMap<>(); rs.next(); out.put("total", rs.getInt("total")); out.put("aprobadas", rs.getInt("aprobadas"));
            out.put("similitudAprobadas", rs.getDouble("similitud_aprobadas")); out.put("similitudRechazadas", rs.getDouble("similitud_rechazadas"));
            out.put("tiempoPromedioMs", rs.getDouble("tiempo_promedio_ms")); out.put("calidadPromedio", rs.getDouble("calidad_promedio")); return out;
        }, from);
        List<Map<String, Object>> perDay = jdbc.query("""
                select to_char(creado_en - interval '5 hours', 'YYYY-MM-DD') dia,
                    count(*) filter (where aprobado)::int aprobadas, count(*) filter (where not aprobado)::int rechazadas
                from verificaciones_faciales where creado_en >= ? group by 1 order by 1
                """, (rs, row) -> Map.of("dia", rs.getString("dia"), "aprobadas", rs.getInt("aprobadas"), "rechazadas", rs.getInt("rechazadas")), from);
        metrics.put("porDia", perDay); return metrics;
    }

    // Dashboard
    public Map<String, Object> dashboard(int userId, boolean admin, List<String> modules) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("inventario", modules.contains("productos") || modules.contains("inventario") ? inventarioDashboard() : null);
        out.put("ventas", modules.contains("ventas") ? ventasDashboard(admin ? null : userId) : null);
        out.put("ia", modules.contains("verificaciones") ? metricas(30) : null);
        return out;
    }
    private Map<String, Object> inventarioDashboard() {
        Map<String, Object> out = jdbc.query("""
                select count(*)::int productos, coalesce(sum(stock * costo), 0)::float8 valor_inventario,
                    count(*) filter (where stock <= stock_minimo)::int stock_bajo,
                    count(*) filter (where stock = 0)::int agotados
                from productos where activo = true
                """, rs -> {
            rs.next(); Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("productos", rs.getInt("productos")); summary.put("valorInventario", rs.getDouble("valor_inventario"));
            summary.put("conStockBajo", rs.getInt("stock_bajo")); summary.put("agotados", rs.getInt("agotados")); return summary;
        });
        List<Map<String, Object>> low = jdbc.query("select id, nombre, sku, stock, stock_minimo from productos where activo = true and stock <= stock_minimo order by stock asc limit 6",
                (rs, row) -> Map.of("id", rs.getInt("id"), "nombre", rs.getString("nombre"), "sku", rs.getString("sku"), "stock", rs.getInt("stock"), "stockMinimo", rs.getInt("stock_minimo")));
        int today = jdbc.queryForObject("select count(*) from movimientos_inventario where creado_en >= ? and motivo <> 'VENTA'::\"MotivoMovimiento\"", Integer.class, Timestamp.from(startDay(0)));
        out.put("stockBajo", low); out.put("movimientosHoy", today); return out;
    }
    private Map<String, Object> ventasDashboard(Integer sellerId) {
        Instant start = startDay(6); List<Map<String, Object>> rows = jdbc.query("""
                select total, creado_en from ventas where estado = 'COMPLETADA' and creado_en >= ?
                """ + (sellerId == null ? "" : " and vendedor_id = ?"), (rs, row) -> Map.of("total", rs.getBigDecimal("total"), "creadoEn", rs.getTimestamp("creado_en")),
                sellerId == null ? new Object[]{Timestamp.from(start)} : new Object[]{Timestamp.from(start), sellerId});
        List<Map<String, Object>> days = new ArrayList<>(); LocalDate today = LocalDate.now(LIMA);
        for (int i = 6; i >= 0; i--) days.add(new LinkedHashMap<>(Map.of("dia", today.minusDays(i).toString(), "cantidad", 0, "total", 0.0)));
        Map<String, Map<String, Object>> byDate = new LinkedHashMap<>(); days.forEach(d -> byDate.put((String) d.get("dia"), d));
        for (Map<String, Object> row : rows) {
            String day = ((Timestamp) row.get("creadoEn")).toInstant().atZone(LIMA).toLocalDate().toString();
            Map<String, Object> item = byDate.get(day); if (item != null) {
                item.put("cantidad", (Integer) item.get("cantidad") + 1);
                item.put("total", Math.round(((Double) item.get("total") + ((BigDecimal) row.get("total")).doubleValue()) * 100) / 100d);
            }
        }
        Map<String, Object> result = new LinkedHashMap<>(); result.put("hoy", days.get(days.size() - 1)); result.put("semana", days); result.put("soloPropias", sellerId != null); return result;
    }

    private Map<String, Object> usuario(int id) {
        Map<String, Object> u = jdbc.query("""
                select u.*, r.nombre rol_nombre, r.es_sistema rol_sistema from usuarios u join roles r on r.id = u.rol_id where u.id = ?
                """, rs -> rs.next() ? userPublic(rs) : null, id);
        if (u == null) throw new ApiException(404, "El usuario no existe."); return u;
    }
    private Map<String, Object> usuarioPublico(int id) { return usuario(id); }
    private Map<String, Object> userPublic(ResultSet rs) throws SQLException {
        Map<String, Object> role = Map.of("id", rs.getInt("rol_id"), "nombre", rs.getString("rol_nombre"), "esSistema", rs.getBoolean("rol_sistema"));
        Map<String, Object> face = jdbc.query("select foto_url, registrado_en from rostros where usuario_id = ?", faceRs -> {
            if (!faceRs.next()) return null; Map<String, Object> data = new LinkedHashMap<>(); data.put("fotoUrl", faceRs.getString(1)); data.put("registradoEn", faceRs.getTimestamp(2)); return data;
        }, rs.getInt("id"));
        Timestamp blocked = rs.getTimestamp("bloqueado_hasta"); if (blocked != null && !blocked.toInstant().isAfter(Instant.now())) blocked = null;
        Map<String, Object> out = new LinkedHashMap<>(); out.put("id", rs.getInt("id")); out.put("nombres", rs.getString("nombres"));
        out.put("apellidos", rs.getString("apellidos")); out.put("nombreCompleto", rs.getString("nombres") + " " + rs.getString("apellidos"));
        out.put("email", rs.getString("email")); out.put("telefono", rs.getString("telefono")); out.put("fotoPerfilUrl", rs.getString("foto_perfil_url"));
        out.put("activo", rs.getBoolean("activo")); out.put("bloqueadoHasta", blocked); out.put("debeCambiarPassword", rs.getBoolean("debe_cambiar_password"));
        out.put("rol", role); out.put("rostro", face); out.put("creadoEn", rs.getTimestamp("creado_en")); return out;
    }
    private Map<String, Object> rol(int id) {
        Map<String, Object> r = jdbc.query("select * from roles where id = ?", rs -> {
            if (!rs.next()) return null; Map<String, Object> out = new LinkedHashMap<>(); out.put("id", rs.getInt("id")); out.put("nombre", rs.getString("nombre"));
            out.put("descripcion", rs.getString("descripcion")); out.put("esSistema", rs.getBoolean("es_sistema")); out.put("activo", rs.getBoolean("activo"));
            out.put("creadoEn", rs.getTimestamp("creado_en")); out.put("actualizadoEn", rs.getTimestamp("actualizado_en")); return out;
        }, id);
        if (r == null) throw new ApiException(404, "El rol no existe.");
        List<String> modules = jdbc.query("select m.clave from rol_modulos rm join modulos m on m.id = rm.modulo_id where rm.rol_id = ? order by m.orden", (rs, row) -> rs.getString(1), id);
        int users = jdbc.queryForObject("select count(*) from usuarios where rol_id = ?", Integer.class, id);
        r.put("modulos", modules); r.put("usuarios", users); return r;
    }
    private void requireActiveRole(int id) {
        Boolean active = jdbc.query("select activo from roles where id = ?", rs -> rs.next() ? rs.getBoolean(1) : null, id);
        if (!Boolean.TRUE.equals(active)) throw new ApiException(404, "El rol no existe o está inactivo.");
    }
    private void verifyCurrentPassword(int id, String current, String message) {
        String hash = jdbc.query("select password_hash from usuarios where id = ?", rs -> rs.next() ? rs.getString(1) : null, id);
        if (hash == null || current == null || current.isEmpty() || !passwords.matches(current, hash)) throw new ApiException(401, message);
    }
    private String temporaryPassword() {
        StringBuilder out = new StringBuilder(12); byte[] bytes = new byte[12]; random.nextBytes(bytes);
        for (byte value : bytes) out.append(ALPHABET.charAt((value & 0xff) % ALPHABET.length())); return out.toString();
    }
    private List<Map<String, Object>> resumenProductos(String search, boolean activeOnly, int limit) {
        String sql = """
                select p.id, p.sku, p.nombre, p.precio, p.stock, p.stock_minimo, p.imagen_url, p.activo, c.nombre categoria_nombre
                from productos p left join categorias c on c.id = p.categoria_id where 1=1
                """ + (activeOnly ? " and p.activo = true" : "") + (search == null || search.isBlank() ? "" : " and (p.nombre ilike ? or p.sku ilike ?)") + " order by p.nombre asc limit ?";
        List<Object> args = new ArrayList<>(); if (search != null && !search.isBlank()) { args.add("%" + search + "%"); args.add("%" + search + "%"); } args.add(limit);
        return jdbc.query(sql, (rs, row) -> {
            Map<String, Object> p = new LinkedHashMap<>(); p.put("id", rs.getInt("id")); p.put("sku", rs.getString("sku")); p.put("nombre", rs.getString("nombre"));
            p.put("precio", rs.getBigDecimal("precio")); p.put("stock", rs.getInt("stock")); p.put("stockMinimo", rs.getInt("stock_minimo"));
            p.put("imagenUrl", rs.getString("imagen_url")); p.put("activo", rs.getBoolean("activo"));
            String category = rs.getString("categoria_nombre"); p.put("categoria", category == null ? null : Map.of("nombre", category)); return p;
        }, args.toArray());
    }
    private Map<String, Object> ventaResumen(ResultSet rs) throws SQLException {
        Map<String, Object> out = ventaBase(rs); out.put("vendedor", Map.of("nombres", rs.getString("nombres"), "apellidos", rs.getString("apellidos")));
        out.put("_count", Map.of("detalles", rs.getInt("detalle_count"))); return out;
    }
    private Map<String, Object> ventaCompleta(ResultSet rs) throws SQLException {
        Map<String, Object> out = ventaBase(rs); out.put("vendedor", Map.of("id", rs.getInt("vendedor_id"), "nombres", rs.getString("vendedor_nombres"), "apellidos", rs.getString("vendedor_apellidos")));
        Integer annulBy = nullableInt(rs, "anulada_por_id");
        out.put("anuladaPor", annulBy == null ? null : Map.of("nombres", rs.getString("anulador_nombres"), "apellidos", rs.getString("anulador_apellidos")));
        return out;
    }
    private Map<String, Object> ventaBase(ResultSet rs) throws SQLException {
        Map<String, Object> out = new LinkedHashMap<>(); out.put("id", rs.getInt("id")); out.put("vendedorId", rs.getInt("vendedor_id"));
        out.put("total", rs.getBigDecimal("total")); out.put("estado", rs.getString("estado")); out.put("anuladaPorId", nullableInt(rs, "anulada_por_id"));
        out.put("anuladaEn", rs.getTimestamp("anulada_en")); out.put("motivoAnulacion", rs.getString("motivo_anulacion")); out.put("creadoEn", rs.getTimestamp("creado_en")); return out;
    }
    private Map<String, Object> verificationRow(ResultSet rs) throws SQLException {
        Map<String, Object> v = new LinkedHashMap<>(); v.put("id", rs.getInt("id")); v.put("usuarioId", rs.getInt("usuario_id")); v.put("tipo", rs.getString("tipo"));
        v.put("accion", rs.getString("accion")); v.put("aprobado", rs.getBoolean("aprobado")); v.put("similitud", rs.getDouble("similitud"));
        v.put("umbral", rs.getDouble("umbral")); v.put("calidad", rs.getObject("calidad") == null ? null : rs.getDouble("calidad"));
        v.put("tiempoMs", nullableInt(rs, "tiempo_ms")); v.put("intento", rs.getInt("intento")); v.put("fotogramas", rs.getInt("fotogramas"));
        v.put("porFotograma", rs.getObject("por_fotograma")); v.put("detalle", rs.getString("detalle")); v.put("consumidaEn", rs.getTimestamp("consumida_en"));
        v.put("creadoEn", rs.getTimestamp("creado_en")); v.put("usuario", Map.of("nombres", rs.getString("nombres"), "apellidos", rs.getString("apellidos"), "email", rs.getString("email"))); return v;
    }

    private String saveImage(String data, String folder) {
        if (data == null) return null; int comma = data.indexOf(','); if (!data.startsWith("data:image/") || comma < 0) throw new ApiException(400, "Imagen inválida.");
        try { Path directory = storageDir.resolve(folder); Files.createDirectories(directory); String name = UUID.randomUUID() + ".jpg";
            Files.write(directory.resolve(name), Base64.getDecoder().decode(data.substring(comma + 1))); return "/uploads/" + folder + "/" + name;
        } catch (IOException | IllegalArgumentException exception) { throw new ApiException(400, "Imagen inválida."); }
    }
    private String image(JsonNode node, String field) {
        if (node == null || node.isNull()) return null;
        if (!node.isTextual() || !node.asText().startsWith("data:image/")) throw new ApiException(400, "Imagen inválida."); return node.asText();
    }
    private String texto(JsonNode body, String field, int min, int max) {
        JsonNode node = body == null ? null : body.get(field); if (node == null || !node.isTextual()) throw bad(); String value = node.asText().trim();
        if (value.length() < min) throw new ApiException(400, "Mínimo " + min + " caracteres."); if (value.length() > max) throw new ApiException(400, "Máximo " + max + " caracteres."); return value;
    }
    private String textoOpcional(JsonNode body, String field, int max) {
        JsonNode node = body == null ? null : body.get(field); if (node == null || node.isNull()) return null; if (!node.isTextual()) throw bad();
        String value = node.asText().trim(); if (value.length() > max) throw bad(); return value.isEmpty() ? null : value;
    }
    private String email(JsonNode node) {
        if (node == null || !node.isTextual()) throw new ApiException(400, "Correo inválido."); String value = node.asText().trim().toLowerCase();
        if (!value.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) throw new ApiException(400, "Correo inválido."); return value;
    }
    private String emailOpcional(JsonNode node) { if (node == null || node.isNull() || node.asText().isBlank()) return null; return email(node); }
    private String ruc(JsonNode node) {
        if (node == null || node.isNull() || node.asText().isBlank()) return null; String value = node.asText().trim();
        if (!value.matches("\\d{11}")) throw new ApiException(400, "El RUC debe tener 11 dígitos."); return value;
    }
    private BigDecimal money(JsonNode node, boolean required) {
        if (node == null || node.isNull()) { if (required) throw bad(); return null; }
        try { BigDecimal value = new BigDecimal(node.asText()); if (value.signum() < 0 || value.compareTo(new BigDecimal("999999.99")) > 0 || value.remainder(new BigDecimal(".01")).compareTo(BigDecimal.ZERO) != 0) throw bad(); return value; }
        catch (NumberFormatException exception) { throw bad(); }
    }
    private String newPassword(JsonNode body, String name) {
        String value = body.path(name).asText(""); if (value.length() < 8) throw new ApiException(400, "Mínimo 8 caracteres.");
        if (value.length() > 72 || !value.matches("(?s).*[A-Za-z].*") || !value.matches("(?s).*\\d.*")) throw bad(); return value;
    }
    private boolean bool(JsonNode body, String field) { JsonNode n = body.get(field); if (n == null || !n.isBoolean()) throw bad(); return n.asBoolean(); }
    private Boolean booleanOrNull(JsonNode body, String field) { return body.has(field) ? bool(body, field) : null; }
    private int integer(JsonNode body, String field, int defaultValue, int min, int max) {
        JsonNode node = body == null ? null : body.get(field); if (node == null && defaultValue >= 0) return defaultValue; if (node == null || node.isNull()) throw bad();
        try { int value = Integer.parseInt(node.asText()); if (value < min || value > max) throw bad(); return value; } catch (NumberFormatException e) { throw bad(); }
    }
    private int requiredId(JsonNode body, String field) { Integer id = optionalId(body == null ? null : body.get(field)); if (id == null) throw bad(); return id; }
    private Integer optionalId(JsonNode node) { if (node == null || node.isNull() || node.asText().isBlank()) return null; try { int id = Integer.parseInt(node.asText()); if (id < 1) throw bad(); return id; } catch (NumberFormatException e) { throw bad(); } }
    private List<String> stringList(JsonNode node, int max) {
        if (node == null || !node.isArray() || node.size() > max) throw bad(); List<String> list = new ArrayList<>();
        for (JsonNode value : node) { if (!value.isTextual()) throw bad(); list.add(value.asText()); } return list;
    }
    private Instant date(JsonNode node) {
        if (node == null || node.isNull() || node.asText().isBlank()) return null;
        try { String value = node.asText(); if (value.length() == 10) return LocalDate.parse(value).atStartOfDay(ZoneId.of("UTC")).toInstant(); return Instant.parse(value); }
        catch (DateTimeParseException exception) { throw bad(); }
    }
    private Instant startDay(int daysBack) { return LocalDate.now(LIMA).minusDays(daysBack).atStartOfDay(LIMA).toInstant(); }
    private Integer nullableInt(ResultSet rs, String column) throws SQLException { int value = rs.getInt(column); return rs.wasNull() ? null : value; }
    private Map<String, Object> pagina(List<?> items, int total, int page, int size) { return Map.of("items", items, "total", total, "pagina", page, "porPagina", size, "paginas", Math.max(1, (int) Math.ceil(total / (double) size))); }
    private ApiException bad() { return new ApiException(400, "Datos inválidos."); }
}
