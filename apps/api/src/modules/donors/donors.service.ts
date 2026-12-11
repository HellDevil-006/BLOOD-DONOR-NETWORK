import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BloodGroup,
  checkDonationEligibility,
  DonorProfileResponse,
  Gender,
  getCompatibleDonorGroups,
  NearbyDonorSummary,
  NearbyDonorsQuery,
  UpsertDonorProfileInput,
} from '@blood-donor/shared';
import { fromPrismaBloodGroup, toPrismaBloodGroup } from '../../common/utils/blood-group.mapper';
import { PrismaService } from '../../prisma/prisma.service';

interface NearbyDonorRawRow {
  user_id: string;
  name: string;
  blood_group: string;
  city: string;
  latitude: number;
  longitude: number;
  last_donation_date: Date | null;
  distance_meters: number;
}

@Injectable()
export class DonorsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string): Promise<DonorProfileResponse> {
    const profile = await this.prisma.donorProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Donor profile not created yet');
    }

    return this.mapProfile(profile);
  }

  async upsertMyProfile(userId: string, input: UpsertDonorProfileInput): Promise<DonorProfileResponse> {
    const prismaGroup = toPrismaBloodGroup(input.bloodGroup);
    const dob = input.dob ? new Date(input.dob) : null;
    const lastDonationDate = input.lastDonationDate ? new Date(input.lastDonationDate) : null;

    const profile = await this.prisma.donorProfile.upsert({
      where: { userId },
      create: {
        userId,
        bloodGroup: prismaGroup,
        gender: input.gender,
        dob,
        weightKg: input.weightKg,
        lastDonationDate,
        isAvailable: input.isAvailable,
        latitude: input.latitude,
        longitude: input.longitude,
        city: input.city,
        state: input.state,
      },
      update: {
        bloodGroup: prismaGroup,
        gender: input.gender,
        dob,
        weightKg: input.weightKg,
        lastDonationDate,
        isAvailable: input.isAvailable,
        latitude: input.latitude,
        longitude: input.longitude,
        city: input.city,
        state: input.state,
      },
    });

    await this.prisma.$executeRaw`
      UPDATE donor_profiles
      SET location = ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography
      WHERE id = ${profile.id}
    `;

    return this.mapProfile(profile);
  }

  /**
   * Finds nearby compatible, available, and eligible donors using PostGIS ST_DWithin & ST_Distance.
   * Exact coordinates and phone numbers are never returned by this public/search endpoint.
   */
  async findNearbyCompatibleDonors(
    query: NearbyDonorsQuery,
    excludeUserIds: string[] = [],
    limit = 50,
  ): Promise<NearbyDonorSummary[]> {
    const compatibleGroups = getCompatibleDonorGroups(query.group);
    const radiusMeters = query.radius * 1000;

    const inMemoryStore = this.prisma.getInMemoryStore();
    let rows: NearbyDonorRawRow[];

    if (inMemoryStore) {
      rows = inMemoryStore.findNearbyCompatibleDonors(
        compatibleGroups,
        query.lat,
        query.lng,
        query.radius,
        excludeUserIds,
        limit,
      );
    } else {
      const exclusionClause =
        excludeUserIds.length > 0
          ? Prisma.sql`AND u.id NOT IN (${Prisma.join(excludeUserIds)})`
          : Prisma.empty;

      rows = await this.prisma.$queryRaw<NearbyDonorRawRow[]>`
      SELECT
        u.id AS user_id,
        u.name AS name,
        dp.blood_group::text AS blood_group,
        dp.city AS city,
        dp.latitude AS latitude,
        dp.longitude AS longitude,
        dp.last_donation_date AS last_donation_date,
        ST_Distance(
          dp.location,
          ST_SetSRID(ST_MakePoint(${query.lng}, ${query.lat}), 4326)::geography
        ) AS distance_meters
      FROM donor_profiles dp
      INNER JOIN users u ON u.id = dp.user_id
      WHERE u.deleted_at IS NULL
        AND dp.is_available = true
        AND dp.location IS NOT NULL
        AND dp.blood_group::text IN (${Prisma.join([...compatibleGroups])})
        AND (
          dp.last_donation_date IS NULL
          OR dp.last_donation_date <= NOW() - INTERVAL '90 days'
        )
        AND ST_DWithin(
          dp.location,
          ST_SetSRID(ST_MakePoint(${query.lng}, ${query.lat}), 4326)::geography,
          ${radiusMeters}
        )
        ${exclusionClause}
      ORDER BY distance_meters ASC
      LIMIT ${limit}
    `;
    }

    return rows.map((row) => ({
      donorId: row.user_id,
      displayName: this.maskName(row.name),
      bloodGroup: row.blood_group as BloodGroup,
      city: row.city,
      distanceKm: Math.round((row.distance_meters / 1000) * 10) / 10,
      isEligible: checkDonationEligibility(row.last_donation_date).isEligible,
      // Round coordinates to ~1.1km precision for privacy on public maps
      approxLat: Math.round(row.latitude * 100) / 100,
      approxLng: Math.round(row.longitude * 100) / 100,
    }));
  }

  private maskName(fullName: string): string {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[1][0]}.`;
  }

  private mapProfile(profile: {
    id: string;
    userId: string;
    bloodGroup: any;
    gender: any;
    dob: Date | null;
    weightKg: number | null;
    lastDonationDate: Date | null;
    isAvailable: boolean;
    latitude: number;
    longitude: number;
    city: string;
    state: string | null;
  }): DonorProfileResponse {
    return {
      id: profile.id,
      userId: profile.userId,
      bloodGroup: fromPrismaBloodGroup(profile.bloodGroup),
      gender: (profile.gender as Gender | null) ?? null,
      dob: profile.dob ? profile.dob.toISOString() : null,
      weightKg: profile.weightKg,
      lastDonationDate: profile.lastDonationDate ? profile.lastDonationDate.toISOString() : null,
      isAvailable: profile.isAvailable,
      latitude: profile.latitude,
      longitude: profile.longitude,
      city: profile.city,
      state: profile.state,
      eligibility: checkDonationEligibility(profile.lastDonationDate),
    };
  }
}
