import type { BloodGroup } from '../constants/blood-groups';
import type { UserRole } from '../schemas/auth.schema';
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
