import { BadRequestException, Injectable } from '@nestjs/common';
import {
  computeDonorBadges,
  DonationHistoryResponse,
  DonationRecordSummary,
  RecordDonationInput,
} from '@blood-donor/shared';
import { fromPrismaBloodGroup } from '../../common/utils/blood-group.mapper';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class DonationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getMyHistory(donorId: string): Promise<DonationHistoryResponse> {
    const records = await this.prisma.donation.findMany({
      where: { donorId },
      include: {
        donor: {
          select: {
            id: true,
            name: true,
            donorProfile: { select: { bloodGroup: true } },
          },
        },
        hospital: { select: { name: true } },
        request: { select: { hospitalName: true } },
      },
      orderBy: { donatedAt: 'desc' },
    });

    const donations: DonationRecordSummary[] = records.map((d: any) => ({
      id: d.id,
      donorId: d.donorId,
      donorName: d.donor?.name || 'Donor',
      bloodGroup: d.donor?.donorProfile
        ? fromPrismaBloodGroup(d.donor.donorProfile.bloodGroup)
        : null,
      requestId: d.requestId ?? null,
      hospitalId: d.hospitalId ?? null,
      hospitalName: d.hospital?.name ?? d.request?.hospitalName ?? null,
      donatedAt: d.donatedAt instanceof Date ? d.donatedAt.toISOString() : String(d.donatedAt),
      units: d.units,
    }));

    const totalDonations = donations.length;
    const totalUnits = donations.reduce((sum, item) => sum + item.units, 0);

    return {
      totalDonations,
      totalUnits,
      badges: computeDonorBadges(totalDonations),
      donations,
    };
  }

  async recordDonation(donorId: string, input: RecordDonationInput): Promise<DonationRecordSummary> {
    const donatedAt = input.donatedAt ? new Date(input.donatedAt) : new Date();
    if (Number.isNaN(donatedAt.getTime())) {
      throw new BadRequestException('Invalid donation date');
    }

    const record = await this.prisma.donation.create({
      data: {
        donorId,
        requestId: input.requestId || null,
        hospitalId: input.hospitalId || null,
        donatedAt,
        units: input.units,
      },
      include: {
        donor: {
          select: {
            id: true,
            name: true,
            donorProfile: { select: { bloodGroup: true } },
          },
        },
        hospital: { select: { name: true } },
        request: { select: { hospitalName: true } },
      },
    });

    // Update donor's lastDonationDate so 90-day eligibility timer resets automatically
    await this.prisma.donorProfile.updateMany({
      where: { userId: donorId },
      data: { lastDonationDate: donatedAt },
    });

    if (input.requestId) {
      await this.prisma.requestResponse.updateMany({
        where: { requestId: input.requestId, donorId },
        data: { status: 'DONATED', respondedAt: new Date() },
      });
    }

    await this.notificationsService.createUserNotification(
      donorId,
      'DONATION_RECORDED',
      'Thank You for Saving Lives!',
      `Your donation (${input.units} unit) has been recorded and your digital certificate is ready.`,
      { donationId: record.id },
    );

    return {
      id: record.id,
      donorId: record.donorId,
      donorName: (record as any).donor?.name || 'Donor',
      bloodGroup: (record as any).donor?.donorProfile
        ? fromPrismaBloodGroup((record as any).donor.donorProfile.bloodGroup)
        : null,
      requestId: record.requestId ?? null,
      hospitalId: record.hospitalId ?? null,
      hospitalName:
        (record as any).hospital?.name ??
        (record as any).request?.hospitalName ??
        input.hospitalName ??
        null,
      donatedAt:
        record.donatedAt instanceof Date ? record.donatedAt.toISOString() : String(record.donatedAt),
      units: record.units,
    };
  }
}
