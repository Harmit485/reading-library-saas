package com.libraryapp.platform.idempotency;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.libraryapp.platform.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.http.server.ServletServerHttpResponse;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

/**
 * Populates the {@link IdempotencyKeyStore} after an {@link Idempotent} handler runs, so a later
 * duplicate request (same tenant, path, {@code Idempotency-Key}) can be replayed by {@link
 * IdempotencyKeyInterceptor} instead of re-executing. Runs at the point the return value is about
 * to be serialized — after the handler committed its work, before the client sees the body.
 */
@ControllerAdvice
public class IdempotencyResponseCache implements ResponseBodyAdvice<Object> {

  private static final Logger log = LoggerFactory.getLogger(IdempotencyResponseCache.class);

  private final IdempotencyKeyStore store;
  private final ObjectMapper objectMapper;

  public IdempotencyResponseCache(IdempotencyKeyStore store, ObjectMapper objectMapper) {
    this.store = store;
    this.objectMapper = objectMapper;
  }

  @Override
  public boolean supports(
      MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
    return returnType.hasMethodAnnotation(Idempotent.class);
  }

  @Override
  public Object beforeBodyWrite(
      Object body,
      MethodParameter returnType,
      MediaType selectedContentType,
      Class<? extends HttpMessageConverter<?>> selectedConverterType,
      ServerHttpRequest request,
      ServerHttpResponse response) {
    String idemKey = request.getHeaders().getFirst(IdempotencyKeyInterceptor.HEADER);
    if (!StringUtils.hasText(idemKey)
        || !(request instanceof ServletServerHttpRequest servletRequest)
        || !(response instanceof ServletServerHttpResponse servletResponse)) {
      return body;
    }
    try {
      String tenantId = TenantContext.isSet() ? TenantContext.get() : "";
      String path = servletRequest.getServletRequest().getRequestURI();
      String key = store.key(tenantId, path, idemKey);
      int status = servletResponse.getServletResponse().getStatus();
      store.save(key, status, objectMapper.writeValueAsString(body));
    } catch (Exception e) {
      log.warn("Failed to cache idempotent response for key={}: {}", idemKey, e.getMessage());
    }
    return body;
  }
}
