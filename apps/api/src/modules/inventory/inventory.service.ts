import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  HospitalSummary,
  InventoryItemSummary,
  normalizePhone,
  RegisterHospitalInput,
  SearchInventoryQuery,
  UpdateInventoryInput,
  UserRole,
} from '@blood-donor/shared';
import { fromPrismaBloodGroup, toPrismaBloodGroup } from '../../common/utils/blood-group.mapper';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async registerHospital(
    ownerId: string,
    role: UserRole,
    input: RegisterHospitalInput,
  ): Promise<HospitalSummary> {
    if (role !== 'HOSPITAL' && role !== 'ADMIN') {
      throw new ForbiddenException('Only Hospital/Blood Bank or Admin accounts can register a blood bank');
    }

    const hospital = await this.prisma.hospital.create({
      data: {
        ownerId,
        name: input.name,
        address: input.address,
        city: input.city,
        latitude: input.latitude,
        longitude: input.longitude,
        contactPhone: normalizePhone(input.contactPhone),
        isVerified: role === 'ADMIN',
      },
    });

    await this.prisma.$executeRaw`
      UPDATE hospitals
      SET location = ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography
      WHERE id = ${hospital.id}
    `;

    return this.mapHospital({ ...hospital, inventory: [] });
  }

  async listHospitals(city?: string, ownerId?: string): Promise<HospitalSummary[]> {
    const hospitals = await this.prisma.hospital.findMany({
      where: {
        ...(city ? { city: { contains: city, mode: 'insensitive' } } : {}),
        ...(ownerId ? { ownerId } : {}),
      },
      include: { inventory: true },
      orderBy: { createdAt: 'desc' },
    });

    return hospitals.map((h) => this.mapHospital(h));
  }

  async searchInventory(query: SearchInventoryQuery): Promise<InventoryItemSummary[]> {
    const rows = await this.prisma.bloodInventory.findMany({
      where: {
        ...(query.hospitalId ? { hospitalId: query.hospitalId } : {}),
        ...(query.bloodGroup ? { bloodGroup: toPrismaBloodGroup(query.bloodGroup) } : {}),
        ...(query.city
          ? { hospital: { city: { contains: query.city, mode: 'insensitive' } } }
          : {}),
      },
      include: { hospital: true },
      orderBy: { unitsAvailable: 'desc' },
    });

    return rows.map((row) => ({
      id: row.id,
      hospitalId: row.hospitalId,
      hospitalName: row.hospital.name,
      city: row.hospital.city,
      address: row.hospital.address,
      contactPhone: row.hospital.contactPhone,
      isHospitalVerified: row.hospital.isVerified,
      bloodGroup: fromPrismaBloodGroup(row.bloodGroup),
      unitsAvailable: row.unitsAvailable,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async updateInventory(
    userId: string,
    role: UserRole,
    input: UpdateInventoryInput,
  ): Promise<InventoryItemSummary> {
    const hospital = await this.prisma.hospital.findUnique({
      where: { id: input.hospitalId },
    });

    if (!hospital) {
      throw new NotFoundException('Hospital not found');
    }

    if (hospital.ownerId !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('You can only update inventory for your own hospital');
    }

    const prismaGroup = toPrismaBloodGroup(input.bloodGroup);
    const updated = await this.prisma.bloodInventory.upsert({
      where: {
        hospitalId_bloodGroup: {
          hospitalId: input.hospitalId,
          bloodGroup: prismaGroup,
        },
      },
      create: {
        hospitalId: input.hospitalId,
        bloodGroup: prismaGroup,
        unitsAvailable: input.unitsAvailable,
      },
      update: {
        unitsAvailable: input.unitsAvailable,
      },
      include: { hospital: true },
    });

    return {
      id: updated.id,
      hospitalId: updated.hospitalId,
      hospitalName: updated.hospital.name,
      city: updated.hospital.city,
      address: updated.hospital.address,
      contactPhone: updated.hospital.contactPhone,
      isHospitalVerified: updated.hospital.isVerified,
      bloodGroup: fromPrismaBloodGroup(updated.bloodGroup),
      unitsAvailable: updated.unitsAvailable,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  private mapHospital(h: any): HospitalSummary {
    return {
      id: h.id,
      ownerId: h.ownerId,
      name: h.name,
      address: h.address,
      city: h.city,
      latitude: h.latitude,
      longitude: h.longitude,
      contactPhone: h.contactPhone,
      isVerified: h.isVerified,
      createdAt: h.createdAt instanceof Date ? h.createdAt.toISOString() : String(h.createdAt),
      inventory: (h.inventory || []).map((inv: any) => ({
        bloodGroup: fromPrismaBloodGroup(inv.bloodGroup),
        unitsAvailable: inv.unitsAvailable,
        updatedAt:
          inv.updatedAt instanceof Date ? inv.updatedAt.toISOString() : String(inv.updatedAt),
      })),
    };
  }
}
