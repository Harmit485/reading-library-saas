package com.libraryapp.platform.idempotency;

import com.libraryapp.platform.tenant.TenantContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Replays a cached response for a duplicate {@code Idempotency-Key} on an {@link Idempotent}
 * endpoint, short-circuiting before the handler runs. The counterpart that populates the cache is
 * {@link IdempotencyResponseCache}.
 */
@Component
public class IdempotencyKeyInterceptor implements HandlerInterceptor {

  public static final String HEADER = "Idempotency-Key";

  private static final Logger log = LoggerFactory.getLogger(IdempotencyKeyInterceptor.class);

  private final IdempotencyKeyStore store;

  public IdempotencyKeyInterceptor(IdempotencyKeyStore store) {
    this.store = store;
  }

  @Override
  public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
      throws IOException {
    if (!(handler instanceof HandlerMethod hm)
        || hm.getMethodAnnotation(Idempotent.class) == null) {
      return true;
    }
    String idemKey = request.getHeader(HEADER);
    if (!StringUtils.hasText(idemKey)) {
      return true; // opt-in: no header means run normally, uncached
    }
    String tenantId = TenantContext.isSet() ? TenantContext.get() : "";
    String redisKey = store.key(tenantId, request.getRequestURI(), idemKey);
    var cached = store.find(redisKey);
    if (cached.isEmpty()) {
      return true;
    }
    log.info(
        "Idempotent replay: key={} path={} tenant={}", idemKey, request.getRequestURI(), tenantId);
    response.setStatus(cached.get().status());
    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
    response.setHeader("Idempotent-Replayed", "true");
    response.getWriter().write(cached.get().body());
    return false;
  }
}
