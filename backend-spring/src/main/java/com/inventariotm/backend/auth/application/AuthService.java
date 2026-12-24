package com.inventariotm.backend.auth.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.inventariotm.backend.shared.http.ApiException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private static final int MIN_FOTOGRAMAS = 5;
    private static final int MAX_FOTOGRAMAS = 30;
    private static final int MUESTRAS_REGISTRO = 5;
    private static final int MAX_INTENTOS = 3;
    private static final int BLOQUEO_MINUTOS = 5;
    private static final int SESION_MINUTOS = 480;
    private static final int PRE_MINUTOS = 10;
    private static final int ACCION_MINUTOS = 2;
    private static final double UMBRAL_DEFECTO = 80;
    private static final List<String> ACCIONES = List.of(
            "productos:cambiar-precio", "productos:cambiar-estado", "proveedores:cambiar-estado",
            "inventario:merma", "inventario:ajuste", "ventas:anular", "usuarios:editar",
            "usuarios:restablecer", "roles:guardar", "roles:eliminar", "configuracion:editar");

    private final JdbcTemplate jdbc;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder(10);
    private final TokenService tokens;
    private final ObjectMapper mapper;
    private final byte[] faceKey;
    private final Path storageDir;
    private final boolean cookieSecure;
    private final SecureRandom random = new SecureRandom();

    public AuthService(JdbcTemplate jdbc, TokenService tokens, ObjectMapper mapper,
                       @Value("${app.face-encryption-key}") String faceEncryptionKey,
                       @Value("${app.storage-dir}") String storageDir,
                       @Value("${app.cookie-secure:false}") boolean cookieSecure) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.mapper = mapper;
        this.faceKey = Base64.getDecoder().decode(faceEncryptionKey);
        if (faceKey.length != 32) throw new IllegalArgumentException("FACE_ENCRYPTION_KEY debe ser de 32 bytes en base64");
        this.storageDir = Path.of(storageDir).toAbsolutePath().normalize();
        this.cookieSecure = cookieSecure;
    }

    public Map<String, Object> sesion(String sessionToken, String preToken) {
        Map<String, Object> usuario = usuarioDeSesion(sessionToken);
        Jwt pre = usuario == null ? tokens.verificar(preToken, "pre") : null;
        Map<String, Object> pendiente = null;
        if (pre != null) {
            Integer userId = userId(pre);
            Map<String, Object> info = usuarioPorId(userId, false);
            if (info != null) pendiente = Map.of("etapa", pre.getClaimAsString("etapa"),
                    "nombres", info.get("nombres"), "email", info.get("email"));
        }
        Timestamp expiraEn = usuario == null ? null : expiraSesion(sessionToken);
        Map<String, Object> config = new LinkedHashMap<>();
        config.put("umbral", umbral());
        config.put("minFotogramas", MIN_FOTOGRAMAS);
        config.put("muestrasRegistro", MUESTRAS_REGISTRO);
        config.put("maxIntentos", MAX_INTENTOS);
        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("usuario", usuario);
        respuesta.put("pendiente", pendiente);
        respuesta.put("requiereRegistroInicial", usuario == null && pendiente == null && contarUsuarios() == 0);
        respuesta.put("expiraEn", expiraEn);
        respuesta.put("config", config);
        return respuesta;
    }

    @Transactional
    public Map<String, Object> registroInicial(JsonNode datos) {
        String nombres = texto(datos, "nombres", 2, 60);
        String apellidos = texto(datos, "apellidos", 2, 60);
        String email = email(datos, "email");
        String password = nuevaPassword(datos, "password");
        if (contarUsuarios() > 0) throw new ApiException(409, "El sistema ya tiene usuarios registrados.");
        Integer rolId = jdbc.query("select id from roles where es_sistema = true order by id limit 1",
                rs -> rs.next() ? rs.getInt(1) : null);
        if (rolId == null) throw new ApiException(500, "No se encontró el rol Administrador.");
        try {
            Integer id = jdbc.queryForObject("""
                    insert into usuarios (nombres, apellidos, email, password_hash, rol_id, creado_en, actualizado_en)
                    values (?, ?, ?, ?, ?, now(), now()) returning id
                    """, Integer.class, nombres, apellidos, email, passwords.encode(password), rolId);
            return Map.of("usuarioId", id, "etapa", "registrar-rostro");
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(409, "Ya existe un usuario con ese correo.");
        }
    }

    public Map<String, Object> login(JsonNode datos) {
        String email = email(datos, "email");
        String password = required(datos, "password", "Ingresa tu contraseña.");
        UserRow user = usuarioPorEmail(email);
        asegurarNoBloqueado(user);
        boolean correcta = user != null && passwords.matches(password, user.passwordHash());
        if (!correcta) {
            if (user != null) registrarFallo(user.id());
            throw new ApiException(401, "Correo o contraseña incorrectos.");
        }
        if (!user.activo() || !user.rolActivo()) throw new ApiException(403, "Tu cuenta está desactivada. Contacta al administrador.");
        boolean tieneRostro = Boolean.TRUE.equals(jdbc.queryForObject(
                "select exists(select 1 from rostros where usuario_id = ?)", Boolean.class, user.id()));
        return Map.of("usuarioId", user.id(), "etapa", tieneRostro ? etapaFinal(user) : "registrar-rostro");
    }

    @Transactional
    public Map<String, Object> registrarRostro(Integer userId, JsonNode datos) {
        UserRow user = usuarioPorIdAuth(userId);
        if (Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from rostros where usuario_id = ?)", Boolean.class, userId))) {
            throw new ApiException(409, "Ya tienes un rostro registrado.");
        }
        List<List<Double>> muestras = embeddings(datos.get("muestras"), MUESTRAS_REGISTRO, MUESTRAS_REGISTRO);
        String fotoUrl = guardarFoto(datos.path("foto").isTextual() ? datos.get("foto").asText() : null);
        String encrypted = cifrar(muestras);
        jdbc.update("""
                insert into rostros (usuario_id, embeddings_cifrados, muestras, foto_url, registrado_por_id, registrado_en)
                values (?, ?, ?, ?, ?, now())
                """, userId, encrypted, muestras.size(), fotoUrl, userId);
        return Map.of("etapa", etapaFinal(user));
    }

    public Map<String, Object> loginRostro(JsonNode datos) {
        Capture capture = captura(datos);
        List<RostroRow> rostros = jdbc.query("""
                select r.usuario_id, r.embeddings_cifrados from rostros r
                join usuarios u on u.id = r.usuario_id join roles ro on ro.id = u.rol_id
                where u.activo = true and ro.activo = true
                """, (rs, row) -> new RostroRow(rs.getInt(1), rs.getString(2)));
        if (rostros.isEmpty()) throw new ApiException(409, "Aún no hay rostros registrados. Ingresa con tu correo y contraseña.");
        Match best = null;
        long started = System.nanoTime();
        for (RostroRow rostro : rostros) {
            Match match = comparar(capture.frames(), descifrar(rostro.encrypted()), rostro.userId());
            if (best == null || match.similitud() > best.similitud()) best = match;
        }
        UserRow user = usuarioPorIdAuth(best.userId());
        asegurarNoBloqueado(user);
        long elapsed = Math.round((System.nanoTime() - started) / 1_000_000d);
        Verification verification = guardarVerificacion(user.id(), "LOGIN", null, best, capture, elapsed,
                best.similitud() >= umbral() ? "Rostro verificado" : "Rostro no reconocido");
        boolean aprobado = verification.similitud() >= verification.umbral();
        if (aprobado) reiniciarIntentos(user.id());
        Map<String, Object> result = resultado(verification, capture, aprobado);
        if (aprobado) {
            result.put("nombres", user.nombres());
            result.put("etapa", etapaFinal(user));
            result.put("usuarioId", user.id());
        }
        return result;
    }

    @Transactional
    public Map<String, Object> cambiarPassword(Integer userId, JsonNode datos) {
        String password = nuevaPassword(datos, "nueva");
        jdbc.update("update usuarios set password_hash = ?, debe_cambiar_password = false, actualizado_en = now() where id = ?",
                passwords.encode(password), userId);
        return Map.of("etapa", "completo");
    }

    public Map<String, Object> verificarAccion(Integer userId, JsonNode datos) {
        String accion = required(datos, "accion", "Acción inválida.");
        if (!ACCIONES.contains(accion)) throw new ApiException(400, "Datos inválidos.");
        Capture capture = captura(datos);
        String encrypted = jdbc.query("select embeddings_cifrados from rostros where usuario_id = ?",
                rs -> rs.next() ? rs.getString(1) : null, userId);
        if (encrypted == null) throw new ApiException(409, "No tienes un rostro registrado.");
        long started = System.nanoTime();
        Match match = comparar(capture.frames(), descifrar(encrypted), userId);
        long elapsed = Math.round((System.nanoTime() - started) / 1_000_000d);
        Verification verification = guardarVerificacion(userId, "ACCION_SENSIBLE", accion, match, capture,
                elapsed, "Similitud por debajo del umbral");
        boolean aprobado = verification.similitud() >= verification.umbral();
        String token = aprobado ? tokens.firmar("accion", Map.of("sub", userId, "vid", verification.id(), "accion", accion), ACCION_MINUTOS) : null;
        Map<String, Object> result = resultado(verification, capture, aprobado);
        result.put("token", token);
        return result;
    }

    @Transactional
    public Integer consumirAccion(String token, Integer userId, String accion) {
        Jwt jwt = tokens.verificar(token, "accion");
        if (jwt == null || !String.valueOf(userId).equals(String.valueOf(jwt.getClaims().get("sub")))
                || !accion.equals(jwt.getClaimAsString("accion"))) {
            throw new ApiException(403, "Esta acción requiere verificación facial.");
        }
        Integer verificationId;
        try { verificationId = Integer.valueOf(String.valueOf(jwt.getClaims().get("vid"))); }
        catch (RuntimeException exception) { throw new ApiException(403, "Esta acción requiere verificación facial."); }
        int consumed = jdbc.update("""
                update verificaciones_faciales set consumida_en = now()
                where id = ? and usuario_id = ? and tipo = 'ACCION_SENSIBLE' and aprobado = true
                  and consumida_en is null and creado_en >= now() - interval '2 minutes'
                """, verificationId, userId);
        if (consumed != 1) throw new ApiException(403, "Esta acción requiere verificación facial.");
        return verificationId;
    }

    @Transactional
    public String abrirSesion(Integer userId, String ip, String agente) {
        Instant now = Instant.now();
        Instant expires = now.plusSeconds(SESION_MINUTOS * 60L);
        jdbc.update("update sesiones set activa = false, cerrada_en = now(), motivo_cierre = 'NUEVA_SESION' where usuario_id = ? and activa = true", userId);
        String id = UUID.randomUUID().toString();
        jdbc.update("""
                insert into sesiones (id, usuario_id, activa, creada_en, expira_en, ip, agente)
                values (?, ?, true, ?, ?, ?, ?)
                """, id, userId, Timestamp.from(now), Timestamp.from(expires), ip, agente == null ? null : agente.substring(0, Math.min(300, agente.length())));
        return tokens.firmar("sesion", Map.of("sub", userId, "sid", id), SESION_MINUTOS);
    }

    public Map<String, Object> validarSesion(String token) {
        Session session = sesionValida(token);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("activa", true);
        result.put("expiraEn", session.expiraEn());
        return result;
    }

    public void cerrarSesion(String token) {
        Jwt jwt = tokens.verificar(token, "sesion");
        if (jwt != null && jwt.getClaimAsString("sid") != null) {
            jdbc.update("update sesiones set activa = false, cerrada_en = now(), motivo_cierre = 'LOGOUT' where id = ? and activa = true", jwt.getClaimAsString("sid"));
        }
    }

    public String tokenPre(String token) { return token; }
    public boolean secureCookie() { return cookieSecure; }
    public String firmarPre(Integer userId, String etapa) { return tokens.firmar("pre", Map.of("sub", userId, "etapa", etapa), PRE_MINUTOS); }
    public Integer usuarioEtapa(String preToken, String etapa) {
        Jwt jwt = tokens.verificar(preToken, "pre");
        if (jwt == null || !etapa.equals(jwt.getClaimAsString("etapa"))) {
            throw new ApiException(401, "Tu ingreso expiró. Vuelve a escribir tus credenciales.");
        }
        return userId(jwt);
    }

    public Timestamp expiraSesion(String token) {
        Session session = sesionValida(token);
        return Timestamp.from(session.expiraEn());
    }

    public Map<String, Object> usuarioDeSesion(String token) {
        if (token == null) return null;
        try {
            Session session = sesionValida(token);
            return usuarioPorId(session.userId(), true);
        } catch (ApiException exception) {
            return null;
        }
    }

    public double umbral() {
        String value = jdbc.query("select valor from configuracion where clave = 'umbral_similitud'",
                rs -> rs.next() ? rs.getString(1) : null);
        try {
            double parsed = Double.parseDouble(value);
            return parsed > 0 ? parsed : UMBRAL_DEFECTO;
        } catch (RuntimeException exception) {
            return UMBRAL_DEFECTO;
        }
    }

    private Session sesionValida(String token) {
        if (token == null) throw new ApiException(401, "Debes iniciar sesión.");
        Jwt jwt = tokens.verificar(token, "sesion");
        if (jwt == null || jwt.getClaimAsString("sid") == null) throw new ApiException(401, "Tu sesión expiró. Vuelve a ingresar.");
        Session session = jdbc.query("""
                select s.usuario_id, s.activa, s.expira_en, s.motivo_cierre, u.activo, u.rol_id, r.activo as rol_activo
                from sesiones s join usuarios u on u.id = s.usuario_id join roles r on r.id = u.rol_id
                where s.id = ?
                """, rs -> rs.next() ? new Session(rs.getInt("usuario_id"), rs.getBoolean("activa"),
                rs.getTimestamp("expira_en").toInstant(), rs.getString("motivo_cierre"), rs.getBoolean("activo") && rs.getBoolean("rol_activo")) : null,
                jwt.getClaimAsString("sid"));
        if (session == null || !String.valueOf(session.userId()).equals(String.valueOf(jwt.getClaims().get("sub")))) {
            throw new ApiException(401, "Tu sesión expiró. Vuelve a ingresar.");
        }
        if (!session.activa()) {
            throw new ApiException(401, "NUEVA_SESION".equals(session.motivoCierre())
                    ? "Tu sesión se cerró porque se inició sesión con tu cuenta en otro dispositivo."
                    : "Tu sesión fue cerrada. Vuelve a ingresar.");
        }
        if (!session.expiraEn().isAfter(Instant.now())) throw new ApiException(401, "Tu sesión expiró. Vuelve a ingresar.");
        if (!session.usuarioActivo()) throw new ApiException(401, "Tu cuenta no está activa.");
        return session;
    }

    private Map<String, Object> usuarioPorId(Integer id, boolean withModules) {
        if (id == null) return null;
        UserRow user = usuarioPorIdAuth(id);
        if (user == null) return null;
        Map<String, Object> role = new LinkedHashMap<>();
        role.put("id", user.rolId()); role.put("nombre", user.rolNombre()); role.put("esSistema", user.rolSistema());
        Timestamp blocked = user.bloqueadoHasta() != null && user.bloqueadoHasta().toInstant().isAfter(Instant.now()) ? user.bloqueadoHasta() : null;
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", user.id()); result.put("nombres", user.nombres()); result.put("apellidos", user.apellidos());
        result.put("nombreCompleto", user.nombres() + " " + user.apellidos()); result.put("email", user.email());
        result.put("telefono", user.telefono()); result.put("fotoPerfilUrl", user.fotoPerfilUrl());
        result.put("activo", user.activo() && user.rolActivo()); result.put("bloqueadoHasta", blocked);
        result.put("debeCambiarPassword", user.debeCambiarPassword()); result.put("rol", role);
        result.put("rostro", rostroInfo(id)); result.put("creadoEn", user.creadoEn()); result.put("esAdmin", user.rolSistema());
        if (withModules) result.put("modulos", modulos(user.rolId()));
        return result;
    }

    private Map<String, Object> rostroInfo(Integer id) {
        return jdbc.query("select foto_url, registrado_en from rostros where usuario_id = ?", rs -> {
            if (!rs.next()) return null;
            Map<String, Object> face = new LinkedHashMap<>(); face.put("fotoUrl", rs.getString(1)); face.put("registradoEn", rs.getTimestamp(2)); return face;
        }, id);
    }

    private List<String> modulos(Integer rolId) {
        return jdbc.query("""
                select m.clave from rol_modulos rm join modulos m on m.id = rm.modulo_id
                where rm.rol_id = ? order by m.orden
                """, (rs, row) -> rs.getString(1), rolId);
    }

    private UserRow usuarioPorEmail(String email) {
        return userQuery("where u.email = ?", email);
    }
    private UserRow usuarioPorIdAuth(Integer id) {
        return userQuery("where u.id = ?", id);
    }
    private UserRow userQuery(String where, Object value) {
        return jdbc.query("""
                select u.id, u.nombres, u.apellidos, u.email, u.telefono, u.foto_perfil_url, u.password_hash,
                    u.debe_cambiar_password, u.activo, u.intentos_fallidos, u.bloqueado_hasta, u.creado_en,
                    r.id rol_id, r.nombre rol_nombre, r.es_sistema rol_sistema, r.activo rol_activo
                from usuarios u join roles r on r.id = u.rol_id
                """ + where, rs -> rs.next() ? new UserRow(rs.getInt("id"), rs.getString("nombres"), rs.getString("apellidos"),
                rs.getString("email"), rs.getString("telefono"), rs.getString("foto_perfil_url"), rs.getString("password_hash"),
                rs.getBoolean("debe_cambiar_password"), rs.getBoolean("activo"), rs.getInt("intentos_fallidos"),
                rs.getTimestamp("bloqueado_hasta"), rs.getTimestamp("creado_en"), rs.getInt("rol_id"), rs.getString("rol_nombre"),
                rs.getBoolean("rol_sistema"), rs.getBoolean("rol_activo")) : null, value);
    }

    private void registrarFallo(Integer id) {
        Integer attempts = jdbc.queryForObject("update usuarios set intentos_fallidos = intentos_fallidos + 1 where id = ? returning intentos_fallidos", Integer.class, id);
        if (attempts >= MAX_INTENTOS) jdbc.update("update usuarios set intentos_fallidos = 0, bloqueado_hasta = ? where id = ?", Timestamp.from(Instant.now().plusSeconds(BLOQUEO_MINUTOS * 60L)), id);
    }
    private void reiniciarIntentos(Integer id) { jdbc.update("update usuarios set intentos_fallidos = 0, bloqueado_hasta = null where id = ?", id); }
    private void asegurarNoBloqueado(UserRow user) {
        if (user != null && user.bloqueadoHasta() != null && user.bloqueadoHasta().toInstant().isAfter(Instant.now())) {
            long remaining = (user.bloqueadoHasta().toInstant().toEpochMilli() - System.currentTimeMillis() + 59_999) / 60_000;
            throw new ApiException(403, "Cuenta bloqueada por intentos fallidos. Intenta de nuevo en " + remaining + " min.");
        }
    }
    private String etapaFinal(UserRow user) { return user.debeCambiarPassword() ? "cambiar-password" : "completo"; }
    private int contarUsuarios() { return jdbc.queryForObject("select count(*) from usuarios", Integer.class); }

    private Capture captura(JsonNode datos) {
        List<List<Double>> frames = embeddings(datos.get("fotogramas"), MIN_FOTOGRAMAS, MAX_FOTOGRAMAS);
        double quality = datos.path("calidad").asDouble(Double.NaN);
        int time = datos.path("tiempoMs").asInt(-1);
        if (!Double.isFinite(quality) || quality < 0 || quality > 100 || time < 0 || time > 120_000) throw new ApiException(400, "Datos inválidos.");
        return new Capture(frames, quality, time);
    }
    private List<List<Double>> embeddings(JsonNode node, int min, int max) {
        if (node == null || !node.isArray() || node.size() < min || node.size() > max) throw new ApiException(400, "Datos inválidos.");
        List<List<Double>> result = new ArrayList<>();
        for (JsonNode frame : node) {
            if (!frame.isArray() || frame.size() != 128) throw new ApiException(400, "Datos inválidos.");
            List<Double> values = new ArrayList<>();
            for (JsonNode value : frame) {
                if (!value.isNumber() || !Double.isFinite(value.asDouble())) throw new ApiException(400, "Datos inválidos.");
                values.add(value.asDouble());
            }
            result.add(values);
        }
        return result;
    }
    private Match comparar(List<List<Double>> frames, List<List<Double>> samples, Integer userId) {
        List<Double> perFrame = new ArrayList<>();
        for (List<Double> frame : frames) {
            double best = 0;
            for (List<Double> sample : samples) {
                double d2 = 0;
                for (int i = 0; i < 128; i++) d2 += Math.pow(frame.get(i) - sample.get(i), 2);
                best = Math.max(best, Math.max(0, Math.min(100, 100 * (1 - d2 / 1.25))));
            }
            perFrame.add(Math.round(best * 10) / 10d);
        }
        double average = perFrame.stream().mapToDouble(Double::doubleValue).average().orElse(0);
        return new Match(userId, Math.round(average * 10) / 10d, perFrame);
    }
    private Verification guardarVerificacion(Integer userId, String type, String action, Match match, Capture capture,
                                             long elapsed, String detail) {
        double threshold = umbral();
        boolean approved = match.similitud() >= threshold;
        long millis = capture.tiempoMs() + elapsed;
        String json;
        try { json = mapper.writeValueAsString(match.porFotograma()); }
        catch (JsonProcessingException exception) { throw new IllegalStateException(exception); }
        Integer id = jdbc.queryForObject("""
                insert into verificaciones_faciales (usuario_id, tipo, accion, aprobado, similitud, umbral, calidad,
                    tiempo_ms, intento, fotogramas, por_fotograma, detalle, creado_en)
                values (?, ?::\"TipoVerificacion\", ?, ?, ?, ?, ?, ?, 1, ?, ?::jsonb, ?, now()) returning id
                """, Integer.class, userId, type, action, approved, match.similitud(), threshold, capture.calidad(),
                (int) Math.min(millis, Integer.MAX_VALUE), capture.frames().size(), json,
                approved ? "Rostro verificado" : detail);
        return new Verification(id, match.similitud(), threshold, capture.calidad(),
                (int) Math.min(millis, Integer.MAX_VALUE), match.porFotograma());
    }
    private Map<String, Object> resultado(Verification verification, Capture capture, boolean approved) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("verificacionId", verification.id()); result.put("aprobado", approved);
        result.put("similitud", verification.similitud()); result.put("umbral", verification.umbral());
        result.put("calidad", verification.calidad()); result.put("tiempoMs", verification.tiempoMs());
        result.put("fotogramas", capture.frames().size());
        result.put("porFotograma", verification.porFotograma());
        return result;
    }

    private String cifrar(List<List<Double>> samples) {
        try {
            byte[] iv = new byte[12]; random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(faceKey, "AES"), new GCMParameterSpec(128, iv));
            byte[] encrypted = cipher.doFinal(mapper.writeValueAsBytes(samples));
            int contentLength = encrypted.length - 16;
            byte[] content = java.util.Arrays.copyOf(encrypted, contentLength);
            byte[] tag = java.util.Arrays.copyOfRange(encrypted, contentLength, encrypted.length);
            Base64.Encoder encoder = Base64.getEncoder();
            return encoder.encodeToString(iv) + "." + encoder.encodeToString(tag) + "." + encoder.encodeToString(content);
        } catch (Exception exception) { throw new IllegalStateException("No se pudo cifrar el rostro", exception); }
    }
    private List<List<Double>> descifrar(String value) {
        try {
            String[] parts = value.split("\\.");
            byte[] iv = Base64.getDecoder().decode(parts[0]); byte[] tag = Base64.getDecoder().decode(parts[1]);
            byte[] content = Base64.getDecoder().decode(parts[2]);
            byte[] combined = new byte[content.length + tag.length];
            System.arraycopy(content, 0, combined, 0, content.length); System.arraycopy(tag, 0, combined, content.length, tag.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(faceKey, "AES"), new GCMParameterSpec(128, iv));
            return mapper.readValue(cipher.doFinal(combined), mapper.getTypeFactory().constructCollectionType(List.class,
                    mapper.getTypeFactory().constructCollectionType(List.class, Double.class)));
        } catch (Exception exception) { throw new IllegalStateException("No se pudo descifrar el rostro", exception); }
    }
    private String guardarFoto(String dataUrl) {
        if (dataUrl == null || dataUrl.isBlank()) return null;
        if (!dataUrl.startsWith("data:image/")) throw new ApiException(400, "Imagen inválida.");
        int comma = dataUrl.indexOf(',');
        if (comma < 0) throw new ApiException(400, "Imagen inválida.");
        try {
            Path directory = storageDir.resolve("rostros"); Files.createDirectories(directory);
            String name = UUID.randomUUID() + ".jpg";
            Files.write(directory.resolve(name), Base64.getDecoder().decode(dataUrl.substring(comma + 1)));
            return "/uploads/rostros/" + name;
        } catch (IOException exception) { throw new IllegalStateException("No se pudo guardar la foto facial", exception); }
    }

    private String email(JsonNode data, String field) {
        String value = required(data, field, "Correo inválido.").trim().toLowerCase();
        if (!value.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) throw new ApiException(400, "Correo inválido.");
        return value;
    }
    private String texto(JsonNode data, String field, int min, int max) {
        String value = required(data, field, "Datos inválidos.").trim();
        if (value.length() < min) throw new ApiException(400, "Mínimo " + min + " caracteres.");
        if (value.length() > max) throw new ApiException(400, "Máximo " + max + " caracteres.");
        return value;
    }
    private String nuevaPassword(JsonNode data, String field) {
        String value = required(data, field, "Datos inválidos.");
        if (value.length() < 8) throw new ApiException(400, "Mínimo 8 caracteres.");
        if (value.length() > 72 || !value.matches("(?s).*[A-Za-z].*") || !value.matches("(?s).*\\d.*")) throw new ApiException(400, "La contraseña debe tener al menos 8 caracteres, una letra y un número.");
        return value;
    }
    private String required(JsonNode data, String field, String message) {
        JsonNode node = data == null ? null : data.get(field);
        if (node == null || !node.isTextual() || node.asText().isBlank()) throw new ApiException(400, message);
        return node.asText();
    }
    private Integer userId(Jwt jwt) {
        try { return Integer.valueOf(String.valueOf(jwt.getClaims().get("sub"))); }
        catch (RuntimeException exception) { return null; }
    }
    private record UserRow(Integer id, String nombres, String apellidos, String email, String telefono,
                           String fotoPerfilUrl, String passwordHash, boolean debeCambiarPassword, boolean activo,
                           int intentosFallidos, Timestamp bloqueadoHasta, Timestamp creadoEn,
                           Integer rolId, String rolNombre, boolean rolSistema, boolean rolActivo) {}
    private record Session(Integer userId, boolean activa, Instant expiraEn, String motivoCierre, boolean usuarioActivo) {}
    private record Capture(List<List<Double>> frames, double calidad, int tiempoMs) {}
    private record Match(Integer userId, double similitud, List<Double> porFotograma) {}
    private record RostroRow(Integer userId, String encrypted) {}
    private record Verification(Integer id, double similitud, double umbral, double calidad, int tiempoMs,
                                List<Double> porFotograma) {}
}
