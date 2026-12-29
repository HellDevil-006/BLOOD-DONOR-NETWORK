import { Injectable, NotFoundException } from '@nestjs/common';
import { AdminStatsSummary, AdminUserSummary, UserRole } from '@blood-donor/shared';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(): Promise<AdminStatsSummary> {
    const [
      totalUsers,
      verifiedUsers,
      totalDonors,
      availableDonors,
      totalHospitals,
      verifiedHospitals,
      openRequests,
      fulfilledRequests,
      totalDonations,
      upcomingCamps,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null, isVerified: true } }),
      this.prisma.donorProfile.count(),
      this.prisma.donorProfile.count({ where: { isAvailable: true } }),
      this.prisma.hospital.count(),
      this.prisma.hospital.count({ where: { isVerified: true } }),
      this.prisma.bloodRequest.count({ where: { status: 'OPEN' } }),
      this.prisma.bloodRequest.count({ where: { status: 'FULFILLED' } }),
      this.prisma.donation.count(),
      this.prisma.camp.count({ where: { date: { gte: new Date() } } }),
    ]);

    return {
      totalUsers,
      verifiedUsers,
      totalDonors,
      availableDonors,
      totalHospitals,
      verifiedHospitals,
      openRequests,
      fulfilledRequests,
      totalDonations,
      upcomingCamps,
    };
  }

  async listUsers(): Promise<AdminUserSummary[]> {
    const users = await this.prisma.user.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return users.map((u) => ({
      id: u.id,
      name: u.name,
      phone: u.phone,
      role: u.role as UserRole,
      isVerified: u.isVerified,
      createdAt: u.createdAt instanceof Date ? u.createdAt.toISOString() : String(u.createdAt),
    }));
  }

  async verifyUser(userId: string, isVerified: boolean): Promise<AdminUserSummary> {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { isVerified },
    });

    return {
      id: updated.id,
      name: updated.name,
      phone: updated.phone,
      role: updated.role as UserRole,
      isVerified: updated.isVerified,
      createdAt:
        updated.createdAt instanceof Date ? updated.createdAt.toISOString() : String(updated.createdAt),
    };
  }

  async verifyHospital(hospitalId: string, isVerified: boolean) {
    const existing = await this.prisma.hospital.findUnique({ where: { id: hospitalId } });
    if (!existing) {
      throw new NotFoundException('Hospital not found');
    }

    return this.prisma.hospital.update({
      where: { id: hospitalId },
      data: { isVerified },
    });
  }
}
