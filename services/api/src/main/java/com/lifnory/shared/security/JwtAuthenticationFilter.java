package com.lifnory.shared.security;

import com.lifnory.identity.infrastructure.UserSessionRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Collections;
import java.util.UUID;

/**
 * Validates VAULT_ACCESS JWT tokens and enforces live session revocation checks.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserSessionRepository userSessionRepository;

    public JwtAuthenticationFilter(JwtService jwtService, UserSessionRepository userSessionRepository) {
        this.jwtService = jwtService;
        this.userSessionRepository = userSessionRepository;
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        final String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        final String jwt = authHeader.substring(7).trim();

        if (jwtService.isAccessTokenValid(jwt) && SecurityContextHolder.getContext().getAuthentication() == null) {
            Claims claims = jwtService.extractClaims(jwt);
            UUID userId = UUID.fromString(claims.getSubject());
            String email = claims.get("email", String.class);
            String vaultIdStr = claims.get("vaultId", String.class);
            UUID vaultId = vaultIdStr != null ? UUID.fromString(vaultIdStr) : null;

            String sidStr = claims.get("sid", String.class);
            UUID sessionId = null;
            if (sidStr != null && !sidStr.isBlank()) {
                try {
                    sessionId = UUID.fromString(sidStr);
                    if (!userSessionRepository.existsByIdAndRevokedFalseAndExpiresAtAfter(sessionId, Instant.now())) {
                        // Session has been revoked or expired; reject authentication cleanly
                        filterChain.doFilter(request, response);
                        return;
                    }
                } catch (IllegalArgumentException ignored) {
                    filterChain.doFilter(request, response);
                    return;
                }
            }

            UserPrincipal principal = new UserPrincipal(userId, email, vaultId, sessionId);

            UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                    principal,
                    null,
                    Collections.singletonList(new SimpleGrantedAuthority("ROLE_USER"))
            );
            authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

            SecurityContextHolder.getContext().setAuthentication(authToken);
        }

        filterChain.doFilter(request, response);
    }
}
