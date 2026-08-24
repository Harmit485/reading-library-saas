package com.libraryapp.platform.audit;

import com.libraryapp.platform.security.AuthenticatedUser;
import com.libraryapp.platform.tenant.TenantContext;
import java.time.Instant;
import java.util.List;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Writes audit events. The actor (user + roles) is read from the SecurityContext and the tenant
 * from the {@link TenantContext}, so callers only describe the action and the before/after state —
 * never who or when.
 *
 * <p>Writes are insert-only via {@link MongoTemplate#insert}, and a failure to audit is logged at
 * error level but does not roll back the business action: an audit-store hiccup must not block a
 * librarian from taking a payment. In practice the audit collection lives in the same Mongo as the
 * action being recorded, so a successful business write is almost always audited too.
 */
@Service
public class AuditService {

  private static final Logger log = LoggerFactory.getLogger(AuditService.class);

  /**
   * Loopback + RFC 1918 private ranges — the same default Tomcat's {@code RemoteIpValve} trusts.
   * {@code X-Forwarded-For} is only honored when it arrives via one of these hops (our own
   * gateway/reverse-proxy container), since the header is otherwise just client-supplied text
   * anyone can set to forge the audit trail's recorded IP.
   */
  private static final Pattern TRUSTED_PROXY =
      Pattern.compile(
          "^(127\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}"
              + "|10\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}"
              + "|192\\.168\\.\\d{1,3}\\.\\d{1,3}"
              + "|172\\.(1[6-9]|2\\d|3[01])\\.\\d{1,3}\\.\\d{1,3}"
              + "|::1|0:0:0:0:0:0:0:1)$");

  private final MongoTemplate mongo;

  public AuditService(MongoTemplate mongo) {
    this.mongo = mongo;
  }

  /** Record a sensitive action against the current tenant (from TenantContext). */
  public void record(
      String action,
      String targetType,
      String targetId,
      Object before,
      Object after,
      String summary) {
    recordForTenant(TenantContext.get(), action, targetType, targetId, before, after, summary);
  }

  /**
   * Record against an explicit tenant. Used when the acting principal has no bound tenant but the
   * event belongs in a specific tenant's trail — e.g. the super-admin provisioning a new tenant.
   */
  public void recordForTenant(
      String tenantId,
      String action,
      String targetType,
      String targetId,
      Object before,
      Object after,
      String summary) {
    try {
      AuthenticatedUser actor = currentActor();
      AuditEvent event =
          new AuditEvent(
              tenantId,
              actor == null ? null : actor.userId(),
              actor == null ? List.of() : actor.authorities(),
              action,
              targetType,
              targetId,
              before,
              after,
              summary,
              clientIp(),
              Instant.now());
      mongo.insert(event);
    } catch (Exception e) {
      // Never let auditing failure surface to the user or roll back the action.
      log.error(
          "Failed to write audit event action={} target={}:{}", action, targetType, targetId, e);
    }
  }

  private AuthenticatedUser currentActor() {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth != null && auth.getPrincipal() instanceof AuthenticatedUser user) {
      return user;
    }
    return null;
  }

  private String clientIp() {
    if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
      var request = attrs.getRequest();
      String remoteAddr = request.getRemoteAddr();
      String xff = request.getHeader("X-Forwarded-For");
      boolean fromTrustedProxy = remoteAddr != null && TRUSTED_PROXY.matcher(remoteAddr).matches();
      if (fromTrustedProxy && xff != null && !xff.isBlank()) {
        int comma = xff.indexOf(',');
        return (comma > 0 ? xff.substring(0, comma) : xff).trim();
      }
      return remoteAddr;
    }
    return null;
  }
}
