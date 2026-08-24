package com.libraryapp.platform.tenant;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Resolves the tenant for each HTTP request and binds it to {@link TenantContext} for the duration
 * of the request. Resolution order (first match wins):
 *
 * <ol>
 *   <li>{@code X-Tenant-Id} header — API clients and internal calls.
 *   <li>Subdomain — {@code <tenant-slug>.libraryapp.com}, mapped to the tenant id through {@link
 *       TenantSlugResolver} (identity owns that mapping).
 * </ol>
 *
 * <p>The JWT-claim fallback is applied by the security layer (which has already parsed the token)
 * only if nothing was resolved here; it also rejects tokens whose tenant claim contradicts what was
 * resolved here. The context is always cleared in {@code finally} so pooled threads never leak a
 * tenant.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class TenantResolutionFilter extends OncePerRequestFilter {

  private static final String TENANT_HEADER = "X-Tenant-Id";

  private final String baseDomain;
  private final org.springframework.beans.factory.ObjectProvider<TenantSlugResolver> slugResolver;

  public TenantResolutionFilter(
      @Value("${app.tenant.base-domain:libraryapp.com}") String baseDomain,
      org.springframework.beans.factory.ObjectProvider<TenantSlugResolver> slugResolver) {
    this.baseDomain = baseDomain;
    this.slugResolver = slugResolver;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {
    try {
      String tenantId = resolve(request);
      if (tenantId != null) {
        TenantContext.set(tenantId);
      }
      filterChain.doFilter(request, response);
    } finally {
      TenantContext.clear();
    }
  }

  private String resolve(HttpServletRequest request) {
    String fromHeader = request.getHeader(TENANT_HEADER);
    if (StringUtils.hasText(fromHeader)) {
      return fromHeader.trim();
    }
    String slug = slugFromSubdomain(request.getServerName());
    if (slug == null) {
      return null;
    }
    // The context always holds a tenant ID, never a slug — map it, or bind
    // nothing (an unknown subdomain must not leak into queries).
    TenantSlugResolver resolver = slugResolver.getIfAvailable();
    return resolver == null ? null : resolver.tenantIdBySlug(slug).orElse(null);
  }

  /** Returns the slug from {@code slug.libraryapp.com}, or null for apex/localhost. */
  private String slugFromSubdomain(String host) {
    if (!StringUtils.hasText(host) || !host.endsWith("." + baseDomain)) {
      return null;
    }
    String slug = host.substring(0, host.length() - ("." + baseDomain).length());
    // Ignore infra subdomains and multi-level hosts; a tenant slug is a single label.
    if (slug.isEmpty() || slug.contains(".") || slug.equals("www") || slug.equals("api")) {
      return null;
    }
    return slug;
  }
}
