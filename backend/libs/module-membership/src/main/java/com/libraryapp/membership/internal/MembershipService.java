package com.libraryapp.membership.internal;

import com.libraryapp.events.DomainEventPublisher;
import com.libraryapp.events.payload.MemberRegistered;
import com.libraryapp.library.api.LibraryQuery;
import com.libraryapp.library.api.RoomView;
import com.libraryapp.library.api.SeatView;
import com.libraryapp.platform.audit.AuditActions;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.common.SequenceGenerator;
import com.libraryapp.platform.common.ValidationException;
import com.libraryapp.platform.config.FieldConfigValidator;
import com.libraryapp.platform.tenant.TenantContext;
import java.time.Instant;
import java.time.Year;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Service;

/**
 * Registers and looks up members. Registration validates against the tenant's "student" field
 * config, assigns a gap-free membership ID ({@code LIB-YEAR-00001}), masks Aadhaar by default (via
 * {@link MemberKycArtifactService}), and publishes {@code member.registered}. KYC artifacts (photo,
 * ID scan, QR, ID card) live in {@link MemberKycArtifactService}.
 */
@Service
public class MembershipService {

  private static final String ENTITY = "student";

  private final MemberRepository members;
  private final FieldConfigValidator validator;
  private final DomainEventPublisher eventPublisher;
  private final SequenceGenerator sequences;
  private final MongoTemplate mongoTemplate;
  private final AuditService audit;
  private final SubscriptionRepository subscriptions;
  private final WaitlistRepository waitlist;
  private final MemberKycArtifactService kycArtifacts;
  private final LibraryQuery library;

  public MembershipService(
      MemberRepository members,
      FieldConfigValidator validator,
      DomainEventPublisher eventPublisher,
      SequenceGenerator sequences,
      MongoTemplate mongoTemplate,
      AuditService audit,
      SubscriptionRepository subscriptions,
      WaitlistRepository waitlist,
      MemberKycArtifactService kycArtifacts,
      LibraryQuery library) {
    this.members = members;
    this.validator = validator;
    this.eventPublisher = eventPublisher;
    this.sequences = sequences;
    this.mongoTemplate = mongoTemplate;
    this.audit = audit;
    this.subscriptions = subscriptions;
    this.waitlist = waitlist;
    this.kycArtifacts = kycArtifacts;
    this.library = library;
  }

  public record ImportRowResult(int row, String status, String membershipId, String error) {}

  public record ImportSummary(int total, int created, int failed, List<ImportRowResult> rows) {}

  // --- registration ---------------------------------------------------------

  public Member register(Map<String, Object> payload) {
    validator.validate(ENTITY, payload);

    Member member = new Member();
    member.setFullName(asText(payload.get("fullName")));
    member.setPrimaryMobile(asText(payload.get("primaryMobile")));
    member.setCustomFields(new HashMap<>(payload));
    member.setMembershipId(nextMembershipId());
    kycArtifacts.secureIdProofNumber(member);
    // Paper-first reality: registered without a scan; a follow-up upload is pending.
    member.setIdProofVerifiedPendingUpload(true);

    Member saved = members.save(member);
    eventPublisher.publish(
        TenantContext.require(),
        new MemberRegistered(
            saved.getId(), saved.getMembershipId(), saved.getFullName(), saved.getPrimaryMobile()));
    return saved;
  }

  public Member get(String memberId) {
    return members.findById(memberId).orElseThrow(() -> ApiException.notFound("Member not found"));
  }

  /**
   * Edit a member. The submitted changes are overlaid on the member's current fields and the merged
   * result is re-validated against the tenant's "student" config — so partial edits from the UI
   * stay consistent with the same rules registration enforces. A newly-supplied {@code
   * idProofNumber} is re-secured (masked + encrypted) exactly as on registration.
   */
  public Member update(String memberId, Map<String, Object> changes) {
    Member member = get(memberId);
    if (member.isErased()) {
      throw ApiException.badRequest("An erased member cannot be edited");
    }
    Map<String, Object> merged = new HashMap<>(member.getCustomFields());
    merged.putAll(changes);
    merged.putIfAbsent("fullName", member.getFullName());
    merged.putIfAbsent("primaryMobile", member.getPrimaryMobile());
    validator.validate(ENTITY, merged);

    member.setFullName(asText(merged.get("fullName")));
    member.setPrimaryMobile(asText(merged.get("primaryMobile")));
    member.setCustomFields(new HashMap<>(merged));
    // Strips + masks/encrypts idProofNumber if the edit supplied a new one;
    // otherwise it's a no-op and the existing masked value is preserved.
    kycArtifacts.secureIdProofNumber(member);
    return members.save(member);
  }

  /**
   * All members with a derived lifecycle category — CURRENT (holds an active subscription), WAITING
   * (queued for a seat, or never had any subscription yet), or PAST (had a subscription before but
   * none active now, and not currently queued). Member carries no status field, so this is computed
   * fresh from subscriptions + waitlist on every call.
   */
  public List<MemberListItem> list() {
    String tenant = TenantContext.require();
    Map<String, List<Subscription>> subsByMember =
        subscriptions.findByTenantId(tenant).stream()
            .collect(Collectors.groupingBy(Subscription::getMemberId));

    Map<String, WaitlistEntry> waitingByMember = new HashMap<>();
    for (WaitlistEntry entry :
        waitlist.findByTenantIdAndStatusIn(
            tenant, List.of(WaitlistEntry.WAITING, WaitlistEntry.NOTIFIED))) {
      waitingByMember.merge(
          entry.getMemberId(),
          entry,
          (existing, candidate) ->
              WaitlistEntry.NOTIFIED.equals(candidate.getStatus()) ? candidate : existing);
    }

    Map<String, String> seatByMember = seatLabelsForActive(subsByMember);

    return members.findAll().stream()
        .map(
            m ->
                toListItem(
                    m,
                    subsByMember.getOrDefault(m.getId(), List.of()),
                    waitingByMember.get(m.getId()),
                    seatByMember.get(m.getId())))
        .toList();
  }

  /**
   * Friendly "Room-Seat" label (e.g. {@code Hall A-12}) for each member's active subscription.
   * Rooms and seat-number maps are resolved once per room to avoid a lookup per member.
   */
  private Map<String, String> seatLabelsForActive(Map<String, List<Subscription>> subsByMember) {
    Map<String, String> roomNames = new HashMap<>();
    Map<String, Map<String, String>> seatNumsByRoom = new HashMap<>();
    Map<String, String> labels = new HashMap<>();
    for (Map.Entry<String, List<Subscription>> e : subsByMember.entrySet()) {
      Optional<Subscription> active =
          e.getValue().stream().filter(s -> Subscription.ACTIVE.equals(s.getStatus())).findFirst();
      if (active.isEmpty()) {
        continue;
      }
      Subscription s = active.get();
      if (s.getRoomId() == null || s.getSeatId() == null) {
        continue;
      }
      String roomName =
          roomNames.computeIfAbsent(
              s.getRoomId(), rid -> library.room(rid).map(RoomView::name).orElse(null));
      Map<String, String> seatNums =
          seatNumsByRoom.computeIfAbsent(
              s.getRoomId(),
              rid ->
                  library.seatsInRoom(rid).stream()
                      .collect(Collectors.toMap(SeatView::id, SeatView::seatNumber, (a, b) -> a)));
      String seatNum = seatNums.get(s.getSeatId());
      if (seatNum == null) {
        continue;
      }
      labels.put(e.getKey(), roomName != null ? roomName + "-" + seatNum : seatNum);
    }
    return labels;
  }

  private MemberListItem toListItem(
      Member m, List<Subscription> subs, WaitlistEntry waiting, String currentSeat) {
    Optional<Subscription> active =
        subs.stream().filter(s -> Subscription.ACTIVE.equals(s.getStatus())).findFirst();

    String category;
    String statusLabel;
    String planName = null;
    String endDate = null;

    if (active.isPresent()) {
      category = MemberListItem.CURRENT;
      statusLabel = "Active";
      planName = active.get().getPlanName();
      endDate = active.get().getEndDate() != null ? active.get().getEndDate().toString() : null;
    } else if (waiting != null) {
      category = MemberListItem.WAITING;
      statusLabel =
          WaitlistEntry.NOTIFIED.equals(waiting.getStatus())
              ? "Seat offered — awaiting confirmation"
              : "Waiting for a seat";
    } else if (subs.isEmpty()) {
      // Registered, but never allocated a seat and not queued for one — waiting, not past.
      category = MemberListItem.WAITING;
      statusLabel = "Not yet allocated";
    } else {
      category = MemberListItem.PAST;
      Optional<Subscription> latest =
          subs.stream()
              .max(
                  Comparator.comparing(
                      Subscription::getEndDate, Comparator.nullsFirst(Comparator.naturalOrder())));
      statusLabel = Subscription.displayLabel(latest.get().getStatus());
      planName = latest.get().getPlanName();
      endDate = latest.get().getEndDate() != null ? latest.get().getEndDate().toString() : null;
    }

    return new MemberListItem(
        m.getId(),
        m.getMembershipId(),
        m.getFullName(),
        m.getPrimaryMobile(),
        m.getPhotoKey(),
        m.getIdProofFileKey(),
        m.getIdProofNumberMasked(),
        m.isIdProofVerifiedPendingUpload(),
        m.getCustomFields(),
        m.isErased(),
        category,
        statusLabel,
        planName,
        endDate,
        category.equals(MemberListItem.CURRENT) ? currentSeat : null);
  }

  // --- DPDP erasure (M10) -----------------------------------------------------

  /**
   * Anonymize a member on data-subject request. PII (name, mobile, custom fields, ID numbers,
   * photo, ID scan) is removed; the membership ID and the member's financial records survive,
   * de-identified, for bookkeeping. Blocked while a subscription is still ACTIVE/PAUSED — cancel
   * first.
   *
   * <p>The audit record deliberately contains no PII: the audit log is immutable, so anything
   * written there would outlive the erasure.
   */
  public Member erase(String memberId) {
    Member member = get(memberId);
    if (member.isErased()) {
      return member;
    }
    String tenant = TenantContext.require();
    boolean live =
        subscriptions.findByTenantIdAndMemberId(tenant, memberId).stream()
            .anyMatch(
                s ->
                    Subscription.ACTIVE.equals(s.getStatus())
                        || Subscription.PAUSED.equals(s.getStatus()));
    if (live) {
      throw ApiException.badRequest(
          "Member has an active or paused subscription — cancel it before erasure");
    }

    kycArtifacts.deleteArtifacts(member);
    member.setFullName("Erased member");
    member.setPrimaryMobile(null);
    member.setCustomFields(new HashMap<>());
    member.setErased(true);
    member.setErasedAt(Instant.now());
    Member saved = members.save(member);

    audit.record(
        AuditActions.MEMBER_ERASED,
        "Member",
        memberId,
        null,
        Map.of("membershipId", saved.getMembershipId()),
        "Erased personal data of member " + saved.getMembershipId());
    return saved;
  }

  // --- bulk import ----------------------------------------------------------

  public ImportSummary importRows(List<Map<String, Object>> rows) {
    List<ImportRowResult> results = new ArrayList<>();
    int created = 0;
    int failed = 0;
    for (int i = 0; i < rows.size(); i++) {
      int rowNumber = i + 1;
      try {
        Member member = register(rows.get(i));
        results.add(new ImportRowResult(rowNumber, "OK", member.getMembershipId(), null));
        created++;
      } catch (ValidationException ve) {
        results.add(new ImportRowResult(rowNumber, "ERROR", null, flatten(ve)));
        failed++;
      } catch (ApiException ae) {
        results.add(new ImportRowResult(rowNumber, "ERROR", null, ae.getMessage()));
        failed++;
      }
    }
    return new ImportSummary(rows.size(), created, failed, results);
  }

  // --- helpers --------------------------------------------------------------

  private String nextMembershipId() {
    long seq = sequences.next("member");
    return String.format(Locale.ROOT, "%s-%d-%05d", libCode(), Year.now().getValue(), seq);
  }

  private String libCode() {
    MembershipTenantInfo info =
        mongoTemplate.findById(TenantContext.require(), MembershipTenantInfo.class);
    return info != null && info.getLibCode() != null ? info.getLibCode() : "MEM";
  }

  private String flatten(ValidationException ve) {
    List<String> parts = new ArrayList<>();
    ve.fieldErrors().forEach((field, messages) -> parts.add(String.join("; ", messages)));
    return String.join(" | ", parts);
  }

  private String asText(Object value) {
    return value == null ? null : value.toString();
  }
}
