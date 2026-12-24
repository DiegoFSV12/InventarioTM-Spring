package com.inventariotm.backend.auth.application;

import java.time.Instant;
import java.util.Map;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

@Service
public class TokenService {
    private final JwtEncoder encoder;
    private final JwtDecoder decoder;

    public TokenService(JwtEncoder encoder, JwtDecoder decoder) {
        this.encoder = encoder;
        this.decoder = decoder;
    }

    public String firmar(String tipo, Map<String, Object> datos, long minutos) {
        Instant ahora = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("inventario-tm")
                .issuedAt(ahora)
                .expiresAt(ahora.plusSeconds(minutos * 60))
                .claims(values -> {
                    values.put("tipo", tipo);
                    values.putAll(datos);
                })
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    public Jwt verificar(String token, String tipo) {
        if (token == null || token.isBlank()) return null;
        try {
            Jwt jwt = decoder.decode(token);
            return tipo.equals(jwt.getClaimAsString("tipo")) ? jwt : null;
        } catch (RuntimeException exception) {
            return null;
        }
    }
}
