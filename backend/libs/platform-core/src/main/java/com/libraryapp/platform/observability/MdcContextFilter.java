package com.libraryapp.platform.observability;

import com.libraryapp.platform.security.AuthenticatedUser;
import com.libraryapp.platform.tenant.TenantContext;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.lang.NonNull;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Populates the SLF4J MDC with {@code requestId}, {@code tenantId} and {@code userId} so every log
 * line for a request is correlatable — the keys are emitted automatically by structured (JSON)
 * logging and can be threaded into dashboards. Runs at lowest precedence so it sees the
 * tenant/security context already resolved by the tenancy and JWT filters. Always clears the MDC in
 * a finally block so a pooled worker thread never leaks one request's identity into the next.
 */
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
public class MdcContextFilter extends OncePerRequestFilter {

  private static final String REQUEST_ID = "requestId";
  private static final String TENANT_ID = "tenantId";
  private static final String USER_ID = "userId";
  private static final String HEADER_REQUEST_ID = "X-Request-Id";

  @Override
  protected void doFilterInternal(
      @NonNull HttpServletRequest request,
      @NonNull HttpServletResponse response,
      @NonNull FilterChain filterChain)
      throws ServletException, IOException {
    String requestId = request.getHeader(HEADER_REQUEST_ID);
    if (!StringUtils.hasText(requestId)) {
      requestId = UUID.randomUUID().toString();
    }
    try {
      MDC.put(REQUEST_ID, requestId);
      if (TenantContext.isSet()) {
        MDC.put(TENANT_ID, TenantContext.get());
      }
      currentUserId().ifPresent(id -> MDC.put(USER_ID, id));
      response.setHeader(HEADER_REQUEST_ID, requestId);
      filterChain.doFilter(request, response);
    } finally {
      MDC.remove(REQUEST_ID);
      MDC.remove(TENANT_ID);
      MDC.remove(USER_ID);
    }
  }

  private java.util.Optional<String> currentUserId() {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth != null && auth.getPrincipal() instanceof AuthenticatedUser user) {
      return java.util.Optional.ofNullable(user.userId());
    }
    return java.util.Optional.empty();
  }
}
