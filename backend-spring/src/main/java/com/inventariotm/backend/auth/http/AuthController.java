package com.inventariotm.backend.auth.http;

import com.fasterxml.jackson.databind.JsonNode;
import com.inventariotm.backend.auth.application.AuthService;
import com.inventariotm.backend.shared.http.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private static final String SESSION = "sesion";
    private static final String PRE_SESSION = "pre_sesion";
    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @GetMapping("/sesion")
    public Map<String, Object> sesion(HttpServletRequest request) {
        return auth.sesion(cookie(request, SESSION), cookie(request, PRE_SESSION));
    }

    @PostMapping("/registro-inicial")
    public ResponseEntity<Map<String, Object>> registroInicial(@RequestBody JsonNode body, HttpServletRequest request, HttpServletResponse response) {
        Map<String, Object> result = auth.registroInicial(body);
        Integer userId = (Integer) result.get("usuarioId");
        avanzar(request, response, result, userId);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("etapa", result.get("etapa")));
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody JsonNode body, HttpServletRequest request, HttpServletResponse response) {
        Map<String, Object> result = auth.login(body);
        avanzar(request, response, result, (Integer) result.get("usuarioId"));
        return Map.of("etapa", result.get("etapa"));
    }

    @PostMapping("/registrar-rostro")
    public Map<String, Object> registrarRostro(@RequestBody JsonNode body, HttpServletRequest request, HttpServletResponse response) {
        Integer userId = auth.usuarioEtapa(cookie(request, PRE_SESSION), "registrar-rostro");
        Map<String, Object> result = auth.registrarRostro(userId, body);
        avanzar(request, response, result, userId);
        return result;
    }

    @PostMapping("/login-rostro")
    public Map<String, Object> loginRostro(@RequestBody JsonNode body, HttpServletRequest request, HttpServletResponse response) {
        Map<String, Object> result = new LinkedHashMap<>(auth.loginRostro(body));
        Object approved = result.get("aprobado");
        if (Boolean.TRUE.equals(approved)) {
            Integer userId = (Integer) result.remove("usuarioId");
            avanzar(request, response, result, userId);
        }
        return result;
    }

    @PostMapping("/cambiar-password")
    public Map<String, Object> cambiarPassword(@RequestBody JsonNode body, HttpServletRequest request, HttpServletResponse response) {
        Integer userId = auth.usuarioEtapa(cookie(request, PRE_SESSION), "cambiar-password");
        Map<String, Object> result = auth.cambiarPassword(userId, body);
        avanzar(request, response, result, userId);
        return result;
    }

    @PostMapping("/cancelar")
    public ResponseEntity<Void> cancelar() {
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie(PRE_SESSION, "", Duration.ZERO).toString()).build();
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        auth.cerrarSesion(cookie(request, SESSION));
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookie(SESSION, "", Duration.ZERO).toString())
                .header(HttpHeaders.SET_COOKIE, cookie(PRE_SESSION, "", Duration.ZERO).toString())
                .build();
    }

    @GetMapping("/validar")
    public Map<String, Object> validar(HttpServletRequest request) {
        return auth.validarSesion(cookie(request, SESSION));
    }

    @PostMapping("/verificar-accion")
    public Map<String, Object> verificarAccion(@RequestBody JsonNode body, HttpServletRequest request) {
        Map<String, Object> user = auth.usuarioDeSesion(cookie(request, SESSION));
        if (user == null) throw new ApiException(401, "Debes iniciar sesión.");
        return auth.verificarAccion((Integer) user.get("id"), body);
    }

    private void avanzar(HttpServletRequest request, HttpServletResponse response, Map<String, Object> result, Integer userId) {
        String stage = String.valueOf(result.get("etapa"));
        if ("completo".equals(stage)) {
            String forwarded = request.getHeader("x-forwarded-for");
            String ip = forwarded == null || forwarded.isBlank() ? request.getRemoteAddr() : forwarded.split(",")[0].trim();
            String session = auth.abrirSesion(userId, ip, request.getHeader("user-agent"));
            response.addHeader(HttpHeaders.SET_COOKIE, cookie(SESSION, session, Duration.ofMinutes(480)).toString());
            response.addHeader(HttpHeaders.SET_COOKIE, cookie(PRE_SESSION, "", Duration.ZERO).toString());
        } else if (stage != null && !"null".equals(stage)) {
            response.addHeader(HttpHeaders.SET_COOKIE, cookie(PRE_SESSION, auth.firmarPre(userId, stage), Duration.ofMinutes(10)).toString());
        }
    }

    private String cookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) return null;
        for (jakarta.servlet.http.Cookie value : request.getCookies()) if (name.equals(value.getName())) return value.getValue();
        return null;
    }

    private ResponseCookie cookie(String name, String value, Duration maxAge) {
        return ResponseCookie.from(name, value).httpOnly(true).secure(auth.secureCookie())
                .sameSite("Lax").path("/").maxAge(maxAge).build();
    }
}
