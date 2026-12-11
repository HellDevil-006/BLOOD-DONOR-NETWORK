import { randomUUID } from 'node:crypto';
import {
  BloodGroup,
  calculateDistanceKm,
  checkDonationEligibility,
} from '@blood-donor/shared';
import { fromPrismaBloodGroup } from '../common/utils/blood-group.mapper';

interface UserRecord {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: string;
  isVerified: boolean;
  refreshTokenHash: string | null;
  consentGivenAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface DonorProfileRecord {
  id: string;
  userId: string;
  bloodGroup: any;
  gender: string | null;
  dob: Date | null;
  weightKg: number | null;
  lastDonationDate: Date | null;
  isAvailable: boolean;
  latitude: number;
  longitude: number;
  city: string;
  state: string | null;
  updatedAt: Date;
}

interface BloodRequestRecord {
  id: string;
  requesterId: string;
  hospitalId: string | null;
  hospitalName: string;
  bloodGroup: any;
  units: number;
  urgency: string;
  status: string;
  neededBy: Date;
  latitude: number;
  longitude: number;
  city: string;
  address: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface RequestResponseRecord {
  id: string;
  requestId: string;
  donorId: string;
  status: string;
  distanceKm: number | null;
  notifiedAt: Date;
  respondedAt: Date | null;
}

interface NotificationRecord {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  metadata: any;
  createdAt: Date;
}

export class InMemoryStore {
  private users: UserRecord[] = [];
  private donorProfiles: DonorProfileRecord[] = [];
  private bloodRequests: BloodRequestRecord[] = [];
  private requestResponses: RequestResponseRecord[] = [];
  private notifications: NotificationRecord[] = [];

  constructor() {
    this.seedSampleData();
  }

  private seedSampleData(): void {
    const now = new Date();
    const demoUsers: UserRecord[] = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Aarav Sharma',
        phone: '+919810000001',
        email: null,
        role: 'DONOR',
        isVerified: true,
        refreshTokenHash: null,
        consentGivenAt: now,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Priya Verma',
        phone: '+919810000002',
        email: null,
        role: 'DONOR',
        isVerified: true,
        refreshTokenHash: null,
        consentGivenAt: now,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        name: 'Rohan Mehta',
        phone: '+919810000003',
        email: null,
        role: 'REQUESTER',
        isVerified: true,
        refreshTokenHash: null,
        consentGivenAt: now,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ];
    this.users.push(...demoUsers);

    this.donorProfiles.push(
      {
        id: 'd1111111-1111-4111-8111-111111111111',
        userId: demoUsers[0].id,
        bloodGroup: 'O_NEG',
        gender: 'MALE',
        dob: null,
        weightKg: 70,
        lastDonationDate: null,
        isAvailable: true,
        latitude: 28.6185,
        longitude: 77.215,
        city: 'New Delhi',
        state: 'Delhi',
        updatedAt: now,
      },
      {
        id: 'd2222222-2222-4222-8222-222222222222',
        userId: demoUsers[1].id,
        bloodGroup: 'A_POS',
        gender: 'FEMALE',
        dob: null,
        weightKg: 58,
        lastDonationDate: null,
        isAvailable: true,
        latitude: 28.592,
        longitude: 77.224,
        city: 'New Delhi',
        state: 'Delhi',
        updatedAt: now,
      },
    );

    this.bloodRequests.push({
      id: 'r1111111-1111-4111-8111-111111111111',
      requesterId: demoUsers[2].id,
      hospitalId: null,
      hospitalName: 'AIIMS Trauma Centre',
      bloodGroup: 'O_POS',
      units: 2,
      urgency: 'CRITICAL',
      status: 'OPEN',
      neededBy: new Date(Date.now() + 4 * 3600 * 1000),
      latitude: 28.5672,
      longitude: 77.21,
      city: 'New Delhi',
      address: 'Ansari Nagar East',
      notes: 'Emergency surgery requirement',
      createdAt: now,
      updatedAt: now,
    });
  }

  readonly user = {
    findUnique: async ({ where }: { where: { id?: string; phone?: string } }) => {
      return (
        this.users.find(
          (u) =>
            (where.id !== undefined && u.id === where.id) ||
            (where.phone !== undefined && u.phone === where.phone),
        ) ?? null
      );
    },
    create: async ({ data }: { data: Partial<UserRecord> }) => {
      const now = new Date();
      const record: UserRecord = {
        id: randomUUID(),
        name: data.name ?? 'User',
        phone: data.phone!,
        email: data.email ?? null,
        role: data.role ?? 'DONOR',
        isVerified: data.isVerified ?? false,
        refreshTokenHash: data.refreshTokenHash ?? null,
        consentGivenAt: data.consentGivenAt ?? null,
        deletedAt: data.deletedAt ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.users.push(record);
      return record;
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<UserRecord>;
    }) => {
      const idx = this.users.findIndex((u) => u.id === where.id);
      if (idx === -1) throw new Error('User not found');
      this.users[idx] = { ...this.users[idx], ...data, updatedAt: new Date() };
      return this.users[idx];
    },
  };

  readonly donorProfile = {
    findUnique: async ({ where }: { where: { userId: string } }) => {
      return this.donorProfiles.find((p) => p.userId === where.userId) ?? null;
    },
    upsert: async ({
      where,
      create,
      update,
    }: {
      where: { userId: string };
      create: Partial<DonorProfileRecord>;
      update: Partial<DonorProfileRecord>;
    }) => {
      const idx = this.donorProfiles.findIndex((p) => p.userId === where.userId);
      if (idx !== -1) {
        this.donorProfiles[idx] = {
          ...this.donorProfiles[idx],
          ...update,
          updatedAt: new Date(),
        };
        return this.donorProfiles[idx];
      }
      const record: DonorProfileRecord = {
        id: randomUUID(),
        userId: where.userId,
        bloodGroup: create.bloodGroup,
        gender: create.gender ?? null,
        dob: create.dob ?? null,
        weightKg: create.weightKg ?? null,
        lastDonationDate: create.lastDonationDate ?? null,
        isAvailable: create.isAvailable ?? true,
        latitude: create.latitude!,
        longitude: create.longitude!,
        city: create.city!,
        state: create.state ?? null,
        updatedAt: new Date(),
      };
      this.donorProfiles.push(record);
      return record;
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { userId: string };
      data: Partial<DonorProfileRecord>;
    }) => {
      let count = 0;
      this.donorProfiles = this.donorProfiles.map((p) => {
        if (p.userId === where.userId) {
          count += 1;
          return { ...p, ...data, updatedAt: new Date() };
        }
        return p;
      });
      return { count };
    },
  };

  readonly bloodRequest = {
    create: async ({ data }: { data: Partial<BloodRequestRecord>; include?: any }) => {
      const now = new Date();
      const record: BloodRequestRecord = {
        id: randomUUID(),
        requesterId: data.requesterId!,
        hospitalId: data.hospitalId ?? null,
        hospitalName: data.hospitalName!,
        bloodGroup: data.bloodGroup,
        units: data.units!,
        urgency: data.urgency ?? 'HIGH',
        status: data.status ?? 'OPEN',
        neededBy: data.neededBy!,
        latitude: data.latitude!,
        longitude: data.longitude!,
        city: data.city!,
        address: data.address!,
        notes: data.notes ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.bloodRequests.push(record);
      const requester = this.users.find((u) => u.id === record.requesterId)!;
      return {
        ...record,
        requester: { id: requester.id, name: requester.name, phone: requester.phone },
      };
    },
    findUnique: async ({ where, include }: { where: { id: string }; include?: any }) => {
      const req = this.bloodRequests.find((r) => r.id === where.id);
      if (!req) return null;
      const requester = this.users.find((u) => u.id === req.requesterId)!;
      const responses = this.requestResponses
        .filter((res) => res.requestId === req.id)
        .map((res) => {
          const donor = this.users.find((u) => u.id === res.donorId)!;
          const profile = this.donorProfiles.find((p) => p.userId === donor.id);
          return {
            ...res,
            donor: {
              id: donor.id,
              name: donor.name,
              phone: donor.phone,
              donorProfile: profile ? { bloodGroup: profile.bloodGroup } : null,
            },
          };
        });

      return {
        ...req,
        ...(include?.requester
          ? { requester: { id: requester.id, name: requester.name, phone: requester.phone } }
          : {}),
        ...(include?.responses ? { responses } : {}),
      };
    },
    findMany: async ({ where = {} }: { where?: any; include?: any; orderBy?: any; take?: number }) => {
      return this.bloodRequests
        .filter((req) => {
          if (where.bloodGroup && req.bloodGroup !== where.bloodGroup) return false;
          if (where.status && req.status !== where.status) return false;
          if (where.urgency && req.urgency !== where.urgency) return false;
          if (where.requesterId && req.requesterId !== where.requesterId) return false;
          if (
            where.city?.contains &&
            !req.city.toLowerCase().includes(String(where.city.contains).toLowerCase())
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 50)
        .map((req) => {
          const requester = this.users.find((u) => u.id === req.requesterId)!;
          const responses = this.requestResponses
            .filter((r) => r.requestId === req.id)
            .map((r) => ({ status: r.status }));
          return {
            ...req,
            requester: { id: requester.id, name: requester.name },
            responses,
          };
        });
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<BloodRequestRecord>;
    }) => {
      const idx = this.bloodRequests.findIndex((r) => r.id === where.id);
      if (idx === -1) throw new Error('BloodRequest not found');
      this.bloodRequests[idx] = {
        ...this.bloodRequests[idx],
        ...data,
        updatedAt: new Date(),
      };
      const requester = this.users.find((u) => u.id === this.bloodRequests[idx].requesterId)!;
      return {
        ...this.bloodRequests[idx],
        requester: { id: requester.id, name: requester.name },
      };
    },
  };

  readonly requestResponse = {
    createMany: async ({
      data,
      skipDuplicates,
    }: {
      data: Array<{ requestId: string; donorId: string; status: string; distanceKm?: number | null }>;
      skipDuplicates?: boolean;
    }) => {
      let count = 0;
      for (const item of data) {
        const exists = this.requestResponses.some(
          (r) => r.requestId === item.requestId && r.donorId === item.donorId,
        );
        if (exists && skipDuplicates) continue;
        this.requestResponses.push({
          id: randomUUID(),
          requestId: item.requestId,
          donorId: item.donorId,
          status: item.status,
          distanceKm: item.distanceKm ?? null,
          notifiedAt: new Date(),
          respondedAt: null,
        });
        count += 1;
      }
      return { count };
    },
    upsert: async ({
      where,
      create,
      update,
    }: {
      where: { requestId_donorId: { requestId: string; donorId: string } };
      create: Partial<RequestResponseRecord>;
      update: Partial<RequestResponseRecord>;
    }) => {
      const { requestId, donorId } = where.requestId_donorId;
      const idx = this.requestResponses.findIndex(
        (r) => r.requestId === requestId && r.donorId === donorId,
      );
      if (idx !== -1) {
        this.requestResponses[idx] = { ...this.requestResponses[idx], ...update };
        return this.requestResponses[idx];
      }
      const record: RequestResponseRecord = {
        id: randomUUID(),
        requestId,
        donorId,
        status: create.status ?? 'NOTIFIED',
        distanceKm: create.distanceKm ?? null,
        notifiedAt: new Date(),
        respondedAt: create.respondedAt ?? null,
      };
      this.requestResponses.push(record);
      return record;
    },
    findMany: async ({ where }: { where: { donorId: string; request?: { status: string } } }) => {
      return this.requestResponses
        .filter((res) => {
          if (res.donorId !== where.donorId) return false;
          const req = this.bloodRequests.find((r) => r.id === res.requestId);
          if (!req) return false;
          if (where.request?.status && req.status !== where.request.status) return false;
          return true;
        })
        .sort((a, b) => b.notifiedAt.getTime() - a.notifiedAt.getTime())
        .map((res) => {
          const req = this.bloodRequests.find((r) => r.id === res.requestId)!;
          const requester = this.users.find((u) => u.id === req.requesterId)!;
          return {
            ...res,
            request: {
              ...req,
              requester: { id: requester.id, name: requester.name, phone: requester.phone },
            },
          };
        });
    },
  };

  readonly notification = {
    createMany: async ({ data }: { data: Array<Partial<NotificationRecord>> }) => {
      for (const item of data) {
        this.notifications.push({
          id: randomUUID(),
          userId: item.userId!,
          type: item.type!,
          title: item.title!,
          message: item.message!,
          isRead: false,
          metadata: item.metadata ?? null,
          createdAt: new Date(),
        });
      }
      return { count: data.length };
    },
    create: async ({ data }: { data: Partial<NotificationRecord> }) => {
      const record: NotificationRecord = {
        id: randomUUID(),
        userId: data.userId!,
        type: data.type!,
        title: data.title!,
        message: data.message!,
        isRead: false,
        metadata: data.metadata ?? null,
        createdAt: new Date(),
      };
      this.notifications.push(record);
      return record;
    },
    findMany: async ({ where }: { where: { userId: string } }) => {
      return this.notifications
        .filter((n) => n.userId === where.userId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 30);
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { id: string; userId: string };
      data: Partial<NotificationRecord>;
    }) => {
      let count = 0;
      this.notifications = this.notifications.map((n) => {
        if (n.id === where.id && n.userId === where.userId) {
          count += 1;
          return { ...n, ...data };
        }
        return n;
      });
      return { count };
    },
  };

  findNearbyCompatibleDonors(
    compatibleGroups: readonly BloodGroup[],
    lat: number,
    lng: number,
    radiusKm: number,
    excludeUserIds: string[],
    limit: number,
  ) {
    return this.donorProfiles
      .map((profile) => {
        const user = this.users.find((u) => u.id === profile.userId);
        if (!user || user.deletedAt) return null;
        if (!profile.isAvailable) return null;
        if (excludeUserIds.includes(user.id)) return null;

        const groupStr = fromPrismaBloodGroup(profile.bloodGroup);
        if (!compatibleGroups.includes(groupStr)) return null;
        if (!checkDonationEligibility(profile.lastDonationDate).isEligible) return null;

        const distanceKm = calculateDistanceKm(lat, lng, profile.latitude, profile.longitude);
        if (distanceKm > radiusKm) return null;

        return {
          user_id: user.id,
          name: user.name,
          blood_group: groupStr,
          city: profile.city,
          latitude: profile.latitude,
          longitude: profile.longitude,
          last_donation_date: profile.lastDonationDate,
          distance_meters: distanceKm * 1000,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => a.distance_meters - b.distance_meters)
      .slice(0, limit);
  }
}
