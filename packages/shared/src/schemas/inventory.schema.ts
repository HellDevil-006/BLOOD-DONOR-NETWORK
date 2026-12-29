import { z } from 'zod';
import { BLOOD_GROUPS } from '../constants/blood-groups';
import { phoneSchema } from './auth.schema';

export const registerHospitalSchema = z.object({
  name: z.string().trim().min(2, 'Hospital or blood bank name is required').max(150),
  address: z.string().trim().min(5, 'Address is required').max(250),
  city: z.string().trim().min(2, 'City is required').max(80),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  contactPhone: phoneSchema,
});

export const updateInventorySchema = z.object({
  hospitalId: z.string().min(1, 'Hospital ID is required'),
  bloodGroup: z.enum(BLOOD_GROUPS),
  unitsAvailable: z.coerce.number().int().min(0).max(500),
});

export const searchInventoryQuerySchema = z.object({
  hospitalId: z.string().optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  city: z.string().trim().optional(),
});

export type RegisterHospitalInput = z.infer<typeof registerHospitalSchema>;
export type UpdateInventoryInput = z.infer<typeof updateInventorySchema>;
export type SearchInventoryQuery = z.infer<typeof searchInventoryQuerySchema>;
