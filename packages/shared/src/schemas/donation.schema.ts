import { z } from 'zod';

export const recordDonationSchema = z.object({
  requestId: z.string().optional(),
  hospitalId: z.string().optional(),
  hospitalName: z.string().trim().min(2).max(150).optional(),
  donatedAt: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .optional(),
  units: z.coerce.number().int().min(1).max(3).default(1),
});

export type RecordDonationInput = z.infer<typeof recordDonationSchema>;

export interface DonorBadge {
  id: string;
  title: string;
  description: string;
  threshold: number;
  earned: boolean;
}

export function computeDonorBadges(totalDonations: number): DonorBadge[] {
  const milestones = [
    {
      id: 'first-drop',
      title: 'First Drop',
      description: 'Completed your first life-saving blood donation',
      threshold: 1,
    },
    {
      id: 'lifesaver-3',
      title: '3x Lifesaver',
      description: 'Donated 3 times — up to 9 lives impacted',
      threshold: 3,
    },
    {
      id: 'hero-5',
      title: '5x Blood Hero',
      description: 'Consistent emergency donor with 5 donations',
      threshold: 5,
    },
    {
      id: 'legend-10',
      title: '10x Guardian',
      description: 'Completed 10+ voluntary blood donations',
      threshold: 10,
    },
  ];

  return milestones.map((m) => ({
    ...m,
    earned: totalDonations >= m.threshold,
  }));
}
