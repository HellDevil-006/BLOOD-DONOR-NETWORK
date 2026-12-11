import { z } from 'zod';
import { BLOOD_GROUPS, DEFAULT_SEARCH_RADIUS_KM, MAX_SEARCH_RADIUS_KM } from '../constants/blood-groups';

export const GENDERS = ['MALE', 'FEMALE', 'OTHER'] as const;
export type Gender = (typeof GENDERS)[number];

export const upsertDonorProfileSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS),
  gender: z.enum(GENDERS).optional(),
  dob: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  weightKg: z.coerce.number().min(45, 'Minimum weight for blood donation is 45 kg').max(250).optional(),
  lastDonationDate: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .nullable()
    .optional(),
  isAvailable: z.boolean().default(true),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80).optional(),
});

export const nearbyDonorsQuerySchema = z.object({
  group: z.enum(BLOOD_GROUPS),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().min(1).max(MAX_SEARCH_RADIUS_KM).default(DEFAULT_SEARCH_RADIUS_KM),
});

export type UpsertDonorProfileInput = z.infer<typeof upsertDonorProfileSchema>;
export type NearbyDonorsQuery = z.infer<typeof nearbyDonorsQuerySchema>;
