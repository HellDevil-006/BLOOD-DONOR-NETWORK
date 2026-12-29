export const BLOOD_GROUPS = [
  'O-',
  'O+',
  'A-',
  'A+',
  'B-',
  'B+',
  'AB-',
  'AB+',
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];

/**
 * Maps a recipient's needed blood group to the list of compatible RBC donor blood groups.
 * Example: An A+ patient can receive from O-, O+, A-, or A+ donors.
 */
export const COMPATIBLE_DONOR_MAP: Record<BloodGroup, readonly BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function getCompatibleDonorGroups(recipientGroup: BloodGroup): readonly BloodGroup[] {
  return COMPATIBLE_DONOR_MAP[recipientGroup];
}

export const DONATION_ELIGIBILITY_DAYS = 90;
export const MIN_SEARCH_RADIUS_KM = 15;
export const DEFAULT_SEARCH_RADIUS_KM = 30;
export const MAX_SEARCH_RADIUS_KM = 100;
export const AREA_RADIUS_OPTIONS_KM = [15, 20, 25, 30, 50] as const;
export const ESCALATION_RADII_KM = [15, 30, 50, 75] as const;
