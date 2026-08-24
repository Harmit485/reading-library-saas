package com.libraryapp.billing.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;
import org.springframework.data.mongodb.repository.Query;

public interface PaymentRepository extends TenantAwareRepository<Payment> {

  List<Payment> findByTenantId(String tenantId);

  List<Payment> findByTenantIdAndMemberId(String tenantId, String memberId);

  List<Payment> findByTenantIdAndSubscriptionId(String tenantId, String subscriptionId);

  // Inclusive recordedFor range on ISO strings (Mongo Between is exclusive).
  @Query("{ 'tenantId': ?0, 'type': 'PAYMENT', 'recordedFor': { $gte: ?1, $lte: ?2 } }")
  List<Payment> findReceiptsInRange(String tenantId, String from, String to);

  @Query("{ 'tenantId': ?0, 'type': 'REFUND', 'recordedFor': { $gte: ?1, $lte: ?2 } }")
  List<Payment> findRefundsInRange(String tenantId, String from, String to);
}
