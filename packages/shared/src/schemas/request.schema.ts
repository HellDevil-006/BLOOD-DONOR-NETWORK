import { z } from 'zod';
import {
  BLOOD_GROUPS,
  DEFAULT_SEARCH_RADIUS_KM,
  MAX_SEARCH_RADIUS_KM,
  MIN_SEARCH_RADIUS_KM,
} from '../constants/blood-groups';

export const URGENCY_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const REQUEST_STATUSES = ['OPEN', 'FULFILLED', 'CANCELLED'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const RESPONSE_STATUSES = ['NOTIFIED', 'ACCEPTED', 'DECLINED', 'DONATED'] as const;
export type ResponseStatus = (typeof RESPONSE_STATUSES)[number];

export const createBloodRequestSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS),
  units: z.coerce.number().int().min(1, 'At least 1 unit required').max(20),
  hospitalName: z.string().trim().min(2, 'Hospital name is required').max(150),
  hospitalId: z.string().uuid().optional(),
  urgency: z.enum(URGENCY_LEVELS).default('HIGH'),
  neededBy: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5, 'Address is required').max(250),
  radiusKm: z.coerce
    .number()
    .min(MIN_SEARCH_RADIUS_KM)
    .max(MAX_SEARCH_RADIUS_KM)
    .default(DEFAULT_SEARCH_RADIUS_KM)
    .optional(),
  sendSms: z.boolean().default(false).optional(),
  sendEmail: z.boolean().default(true).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const expandRadiusSchema = z.object({
  radiusKm: z.coerce.number().min(MIN_SEARCH_RADIUS_KM).max(MAX_SEARCH_RADIUS_KM).default(30),
});

export const notifySmsSchema = z.object({
  radiusKm: z.coerce.number().min(MIN_SEARCH_RADIUS_KM).max(MAX_SEARCH_RADIUS_KM).default(30).optional(),
  customMessage: z.string().trim().max(240).optional(),
});

export const notifyEmailSchema = z.object({
  radiusKm: z.coerce.number().min(MIN_SEARCH_RADIUS_KM).max(MAX_SEARCH_RADIUS_KM).default(30).optional(),
  customMessage: z.string().trim().max(400).optional(),
});

export const respondToRequestSchema = z.object({
  status: z.enum(['ACCEPTED', 'DECLINED']),
});

export const updateRequestStatusSchema = z.object({
  status: z.enum(['OPEN', 'FULFILLED', 'CANCELLED']),
});

export const listRequestsQuerySchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  status: z.enum(REQUEST_STATUSES).optional(),
  urgency: z.enum(URGENCY_LEVELS).optional(),
  city: z.string().trim().optional(),
  mine: z.coerce.boolean().optional(),
});

export type CreateBloodRequestInput = z.infer<typeof createBloodRequestSchema>;
export type ExpandRadiusInput = z.infer<typeof expandRadiusSchema>;
export type NotifySmsInput = z.infer<typeof notifySmsSchema>;
export type NotifyEmailInput = z.infer<typeof notifyEmailSchema>;
export type RespondToRequestInput = z.infer<typeof respondToRequestSchema>;
export type UpdateRequestStatusInput = z.infer<typeof updateRequestStatusSchema>;
export type ListRequestsQuery = z.infer<typeof listRequestsQuerySchema>;
