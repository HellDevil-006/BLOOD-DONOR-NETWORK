import type { BloodGroup } from '../constants/blood-groups';
import type { UserRole } from '../schemas/auth.schema';
import type { DonorBadge } from '../schemas/donation.schema';
import type { Gender } from '../schemas/donor.schema';
import type { RequestStatus, ResponseStatus, UrgencyLevel } from '../schemas/request.schema';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  role: UserRole;
  isVerified: boolean;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface NearbyDonorSummary {
  donorId: string;
  displayName: string;
  bloodGroup: BloodGroup;
  city: string;
  distanceKm: number;
  isEligible: boolean;
  /** Approximate coordinates (rounded for privacy — never exact home location) */
  approxLat: number;
  approxLng: number;
}

export interface DonorProfileResponse {
  id: string;
  userId: string;
  bloodGroup: BloodGroup;
  gender?: Gender | null;
  dob?: string | null;
  weightKg?: number | null;
  lastDonationDate?: string | null;
  isAvailable: boolean;
  latitude: number;
  longitude: number;
  city: string;
  state?: string | null;
  eligibility: {
    isEligible: boolean;
    daysRemaining: number;
    nextEligibleDate: string | null;
  };
}

export interface BloodRequestSummary {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterPhone?: string;
  hospitalName: string;
  bloodGroup: BloodGroup;
  units: number;
  urgency: UrgencyLevel;
  status: RequestStatus;
  neededBy: string;
  latitude: number;
  longitude: number;
  city: string;
  address: string;
  notes?: string | null;
  createdAt: string;
  matchedCount?: number;
  acceptedCount?: number;
}

export interface RequestDonorMatch {
  id: string;
  donorId: string;
  donorName: string;
  donorBloodGroup: BloodGroup;
  status: ResponseStatus;
  distanceKm: number | null;
  /** Only populated once donor status is ACCEPTED or DONATED */
  donorPhone?: string;
  notifiedAt: string;
  respondedAt?: string | null;
}

export interface InventoryItemSummary {
  id: string;
  hospitalId: string;
  hospitalName: string;
  city: string;
  address: string;
  contactPhone: string;
  isHospitalVerified: boolean;
  bloodGroup: BloodGroup;
  unitsAvailable: number;
  updatedAt: string;
}

export interface HospitalSummary {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  contactPhone: string;
  isVerified: boolean;
  createdAt: string;
  inventory: Array<{
    bloodGroup: BloodGroup;
    unitsAvailable: number;
    updatedAt: string;
  }>;
}

export interface CampSummary {
  id: string;
  organizerId: string;
  organizerName: string;
  title: string;
  locationName: string;
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  date: string;
  description?: string | null;
  registeredCount: number;
  isRegistered: boolean;
  createdAt: string;
}

export interface DonationRecordSummary {
  id: string;
  donorId: string;
  donorName: string;
  bloodGroup?: BloodGroup | null;
  requestId?: string | null;
  hospitalId?: string | null;
  hospitalName?: string | null;
  donatedAt: string;
  units: number;
}

export interface DonationHistoryResponse {
  totalDonations: number;
  totalUnits: number;
  badges: DonorBadge[];
  donations: DonationRecordSummary[];
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  metadata?: Record<string, string> | null;
  createdAt: string;
}

export interface AdminStatsSummary {
  totalUsers: number;
  verifiedUsers: number;
  totalDonors: number;
  availableDonors: number;
  totalHospitals: number;
  verifiedHospitals: number;
  openRequests: number;
  fulfilledRequests: number;
  totalDonations: number;
  upcomingCamps: number;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  isVerified: boolean;
  createdAt: string;
}
