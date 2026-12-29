import { z } from 'zod';

export const verifyEntitySchema = z.object({
  isVerified: z.boolean(),
});

export type VerifyEntityInput = z.infer<typeof verifyEntitySchema>;
