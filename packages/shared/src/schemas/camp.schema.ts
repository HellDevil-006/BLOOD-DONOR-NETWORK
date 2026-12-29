import { z } from 'zod';

export const createCampSchema = z.object({
  title: z.string().trim().min(3, 'Camp title is required').max(150),
  locationName: z.string().trim().min(3, 'Venue name/address is required').max(200),
  city: z.string().trim().min(2, 'City is required').max(80),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  date: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?/)),
  description: z.string().trim().max(600).optional(),
});

export const listCampsQuerySchema = z.object({
  city: z.string().trim().optional(),
});

export type CreateCampInput = z.infer<typeof createCampSchema>;
export type ListCampsQuery = z.infer<typeof listCampsQuerySchema>;
