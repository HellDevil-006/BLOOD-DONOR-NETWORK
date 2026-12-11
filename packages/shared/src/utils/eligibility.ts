import { DONATION_ELIGIBILITY_DAYS } from '../constants/blood-groups';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export interface EligibilityResult {
  isEligible: boolean;
  daysRemaining: number;
  nextEligibleDate: string | null;
}

/**
 * Checks if a donor has passed the minimum interval (default 90 days) since their last donation.
 */
export function checkDonationEligibility(
  lastDonationDate: Date | string | null | undefined,
  referenceDate: Date = new Date(),
  gapDays: number = DONATION_ELIGIBILITY_DAYS,
): EligibilityResult {
  if (!lastDonationDate) {
    return { isEligible: true, daysRemaining: 0, nextEligibleDate: null };
  }

  const lastDate = typeof lastDonationDate === 'string' ? new Date(lastDonationDate) : lastDonationDate;
  if (Number.isNaN(lastDate.getTime())) {
    return { isEligible: true, daysRemaining: 0, nextEligibleDate: null };
  }

  const nextDate = new Date(lastDate.getTime() + gapDays * MS_PER_DAY);
  const diffMs = nextDate.getTime() - referenceDate.getTime();
  if (diffMs <= 0) {
    return {
      isEligible: true,
      daysRemaining: 0,
      nextEligibleDate: nextDate.toISOString(),
    };
  }

  return {
    isEligible: false,
    daysRemaining: Math.ceil(diffMs / MS_PER_DAY),
    nextEligibleDate: nextDate.toISOString(),
  };
}

/**
 * Haversine distance in kilometers between two lat/lng coordinates.
 * Used as a fallback/helper alongside PostGIS spatial queries.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}
