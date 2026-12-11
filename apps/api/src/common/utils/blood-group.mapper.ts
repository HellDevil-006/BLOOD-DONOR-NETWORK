import { BloodGroup as PrismaBloodGroup } from '@prisma/client';
import type { BloodGroup } from '@blood-donor/shared';

const TO_PRISMA_MAP: Record<BloodGroup, PrismaBloodGroup> = {
  'O-': PrismaBloodGroup.O_NEG,
  'O+': PrismaBloodGroup.O_POS,
  'A-': PrismaBloodGroup.A_NEG,
  'A+': PrismaBloodGroup.A_POS,
  'B-': PrismaBloodGroup.B_NEG,
  'B+': PrismaBloodGroup.B_POS,
  'AB-': PrismaBloodGroup.AB_NEG,
  'AB+': PrismaBloodGroup.AB_POS,
};

const FROM_PRISMA_MAP: Record<PrismaBloodGroup, BloodGroup> = {
  [PrismaBloodGroup.O_NEG]: 'O-',
  [PrismaBloodGroup.O_POS]: 'O+',
  [PrismaBloodGroup.A_NEG]: 'A-',
  [PrismaBloodGroup.A_POS]: 'A+',
  [PrismaBloodGroup.B_NEG]: 'B-',
  [PrismaBloodGroup.B_POS]: 'B+',
  [PrismaBloodGroup.AB_NEG]: 'AB-',
  [PrismaBloodGroup.AB_POS]: 'AB+',
};

export function toPrismaBloodGroup(group: BloodGroup): PrismaBloodGroup {
  return TO_PRISMA_MAP[group];
}

export function fromPrismaBloodGroup(group: PrismaBloodGroup): BloodGroup {
  return FROM_PRISMA_MAP[group];
}
