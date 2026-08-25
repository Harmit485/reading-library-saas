package com.libraryapp.membership.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.libraryapp.events.DomainEvent;
import com.libraryapp.events.DomainEventPublisher;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.common.SequenceGenerator;
import com.libraryapp.platform.config.FieldConfigValidator;
import com.libraryapp.platform.tenant.TenantContext;
import java.time.Year;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.MongoTemplate;

/**
 * Focused unit tests for {@link MembershipService}: the registration happy path (membership-ID
 * assignment, KYC delegation, event publishing) and the DPDP erasure guard — both worth a
 * regression net since {@link MemberKycArtifactService} was split out of this class.
 */
@ExtendWith(MockitoExtension.class)
class MembershipServiceTest {

  private static final String TENANT = "tenant-1";

  @Mock private MemberRepository members;
  @Mock private FieldConfigValidator validator;
  @Mock private DomainEventPublisher eventPublisher;
  @Mock private SequenceGenerator sequences;
  @Mock private MongoTemplate mongoTemplate;
  @Mock private AuditService audit;
  @Mock private SubscriptionRepository subscriptions;
  @Mock private WaitlistRepository waitlist;
  @Mock private MemberKycArtifactService kycArtifacts;
  @Mock private com.libraryapp.library.api.LibraryQuery library;

  private MembershipService service;

  @BeforeEach
  void setUp() {
    service =
        new MembershipService(
            members,
            validator,
            eventPublisher,
            sequences,
            mongoTemplate,
            audit,
            subscriptions,
            waitlist,
            kycArtifacts,
            library);
    TenantContext.set(TENANT);
  }

  @AfterEach
  void tearDown() {
    TenantContext.clear();
  }

  @Test
  void registerAssignsAGapFreeMembershipIdAndPublishesAnEvent() {
    when(sequences.next("member")).thenReturn(5L);
    when(mongoTemplate.findById(TENANT, MembershipTenantInfo.class)).thenReturn(null);
    doNothing().when(validator).validate(anyString(), any());
    doNothing().when(kycArtifacts).secureIdProofNumber(any());
    when(members.save(any()))
        .thenAnswer(
            inv -> {
              Member m = inv.getArgument(0);
              m.setId("member-123");
              return m;
            });

    Member saved = service.register(Map.of("fullName", "Jane Doe", "primaryMobile", "9999999999"));

    assertThat(saved.getId()).isEqualTo("member-123");
    assertThat(saved.getMembershipId()).isEqualTo("MEM-" + Year.now().getValue() + "-00005");
    assertThat(saved.isIdProofVerifiedPendingUpload()).isTrue();
    verify(kycArtifacts).secureIdProofNumber(saved);
    verify(eventPublisher).publish(eq(TENANT), any(DomainEvent.class));
  }

  @Test
  void eraseIsBlockedWhileASubscriptionIsStillLive() {
    Member member = new Member();
    member.setId("member-1");
    when(members.findById("member-1")).thenReturn(Optional.of(member));

    Subscription active = new Subscription();
    active.setStatus(Subscription.ACTIVE);
    when(subscriptions.findByTenantIdAndMemberId(TENANT, "member-1")).thenReturn(List.of(active));

    assertThatThrownBy(() -> service.erase("member-1"))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("cancel it before erasure");
  }

  @Test
  void eraseAnonymizesAMemberWithNoLiveSubscription() {
    Member member = new Member();
    member.setId("member-2");
    member.setMembershipId("MEM-2026-00002");
    member.setFullName("Jane Doe");
    member.setPrimaryMobile("9999999999");
    when(members.findById("member-2")).thenReturn(Optional.of(member));
    when(subscriptions.findByTenantIdAndMemberId(TENANT, "member-2")).thenReturn(List.of());
    when(members.save(any())).thenAnswer(inv -> inv.getArgument(0));
    doNothing().when(kycArtifacts).deleteArtifacts(member);

    Member erased = service.erase("member-2");

    assertThat(erased.isErased()).isTrue();
    assertThat(erased.getFullName()).isEqualTo("Erased member");
    assertThat(erased.getPrimaryMobile()).isNull();
    verify(kycArtifacts).deleteArtifacts(member);
  }
}
