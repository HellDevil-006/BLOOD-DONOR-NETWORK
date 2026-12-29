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

interface HospitalRecord {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  contactPhone: string;
  isVerified: boolean;
  createdAt: Date;
}

interface BloodInventoryRecord {
  id: string;
  hospitalId: string;
  bloodGroup: any;
  unitsAvailable: number;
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

interface DonationRecord {
  id: string;
  donorId: string;
  requestId: string | null;
  hospitalId: string | null;
  donatedAt: Date;
  units: number;
}

interface CampRecord {
  id: string;
  organizerId: string;
  title: string;
  locationName: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  date: Date;
  description: string | null;
  createdAt: Date;
}

interface CampRegistrationRecord {
  id: string;
  campId: string;
  userId: string;
  createdAt: Date;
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
  private hospitals: HospitalRecord[] = [];
  private bloodInventoryItems: BloodInventoryRecord[] = [];
  private bloodRequests: BloodRequestRecord[] = [];
  private requestResponses: RequestResponseRecord[] = [];
  private donations: DonationRecord[] = [];
  private camps: CampRecord[] = [];
  private campRegistrations: CampRegistrationRecord[] = [];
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
        email: 'aarav.donor@example.com',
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
        email: 'priya.donor@example.com',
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
        email: 'rohan.requester@example.com',
        role: 'REQUESTER',
        isVerified: true,
        refreshTokenHash: null,
        consentGivenAt: now,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-8444-444444444444',
        name: 'City Red Cross Blood Bank',
        phone: '+919810000004',
        email: null,
        role: 'HOSPITAL',
        isVerified: true,
        refreshTokenHash: null,
        consentGivenAt: now,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '99999999-9999-4999-8999-999999999999',
        name: 'Network Admin',
        phone: '+919810000099',
        email: null,
        role: 'ADMIN',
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

    const hospId = 'h1111111-1111-4111-8111-111111111111';
    this.hospitals.push({
      id: hospId,
      ownerId: demoUsers[3].id,
      name: 'AIIMS Blood Bank & Trauma Centre',
      address: 'Ansari Nagar East, Ring Road',
      city: 'New Delhi',
      latitude: 28.5672,
      longitude: 77.21,
      contactPhone: '+911126588500',
      isVerified: true,
      createdAt: now,
    });

    const initialStock: Array<{ group: string; units: number }> = [
      { group: 'O_NEG', units: 4 },
      { group: 'O_POS', units: 14 },
      { group: 'A_POS', units: 11 },
      { group: 'B_POS', units: 9 },
      { group: 'AB_POS', units: 5 },
    ];
    for (const s of initialStock) {
      this.bloodInventoryItems.push({
        id: randomUUID(),
        hospitalId: hospId,
        bloodGroup: s.group,
        unitsAvailable: s.units,
        updatedAt: now,
      });
    }

    this.bloodRequests.push({
      id: 'r1111111-1111-4111-8111-111111111111',
      requesterId: demoUsers[2].id,
      hospitalId: hospId,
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

    this.camps.push(
      {
        id: 'c1111111-1111-4111-8111-111111111111',
        organizerId: demoUsers[3].id,
        title: 'Mega Youth Blood Donation Drive',
        locationName: 'Connaught Place Central Park Gate 2',
        city: 'New Delhi',
        latitude: 28.6315,
        longitude: 77.2167,
        date: new Date(Date.now() + 5 * 24 * 3600 * 1000),
        description: 'Open voluntary donation camp with free hemoglobin & health checkup.',
        createdAt: now,
      },
      {
        id: 'c2222222-2222-4222-8222-222222222222',
        organizerId: demoUsers[3].id,
        title: 'IIT Campus Lifesavers Camp',
        locationName: 'Student Activity Centre Auditorium',
        city: 'New Delhi',
        latitude: 28.5459,
        longitude: 77.1926,
        date: new Date(Date.now() + 12 * 24 * 3600 * 1000),
        description: 'Organized with Red Cross Society. Refreshments & e-certificates provided.',
        createdAt: now,
      },
    );

    this.donations.push({
      id: 'dn111111-1111-4111-8111-111111111111',
      donorId: demoUsers[0].id,
      requestId: null,
      hospitalId: hospId,
      donatedAt: new Date(Date.now() - 120 * 24 * 3600 * 1000),
      units: 1,
    });

    this.notifications.push({
      id: 'n1111111-1111-4111-8111-111111111111',
      userId: demoUsers[0].id,
      type: 'BLOOD_REQUEST_MATCH',
      title: 'CRITICAL Blood Request: O+',
      message:
        'O+ blood needed at AIIMS Trauma Centre, New Delhi (within 30 km area). Open your dashboard to respond.',
      isRead: false,
      metadata: { requestId: 'r1111111-1111-4111-8111-111111111111' },
      createdAt: now,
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
    findMany: async ({ where = {}, take = 100 }: { where?: any; orderBy?: any; take?: number }) => {
      return this.users
        .filter((u) => {
          if (where.deletedAt === null && u.deletedAt !== null) return false;
          if (where.role && u.role !== where.role) return false;
          if (where.id?.in && !where.id.in.includes(u.id)) return false;
          return true;
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, take);
    },
    count: async ({ where = {} }: { where?: any } = {}) => {
      return this.users.filter((u) => {
        if (where.deletedAt === null && u.deletedAt !== null) return false;
        if (where.isVerified !== undefined && u.isVerified !== where.isVerified) return false;
        return true;
      }).length;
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
    count: async ({ where = {} }: { where?: any } = {}) => {
      return this.donorProfiles.filter((p) => {
        if (where.isAvailable !== undefined && p.isAvailable !== where.isAvailable) return false;
        return true;
      }).length;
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

  readonly hospital = {
    create: async ({ data }: { data: Partial<HospitalRecord> }) => {
      const record: HospitalRecord = {
        id: randomUUID(),
        ownerId: data.ownerId!,
        name: data.name!,
        address: data.address!,
        city: data.city!,
        latitude: data.latitude!,
        longitude: data.longitude!,
        contactPhone: data.contactPhone!,
        isVerified: data.isVerified ?? false,
        createdAt: new Date(),
      };
      this.hospitals.push(record);
      return record;
    },
    findUnique: async ({ where }: { where: { id: string } }) => {
      return this.hospitals.find((h) => h.id === where.id) ?? null;
    },
    findMany: async ({ where = {}, include }: { where?: any; include?: any; orderBy?: any } = {}) => {
      return this.hospitals
        .filter((h) => {
          if (where.ownerId && h.ownerId !== where.ownerId) return false;
          if (
            where.city?.contains &&
            !h.city.toLowerCase().includes(String(where.city.contains).toLowerCase())
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((h) => ({
          ...h,
          ...(include?.inventory
            ? { inventory: this.bloodInventoryItems.filter((inv) => inv.hospitalId === h.id) }
            : {}),
        }));
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<HospitalRecord>;
    }) => {
      const idx = this.hospitals.findIndex((h) => h.id === where.id);
      if (idx === -1) throw new Error('Hospital not found');
      this.hospitals[idx] = { ...this.hospitals[idx], ...data };
      return this.hospitals[idx];
    },
    count: async ({ where = {} }: { where?: any } = {}) => {
      return this.hospitals.filter((h) => {
        if (where.isVerified !== undefined && h.isVerified !== where.isVerified) return false;
        return true;
      }).length;
    },
  };

  readonly bloodInventory = {
    findMany: async ({ where = {}, include }: { where?: any; include?: any; orderBy?: any } = {}) => {
      return this.bloodInventoryItems
        .filter((inv) => {
          const hospital = this.hospitals.find((h) => h.id === inv.hospitalId);
          if (!hospital) return false;
          if (where.hospitalId && inv.hospitalId !== where.hospitalId) return false;
          if (where.bloodGroup && inv.bloodGroup !== where.bloodGroup) return false;
          if (
            where.hospital?.city?.contains &&
            !hospital.city
              .toLowerCase()
              .includes(String(where.hospital.city.contains).toLowerCase())
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.unitsAvailable - a.unitsAvailable)
        .map((inv) => ({
          ...inv,
          ...(include?.hospital
            ? { hospital: this.hospitals.find((h) => h.id === inv.hospitalId)! }
            : {}),
        }));
    },
    upsert: async ({
      where,
      create,
      update,
      include,
    }: {
      where: { hospitalId_bloodGroup: { hospitalId: string; bloodGroup: any } };
      create: Partial<BloodInventoryRecord>;
      update: Partial<BloodInventoryRecord>;
      include?: any;
    }) => {
      const { hospitalId, bloodGroup } = where.hospitalId_bloodGroup;
      const idx = this.bloodInventoryItems.findIndex(
        (inv) => inv.hospitalId === hospitalId && inv.bloodGroup === bloodGroup,
      );
      let record: BloodInventoryRecord;
      if (idx !== -1) {
        this.bloodInventoryItems[idx] = {
          ...this.bloodInventoryItems[idx],
          ...update,
          updatedAt: new Date(),
        };
        record = this.bloodInventoryItems[idx];
      } else {
        record = {
          id: randomUUID(),
          hospitalId,
          bloodGroup,
          unitsAvailable: create.unitsAvailable ?? 0,
          updatedAt: new Date(),
        };
        this.bloodInventoryItems.push(record);
      }
      return {
        ...record,
        ...(include?.hospital
          ? { hospital: this.hospitals.find((h) => h.id === record.hospitalId)! }
          : {}),
      };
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
    count: async ({ where = {} }: { where?: any } = {}) => {
      return this.bloodRequests.filter((r) => {
        if (where.status && r.status !== where.status) return false;
        return true;
      }).length;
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
    updateMany: async ({
      where,
      data,
    }: {
      where: { requestId?: string; donorId?: string };
      data: Partial<RequestResponseRecord>;
    }) => {
      let count = 0;
      this.requestResponses = this.requestResponses.map((r) => {
        if (
          (where.requestId === undefined || r.requestId === where.requestId) &&
          (where.donorId === undefined || r.donorId === where.donorId)
        ) {
          count += 1;
          return { ...r, ...data };
        }
        return r;
      });
      return { count };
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

  readonly donation = {
    create: async ({ data, include }: { data: Partial<DonationRecord>; include?: any }) => {
      const record: DonationRecord = {
        id: randomUUID(),
        donorId: data.donorId!,
        requestId: data.requestId ?? null,
        hospitalId: data.hospitalId ?? null,
        donatedAt: data.donatedAt ?? new Date(),
        units: data.units ?? 1,
      };
      this.donations.push(record);
      return this.enrichDonation(record, include);
    },
    findMany: async ({ where = {}, include }: { where?: any; include?: any; orderBy?: any } = {}) => {
      return this.donations
        .filter((d) => {
          if (where.donorId && d.donorId !== where.donorId) return false;
          return true;
        })
        .sort((a, b) => b.donatedAt.getTime() - a.donatedAt.getTime())
        .map((d) => this.enrichDonation(d, include));
    },
    count: async () => this.donations.length,
  };

  private enrichDonation(d: DonationRecord, include?: any) {
    const donor = this.users.find((u) => u.id === d.donorId);
    const profile = this.donorProfiles.find((p) => p.userId === d.donorId);
    const hospital = d.hospitalId ? this.hospitals.find((h) => h.id === d.hospitalId) : null;
    const req = d.requestId ? this.bloodRequests.find((r) => r.id === d.requestId) : null;
    return {
      ...d,
      ...(include?.donor
        ? {
            donor: {
              id: donor?.id ?? d.donorId,
              name: donor?.name ?? 'Donor',
              donorProfile: profile ? { bloodGroup: profile.bloodGroup } : null,
            },
          }
        : {}),
      ...(include?.hospital ? { hospital: hospital ? { name: hospital.name } : null } : {}),
      ...(include?.request ? { request: req ? { hospitalName: req.hospitalName } : null } : {}),
    };
  }

  readonly camp = {
    create: async ({ data, include }: { data: Partial<CampRecord>; include?: any }) => {
      const record: CampRecord = {
        id: randomUUID(),
        organizerId: data.organizerId!,
        title: data.title!,
        locationName: data.locationName!,
        city: data.city!,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        date: data.date!,
        description: data.description ?? null,
        createdAt: new Date(),
      };
      this.camps.push(record);
      return this.enrichCamp(record, include);
    },
    findUnique: async ({ where }: { where: { id: string } }) => {
      return this.camps.find((c) => c.id === where.id) ?? null;
    },
    findMany: async ({ where = {}, include }: { where?: any; include?: any; orderBy?: any } = {}) => {
      return this.camps
        .filter((c) => {
          if (
            where.city?.contains &&
            !c.city.toLowerCase().includes(String(where.city.contains).toLowerCase())
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .map((c) => this.enrichCamp(c, include));
    },
    count: async ({ where = {} }: { where?: any } = {}) => {
      return this.camps.filter((c) => {
        if (where.date?.gte && c.date < where.date.gte) return false;
        return true;
      }).length;
    },
  };

  private enrichCamp(c: CampRecord, include?: any) {
    const organizer = this.users.find((u) => u.id === c.organizerId);
    const regs = this.campRegistrations.filter((r) => r.campId === c.id);
    return {
      ...c,
      ...(include?.organizer ? { organizer: { id: organizer?.id, name: organizer?.name ?? 'Organizer' } } : {}),
      ...(include?.registrations ? { registrations: regs.map((r) => ({ userId: r.userId })) } : {}),
    };
  }

  readonly campRegistration = {
    findUnique: async ({
      where,
    }: {
      where: { campId_userId: { campId: string; userId: string } };
    }) => {
      const { campId, userId } = where.campId_userId;
      return (
        this.campRegistrations.find((r) => r.campId === campId && r.userId === userId) ?? null
      );
    },
    create: async ({ data }: { data: { campId: string; userId: string } }) => {
      const record: CampRegistrationRecord = {
        id: randomUUID(),
        campId: data.campId,
        userId: data.userId,
        createdAt: new Date(),
      };
      this.campRegistrations.push(record);
      return record;
    },
    delete: async ({
      where,
    }: {
      where: { campId_userId: { campId: string; userId: string } };
    }) => {
      const { campId, userId } = where.campId_userId;
      const idx = this.campRegistrations.findIndex(
        (r) => r.campId === campId && r.userId === userId,
      );
      if (idx === -1) throw new Error('Registration not found');
      const [removed] = this.campRegistrations.splice(idx, 1);
      return removed;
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
      where: { id?: string; userId: string; isRead?: boolean };
      data: Partial<NotificationRecord>;
    }) => {
      let count = 0;
      this.notifications = this.notifications.map((n) => {
        if (
          n.userId === where.userId &&
          (where.id === undefined || n.id === where.id) &&
          (where.isRead === undefined || n.isRead === where.isRead)
        ) {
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
