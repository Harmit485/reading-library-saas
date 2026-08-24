// Mirrors the backend contract served by GET /api/config/fields/{entity}
// (com.libraryapp.platform.config.FieldDefinition).

export type FieldType =
  | 'TEXT'
  | 'NUMBER'
  | 'DATE'
  | 'DROPDOWN'
  | 'BOOLEAN'
  | 'FILE_UPLOAD';

export interface FieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  visible: boolean;
  helpText: string | null;
  validationPattern: string | null;
  options: string[];
  custom: boolean;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  userId: string;
  tenantId: string | null;
  tenantSlug: string | null;
  fullName: string;
  authorities: string[];
}

export interface TenantSummary {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  gstNumber: string | null;
  hasLogo: boolean;
  createdAt: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  tenantId: string | null;
  authorities: string[];
  status: string;
}

export interface ComplianceSummary {
  tenantId: string;
  slug: string;
  name: string;
  idProofNumberMasked: string | null;
  hasIdProofFile: boolean;
  hasBusinessDoc: boolean;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  verificationNote: string | null;
}

// --- M8: notifications ---
// Spring Data's Page<T> JSON envelope — only the fields the UI actually reads.
export interface Page<T> {
  content: T[];
  totalElements: number;
}

export interface InboxMessage {
  id: string;
  recipientContact: string | null;
  eventType: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}
export interface ResolvedTemplate {
  eventType: string;
  title: string;
  body: string;
  customised: boolean;
}
export interface DeadLetter {
  id: string;
  topic: string;
  error: string | null;
  createdAt: string;
}

// --- M7: marketing & public page ---
export interface SuccessStory {
  id: string;
  name: string;
  exam: string | null;
  rank: string | null;
  year: number;
  testimonial: string | null;
  videoUrl: string | null;
  photoKey: string | null;
  category: string | null;
  featured: boolean;
  ordering: number;
  published: boolean;
  consentAt: string | null;
  consentName: string | null;
}
export interface GalleryCandidate {
  memberId: string;
  fullName: string;
  targetExam: string;
}
export interface Lead {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  message: string | null;
  source: string;
  status: string;
}
export interface PublicPageData {
  library: {
    name: string;
    tagline: string | null;
    about: string | null;
    amenities: string[];
    timings: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    mapsUrl: string | null;
    hasLogo: boolean;
  };
  plans: { name: string; price: number; durationDays: number }[];
  stories: {
    id: string;
    name: string;
    exam: string | null;
    rank: string | null;
    year: number;
    testimonial: string | null;
    videoUrl: string | null;
    hasPhoto: boolean;
  }[];
  galleryPhotos: { id: string; caption: string | null }[];
  availability: { totalSeats: number; occupied: number; available: number };
}

export interface PublicProfile {
  id: string | null;
  tagline: string | null;
  about: string | null;
  amenities: string[];
  timings: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  mapsUrl: string | null;
}

export interface FacilityPhoto {
  id: string;
  tenantId: string;
  photoKey: string | null;
  caption: string | null;
  ordering: number;
}

// Uniform error body from the backend GlobalExceptionHandler.
export interface ApiErrorBody {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  fieldErrors: Record<string, string[]> | null;
}

// --- M6: dashboard ---
export interface DashboardPeriod {
  from: string;
  to: string;
  revenue: number;
  expenses: number;
  net: number;
  paymentModeSplit: Record<string, number>;
}
export interface DashboardData {
  period: DashboardPeriod;
  totalOutstanding: number;
  membership: {
    activeMembers: number;
    activeSubscriptions: number;
    newMembersThisMonth: number;
    expiring7: number;
    expiring30: number;
    waitlistCount: number;
  };
  occupancy: {
    activeSeats: number;
    activeAllocations: number;
    overallPercent: number;
    perShift: { shiftId: string; shiftName: string; allocated: number; capacity: number; percent: number }[];
  };
  // Cash-flow series for the selected period: `date` is YYYY-MM-DD (daily) or YYYY-MM (monthly).
  cashflow: { date: string; revenue: number; expense: number }[];
}

// --- M5: payments & expenses ---
export interface Payment {
  id: string;
  memberId: string;
  subscriptionId: string | null;
  amount: number;
  mode: string;
  reference: string | null;
  recordedFor: string;
  receiptNumber: string;
  type: string;
  backdated: boolean;
}
export interface DuesBucket {
  label: string;
  count: number;
  amount: number;
}
export interface DuesReport {
  totalOutstanding: number;
  bucket0to7: DuesBucket;
  bucket8to30: DuesBucket;
  bucket30plus: DuesBucket;
  lines: {
    memberId: string;
    memberName: string;
    subscriptionId: string;
    outstanding: number;
    ageDays: number;
  }[];
}
export interface Expense {
  id: string;
  category: string;
  amount: number;
  vendorId: string | null;
  recordedFor: string;
  note: string | null;
  status: string;
}
export interface ExpenseCategory {
  id: string;
  name: string;
}
export interface CategoryTotal {
  category: string;
  total: number;
}

// --- M4: attendance ---
export interface CheckInCandidate {
  memberId: string;
  membershipId: string;
  fullName: string;
  primaryMobile: string | null;
  checkedIn: boolean;
}
export interface AttendanceSession {
  id: string;
  memberId: string;
  membershipId: string;
  fullName: string;
  seatId: string | null;
  checkInAt: string;
  checkOutAt: string | null;
  status: string;
  source: string;
}

// --- M3: subscriptions & allocation ---
export type SeatAvailStatus = 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE' | 'INACTIVE';
export interface SeatAvailability {
  seatId: string;
  seatNumber: string;
  row: number;
  col: number;
  status: SeatAvailStatus;
}
export interface Subscription {
  id: string;
  memberId: string;
  planName: string;
  seatId: string;
  roomId: string;
  shiftId: string;
  startDate: string;
  endDate: string;
  status: string;
  price: number;
  refundAmount: number | null;
  // Read-only allocation labels resolved server-side (null if the seat/room no longer resolves).
  roomName: string | null;
  seatNumber: string | null;
}

// Per-seat occupancy for the room seat map (GET /api/allocations/occupancy).
export interface SeatOccupant {
  memberId: string;
  memberName: string;
  shiftId: string | null;
  shiftName: string | null;
  subscriptionId: string | null;
  planName: string | null;
  endDate: string | null;
}
export interface SeatOccupancy {
  seatId: string;
  seatNumber: string;
  row: number;
  col: number;
  seatStatus: SeatStatus;
  occupants: SeatOccupant[];
}

// --- M2: members / KYC ---
export type MemberCategory = 'CURRENT' | 'WAITING' | 'PAST';

export interface MemberDetail {
  id: string;
  membershipId: string;
  fullName: string;
  primaryMobile: string | null;
  photoKey: string | null;
  idProofFileKey: string | null;
  idProofNumberMasked: string | null;
  idProofVerifiedPendingUpload: boolean;
  customFields: Record<string, unknown>;
  erased: boolean;
  category: MemberCategory;
  statusLabel: string;
  planName: string | null;
  subscriptionEndDate: string | null;
  // Friendly "Room-Seat" label for the member's active subscription (e.g. "Hall A-12"); null unless CURRENT.
  currentSeat: string | null;
}

// Proper admin-facing names for the raw Subscription.status enum.
export const SUBSCRIPTION_STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

export interface ImportRowResult {
  row: number;
  status: 'OK' | 'ERROR';
  membershipId: string | null;
  error: string | null;
}
export interface ImportSummary {
  total: number;
  created: number;
  failed: number;
  rows: ImportRowResult[];
}

// --- M1: library setup ---
export type GenderPolicy = 'LADIES' | 'GENTS' | 'ANY';
export type AllocationMode = 'DEDICATED' | 'FLOATING' | 'SHIFT_BASED_DEDICATED';
export type CellType = 'SEAT' | 'AISLE' | 'BLOCKED';
export type SeatStatus = 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE';

export interface Room {
  id: string;
  name: string;
  genderPolicy: GenderPolicy;
  ac: boolean;
  allocationMode: AllocationMode;
  rows: number;
  cols: number;
  layout: CellType[][];
  amenities: string[];
}

export interface Seat {
  id: string;
  roomId: string;
  row: number;
  col: number;
  seatNumber: string;
  nearWindow: boolean;
  plugPoint: boolean;
  locker: boolean;
  status: SeatStatus;
}

export interface Shift {
  id: string;
  name: string;
  startMinute: number;
  endMinute: number;
}

export interface Plan {
  id: string;
  name: string;
  roomId: string | null;
  shiftId: string | null;
  allocationMode: AllocationMode;
  durationDays: number;
  price: number;
  joiningFee: number;
  securityDeposit: number;
  securityDepositRefundable: boolean;
  lateFeePerDay: number;
  discountPercent: number;
  active: boolean;
}

// --- Money position (GET /api/members/{id}/account) -------------------------
// `outstanding` and `refundable` are the amounts the desk should default to when
// collecting or refunding; they are payment-aware, so we never offer to refund
// money the member never handed over.
export interface SubscriptionAccount {
  subscriptionId: string;
  planName: string;
  status: string;
  startDate: string;
  endDate: string;
  cancelledOn: string | null;
  durationDays: number;
  daysUsed: number;
  price: number;
  joiningFee: number;
  securityDeposit: number;
  consumed: number;
  owed: number;
  paid: number;
  refunded: number;
  net: number;
  outstanding: number;
  refundable: number;
}

export interface MemberAccount {
  memberId: string;
  totalPaid: number;
  totalRefunded: number;
  netCollected: number;
  totalOwed: number;
  outstanding: number;
  refundable: number;
  paymentCount: number;
  subscriptions: SubscriptionAccount[];
}

// --- Seat occupancy history -------------------------------------------------
export interface AllocationPeriod {
  allocationId: string;
  subscriptionId: string;
  memberId: string;
  memberName: string | null;
  membershipId: string | null;
  seatId: string;
  seatNumber: string | null;
  roomId: string;
  roomName: string | null;
  shiftId: string;
  shiftName: string | null;
  allocatedAt: string;
  releasedAt: string | null;
  current: boolean;
}

export interface SeatStint {
  memberId: string;
  memberName: string | null;
  membershipId: string | null;
  subscriptionId: string;
  shiftName: string | null;
  from: string;
  to: string | null;
  current: boolean;
  days: number;
  revenue: number;
}

export interface SeatLedger {
  seatId: string;
  seatNumber: string | null;
  roomName: string | null;
  stintCount: number;
  distinctMembers: number;
  occupiedDays: number;
  totalRevenue: number;
  stints: SeatStint[];
}
