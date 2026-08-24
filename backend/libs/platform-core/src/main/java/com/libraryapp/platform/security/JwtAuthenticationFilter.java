package com.libraryapp.platform.security;

import com.libraryapp.platform.tenant.TenantContext;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Validates the bearer JWT on each request and populates the SecurityContext from its claims. Also
 * serves as the JWT-claim step of tenant resolution: if {@link
 * com.libraryapp.platform.tenant.TenantResolutionFilter} did not already bind a tenant (no
 * header/subdomain), the token's {@code tenant_id} claim is used. An invalid token is ignored here
 * — the request proceeds unauthenticated and Spring Security rejects protected routes.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

  private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);
  private static final String BEARER = "Bearer ";

  private final JwtService jwtService;

  public JwtAuthenticationFilter(JwtService jwtService) {
    this.jwtService = jwtService;
  }

  @Override
  protected void doFilterInternal(
      @NonNull HttpServletRequest request,
      @NonNull HttpServletResponse response,
      @NonNull FilterChain filterChain)
      throws ServletException, IOException {
    String header = request.getHeader("Authorization");
    if (StringUtils.hasText(header)
        && header.startsWith(BEARER)
        && SecurityContextHolder.getContext().getAuthentication() == null) {
      try {
        Jws<Claims> jws = jwtService.parse(header.substring(BEARER.length()));
        authenticate(request, jws.getPayload());
      } catch (Exception e) {
        // Invalid/expired token: leave unauthenticated; do not leak details.
        log.debug("Rejected JWT: {}", e.getMessage());
      }
    }
    filterChain.doFilter(request, response);
  }

  @SuppressWarnings("unchecked")
  private void authenticate(HttpServletRequest request, Claims claims) {
    if (!JwtService.TYPE_ACCESS.equals(claims.get(JwtService.CLAIM_TOKEN_TYPE, String.class))) {
      return; // refresh tokens are not accepted for API calls
    }
    String userId = claims.getSubject();
    String tenantId = claims.get(JwtService.CLAIM_TENANT, String.class);
    // Cross-tenant guard: a token minted for tenant A must not authenticate a
    // request already resolved (via subdomain or X-Tenant-Id header) to
    // tenant B. Leaving the request unauthenticated makes protected routes
    // reject it without leaking which side was wrong.
    if (tenantId != null && TenantContext.isSet() && !tenantId.equals(TenantContext.get())) {
      log.warn(
          "JWT tenant {} does not match request tenant {} — treating as unauthenticated",
          tenantId,
          TenantContext.get());
      return;
    }
    List<String> authorities = claims.get(JwtService.CLAIM_AUTHORITIES, List.class);
    if (authorities == null) {
      authorities = List.of();
    }

    var principal = new AuthenticatedUser(userId, tenantId, authorities);
    var authToken =
        new UsernamePasswordAuthenticationToken(
            principal,
            null,
            authorities.stream()
                .map(SimpleGrantedAuthority::new)
                .map(a -> (org.springframework.security.core.GrantedAuthority) a)
                .toList());
    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
    SecurityContextHolder.getContext().setAuthentication(authToken);

    // JWT-claim tenant fallback (header/subdomain take precedence if already set).
    if (tenantId != null && !TenantContext.isSet()) {
      TenantContext.set(tenantId);
    }
  }
}
