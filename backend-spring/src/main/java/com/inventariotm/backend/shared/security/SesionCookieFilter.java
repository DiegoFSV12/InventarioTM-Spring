package com.inventariotm.backend.shared.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Map;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class SesionCookieFilter extends OncePerRequestFilter {
    private static final String COOKIE = "sesion";
    private static final String EXPIRADA = "Tu sesiÃ³n expirÃ³. Vuelve a ingresar.";
    private final JwtDecoder decoder;
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public SesionCookieFilter(JwtDecoder decoder, JdbcTemplate jdbc, ObjectMapper mapper) {
        this.decoder = decoder;
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return !path.startsWith("/api/") || path.startsWith("/api/auth/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String token = cookie(request, COOKIE);
        if (token == null) {
            reject(response, 401, "Debes iniciar sesiÃ³n.");
            return;
        }

        final Jwt jwt;
        try {
            jwt = decoder.decode(token);
            if (!"sesion".equals(jwt.getClaimAsString("tipo")) || jwt.getClaimAsString("sid") == null) {
                throw new JwtException("Tipo de token invÃ¡lido");
            }
        } catch (JwtException exception) {
            reject(response, 401, EXPIRADA);
            return;
        }

        SessionRow session = findSession(jwt.getClaimAsString("sid")).orElse(null);
        String subject = Objects.toString(jwt.getClaims().get("sub"), "");
        if (session == null || !session.usuarioId().toString().equals(subject)) {
            reject(response, 401, EXPIRADA);
            return;
        }
        if (!session.activa()) {
            String message = "NUEVA_SESION".equals(session.motivoCierre())
                    ? "Tu sesiÃ³n se cerrÃ³ porque se iniciÃ³ sesiÃ³n con tu cuenta en otro dispositivo."
                    : "Tu sesiÃ³n fue cerrada. Vuelve a ingresar.";
            reject(response, 401, message);
            return;
        }
        if (!session.expiraEn().toInstant().isAfter(Instant.now())) {
            reject(response, 401, EXPIRADA);
            return;
        }
        if (!session.usuarioActivo()) {
            reject(response, 401, "Tu cuenta no estÃ¡ activa.");
            return;
        }

        AccessRow access = jdbc.query("""
                select r.es_sistema, coalesce(array_agg(m.clave) filter (where m.clave is not null), '{}') modulos
                from usuarios u join roles r on r.id = u.rol_id
                left join rol_modulos rm on rm.rol_id = r.id left join modulos m on m.id = rm.modulo_id
                where u.id = ? and r.activo = true group by r.es_sistema
                """, rs -> rs.next() ? new AccessRow(rs.getBoolean("es_sistema"),
                    (String[]) rs.getArray("modulos").getArray()) : null, session.usuarioId());
        if (access == null) { reject(response, 403, "Tu rol no tiene acceso a este mÃ³dulo."); return; }
        List<String> modules = List.of(access.modules());
        String required = moduleFor(request.getRequestURI());
        if (required != null && !modules.contains(required) && !access.admin()) {
            reject(response, 403, "Tu rol no tiene acceso a este mÃ³dulo."); return;
        }
        request.setAttribute("usuarioId", session.usuarioId());
        request.setAttribute("esAdmin", access.admin());
        request.setAttribute("modulos", modules);
        chain.doFilter(request, response);
    }

    private String moduleFor(String path) {
        if (path.startsWith("/api/productos") || path.startsWith("/api/categorias")) return "productos";
        if (path.startsWith("/api/proveedores")) return "proveedores";
        if (path.startsWith("/api/inventario")) return "inventario";
        if (path.startsWith("/api/ventas")) return "ventas";
        if (path.startsWith("/api/usuarios") || path.startsWith("/api/roles")) return "usuarios";
        if (path.startsWith("/api/dashboard")) return "dashboard";
        if (path.startsWith("/api/verificaciones")) return "verificaciones";
        if (path.startsWith("/api/configuracion")) return "configuracion";
        return null;
    }
    private Optional<SessionRow> findSession(String id) {
        return jdbc.query("""
                select s.usuario_id, s.activa, s.expira_en, s.motivo_cierre, u.activo
                from sesiones s join usuarios u on u.id = s.usuario_id
                where s.id = ?
                """, result -> result.next()
                ? Optional.of(new SessionRow(result.getInt("usuario_id"), result.getBoolean("activa"),
                    result.getTimestamp("expira_en"), result.getString("motivo_cierre"), result.getBoolean("activo")))
                : Optional.empty(), id);
    }

    private String cookie(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        for (Cookie cookie : cookies) if (name.equals(cookie.getName())) return cookie.getValue();
        return null;
    }

    private void reject(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        mapper.writeValue(response.getWriter(), Map.of("error", message));
    }

    private record SessionRow(Integer usuarioId, boolean activa, Timestamp expiraEn,
                              String motivoCierre, boolean usuarioActivo) {}
    private record AccessRow(boolean admin, String[] modules) {}
}
