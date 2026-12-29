import { z } from 'zod';

export const USER_ROLES = ['DONOR', 'REQUESTER', 'HOSPITAL', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const REGISTERABLE_ROLES = ['DONOR', 'REQUESTER', 'HOSPITAL'] as const;

export const phoneSchema = z
  .string()
  .trim()
  .regex(
    /^(\+91|0)?[6-9]\d{9}$|^\+[1-9]\d{7,14}$/,
    'Enter a valid mobile number (e.g. +919876543210 or 9876543210)',
  );

export function normalizePhone(phone: string): string {
  const cleaned = phone.replace(/[\s-]/g, '');
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^0[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned.slice(1)}`;
  }
  return cleaned;
}

export const captchaLoginSchema = z.object({
  phone: phoneSchema,
  captchaId: z.string().min(1, 'CAPTCHA challenge is required'),
  captchaAnswer: z.string().trim().min(1, 'Please enter the CAPTCHA characters').max(12),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
  email: z.string().trim().email('Enter a valid email address').optional().or(z.literal('')),
  role: z.enum(REGISTERABLE_ROLES).optional(),
  consentGiven: z.boolean().optional(),
});

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
  email: z.string().trim().email('Enter a valid email address').nullable().optional().or(z.literal('')),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export interface CaptchaChallengeResponse {
  captchaId: string;
  svgDataUrl: string;
  expiresInSeconds: number;
}

export type CaptchaLoginInput = z.infer<typeof captchaLoginSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
