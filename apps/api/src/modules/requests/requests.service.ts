import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BloodGroup,
  BloodRequestSummary,
  checkDonationEligibility,
  CreateBloodRequestInput,
  ESCALATION_RADII_KM,
  ListRequestsQuery,
  NotifyEmailInput,
  NotifySmsInput,
  RequestDonorMatch,
  RequestStatus,
  RespondToRequestInput,
  ResponseStatus,
  UpdateRequestStatusInput,
  UrgencyLevel,
  UserRole,
} from '@blood-donor/shared';
import { fromPrismaBloodGroup, toPrismaBloodGroup } from '../../common/utils/blood-group.mapper';
import { PrismaService } from '../../prisma/prisma.service';
import { DonorsService } from '../donors/donors.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly donorsService: DonorsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createRequest(requesterId: string, input: CreateBloodRequestInput) {
    const neededBy = new Date(input.neededBy);
    if (Number.isNaN(neededBy.getTime())) {
      throw new BadRequestException('Invalid neededBy date');
    }

    const request = await this.prisma.bloodRequest.create({
      data: {
        requesterId,
        hospitalId: input.hospitalId,
        hospitalName: input.hospitalName,
        bloodGroup: toPrismaBloodGroup(input.bloodGroup),
        units: input.units,
        urgency: input.urgency,
        neededBy,
        latitude: input.latitude,
        longitude: input.longitude,
        city: input.city,
        address: input.address,
        notes: input.notes,
      },
      include: {
        requester: { select: { id: true, name: true, phone: true } },
      },
    });

    await this.prisma.$executeRaw`
      UPDATE blood_requests
      SET location = ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography
      WHERE id = ${request.id}
    `;

    // Match compatible nearby donors across 15–30 km (or up to requested radius)
    const targetRadius = Math.max(input.radiusKm ?? 30, 15);
    const radiiToTry = Array.from(
      new Set([
        ...(ESCALATION_RADII_KM.filter((r) => r <= targetRadius) as number[]),
        targetRadius,
      ]),
    ).sort((a, b) => a - b);

    let matchedCount = 0;
    let searchRadiusKm = targetRadius;
    const sendSms = Boolean(input.sendSms);
    const sendEmail = input.sendEmail ?? true;
    for (const radiusKm of radiiToTry) {
      searchRadiusKm = radiusKm;
      const newlyNotified = await this.matchAndNotifyDonors(
        request.id,
        radiusKm,
        30,
        sendSms,
        sendEmail,
      );
      matchedCount += newlyNotified;
    }

    // Also notify the requester with a broadcast confirmation
    await this.notificationsService.createUserNotification(
      requesterId,
      'REQUEST_BROADCAST',
      matchedCount > 0
        ? `Alert Sent to ${matchedCount} Nearby Donor(s)`
        : 'Blood Request Published',
      matchedCount > 0
        ? `Notified ${matchedCount} compatible donor(s) within ${searchRadiusKm} km of ${request.hospitalName}.`
        : `No donors found within ${searchRadiusKm} km yet. You can expand the alert radius up to 50 km anytime.`,
      { requestId: request.id },
    );

    return {
      request: this.mapSummary(request, matchedCount, 0),
      initialMatchCount: matchedCount,
      searchRadiusKm,
    };
  }

  async matchAndNotifyDonors(
    requestId: string,
    radiusKm: number,
    batchLimit = 20,
    sendSms = false,
    sendEmail = true,
  ): Promise<number> {
    const request = await this.prisma.bloodRequest.findUnique({
      where: { id: requestId },
      include: { responses: { select: { donorId: true } } },
    });
    if (!request || request.status !== 'OPEN') return 0;

    const alreadyNotifiedIds = request.responses.map((r) => r.donorId);
    const excludeIds = [request.requesterId, ...alreadyNotifiedIds];

    const bloodGroup = fromPrismaBloodGroup(request.bloodGroup);
    const matches = await this.donorsService.findNearbyCompatibleDonors(
      {
        group: bloodGroup,
        lat: request.latitude,
        lng: request.longitude,
        radius: radiusKm,
      },
      excludeIds,
      batchLimit,
    );

    if (matches.length === 0) return 0;

    await this.prisma.requestResponse.createMany({
      data: matches.map((donor) => ({
        requestId: request.id,
        donorId: donor.donorId,
        status: 'NOTIFIED',
        distanceKm: donor.distanceKm,
      })),
      skipDuplicates: true,
    });

    await this.notificationsService.dispatchDonorAlerts({
      requestId: request.id,
      donorIds: matches.map((m) => m.donorId),
      bloodGroup,
      hospitalName: request.hospitalName,
      city: request.city,
      urgency: request.urgency,
      radiusKm,
      sendSms,
      sendEmail,
    });

    return matches.length;
  }

  async expandAndNotify(requestId: string, userId: string, role: UserRole, radiusKm: number) {
    const request = await this.prisma.bloodRequest.findUnique({ where: { id: requestId } });
    if (!request) {
      throw new NotFoundException('Blood request not found');
    }
    if (request.requesterId !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('Only the requester or an admin can expand this alert');
    }
    const newlyNotified = await this.matchAndNotifyDonors(requestId, radiusKm, 30);
    return { requestId, radiusKm, newlyNotified };
  }

  async sendPhoneSmsAlert(
    requestId: string,
    userId: string,
    role: UserRole,
    input: NotifySmsInput,
  ) {
    const request = await this.prisma.bloodRequest.findUnique({
      where: { id: requestId },
      include: { responses: { select: { donorId: true, status: true } } },
    });
    if (!request) {
      throw new NotFoundException('Blood request not found');
    }
    if (request.requesterId !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('Only the requester or an admin can send phone SMS alerts');
    }
    if (request.status !== 'OPEN') {
      throw new BadRequestException('Cannot send emergency SMS for a closed blood request');
    }

    const radiusKm = input.radiusKm ?? 30;
    await this.matchAndNotifyDonors(requestId, radiusKm, 30, false);

    const refreshed = await this.prisma.bloodRequest.findUnique({
      where: { id: requestId },
      include: { responses: { select: { donorId: true, status: true } } },
    });

    const targetDonorIds = (refreshed?.responses || [])
      .filter((r) => r.status !== 'DECLINED')
      .map((r) => r.donorId);

    const bloodGroup = fromPrismaBloodGroup(request.bloodGroup);
    const defaultMsg = `[BloodNetwork ${request.urgency}] ${bloodGroup} blood (${request.units} unit) needed urgently at ${request.hospitalName}, ${request.city}. Open BloodNetwork to respond!`;
    const message = input.customMessage?.trim() || defaultMsg;

    const smsResult = await this.notificationsService.sendPhoneSmsToDonors(targetDonorIds, message);

    return {
      requestId,
      radiusKm,
      recipientCount: targetDonorIds.length,
      ...smsResult,
    };
  }

  async sendEmailAlert(
    requestId: string,
    userId: string,
    role: UserRole,
    input: NotifyEmailInput,
  ) {
    const request = await this.prisma.bloodRequest.findUnique({
      where: { id: requestId },
      include: { responses: { select: { donorId: true, status: true } } },
    });
    if (!request) {
      throw new NotFoundException('Blood request not found');
    }
    if (request.requesterId !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('Only the requester or an admin can send email alerts');
    }
    if (request.status !== 'OPEN') {
      throw new BadRequestException('Cannot send emergency email for a closed blood request');
    }

    const radiusKm = input.radiusKm ?? 30;
    await this.matchAndNotifyDonors(requestId, radiusKm, 30, false, false);

    const refreshed = await this.prisma.bloodRequest.findUnique({
      where: { id: requestId },
      include: { responses: { select: { donorId: true, status: true } } },
    });

    const targetDonorIds = (refreshed?.responses || [])
      .filter((r) => r.status !== 'DECLINED')
      .map((r) => r.donorId);

    const bloodGroup = fromPrismaBloodGroup(request.bloodGroup);
    const subject = `[URGENT ${request.urgency}] ${bloodGroup} Blood Needed at ${request.hospitalName}`;
    const defaultMsg = `${bloodGroup} blood (${request.units} unit(s)) is urgently needed at ${request.hospitalName}, ${request.address}, ${request.city} (within ${radiusKm} km). Open Blood Donor Network to accept & help!`;
    const message = input.customMessage?.trim() || defaultMsg;

    const emailResult = await this.notificationsService.sendEmailToUsers(
      targetDonorIds,
      subject,
      message,
    );

    return {
      requestId,
      radiusKm,
      recipientCount: targetDonorIds.length,
      ...emailResult,
    };
  }

  async listRequests(query: ListRequestsQuery, currentUserId?: string): Promise<BloodRequestSummary[]> {
    const requests = await this.prisma.bloodRequest.findMany({
      where: {
        ...(query.bloodGroup ? { bloodGroup: toPrismaBloodGroup(query.bloodGroup) } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.urgency ? { urgency: query.urgency } : {}),
        ...(query.city ? { city: { contains: query.city, mode: 'insensitive' } } : {}),
        ...(query.mine && currentUserId ? { requesterId: currentUserId } : {}),
      },
      include: {
        requester: { select: { id: true, name: true } },
        responses: { select: { status: true } },
      },
      orderBy: [{ urgency: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    });

    return requests.map((req) => {
      const acceptedCount = req.responses.filter(
        (r) => r.status === 'ACCEPTED' || r.status === 'DONATED',
      ).length;
      return this.mapSummary(req, req.responses.length, acceptedCount);
    });
  }

  async getRequestById(requestId: string, viewerId?: string, viewerRole?: UserRole) {
    const request = await this.prisma.bloodRequest.findUnique({
      where: { id: requestId },
      include: {
        requester: { select: { id: true, name: true, phone: true } },
        responses: {
          include: {
            donor: {
              select: {
                id: true,
                name: true,
                phone: true,
                donorProfile: { select: { bloodGroup: true } },
              },
            },
          },
          orderBy: [{ status: 'asc' }, { distanceKm: 'asc' }],
        },
      },
    });

    if (!request) {
      throw new NotFoundException('Blood request not found');
    }

    const isRequesterOrAdmin = viewerId === request.requesterId || viewerRole === 'ADMIN';
    const viewerAccepted = request.responses.some(
      (r) => r.donorId === viewerId && (r.status === 'ACCEPTED' || r.status === 'DONATED'),
    );

    const responses: RequestDonorMatch[] = request.responses.map((res) => {
      const canSeeDonorPhone =
        isRequesterOrAdmin && (res.status === 'ACCEPTED' || res.status === 'DONATED');

      return {
        id: res.id,
        donorId: res.donorId,
        donorName: canSeeDonorPhone ? res.donor.name : this.maskName(res.donor.name),
        donorBloodGroup: res.donor.donorProfile
          ? fromPrismaBloodGroup(res.donor.donorProfile.bloodGroup)
          : fromPrismaBloodGroup(request.bloodGroup),
        status: res.status as ResponseStatus,
        distanceKm: res.distanceKm,
        ...(canSeeDonorPhone ? { donorPhone: res.donor.phone } : {}),
        notifiedAt: res.notifiedAt.toISOString(),
        respondedAt: res.respondedAt ? res.respondedAt.toISOString() : null,
      };
    });

    const summary = this.mapSummary(
      request,
      responses.length,
      responses.filter((r) => r.status === 'ACCEPTED' || r.status === 'DONATED').length,
      isRequesterOrAdmin || viewerAccepted ? request.requester.phone : undefined,
    );

    return {
      ...summary,
      responses,
    };
  }

  async respondToRequest(requestId: string, donorId: string, input: RespondToRequestInput) {
    const request = await this.prisma.bloodRequest.findUnique({
      where: { id: requestId },
      include: { requester: { select: { id: true, name: true, phone: true } } },
    });

    if (!request) {
      throw new NotFoundException('Blood request not found');
    }
    if (request.status !== 'OPEN') {
      throw new BadRequestException('This blood request is no longer open');
    }
    if (request.requesterId === donorId) {
      throw new BadRequestException('You cannot respond to your own blood request');
    }

    if (input.status === 'ACCEPTED') {
      const profile = await this.prisma.donorProfile.findUnique({ where: { userId: donorId } });
      if (!profile) {
        throw new BadRequestException('Please complete your donor profile before accepting requests');
      }
      const eligibility = checkDonationEligibility(profile.lastDonationDate);
      if (!eligibility.isEligible) {
        throw new BadRequestException(
          `You are currently in the 90-day post-donation recovery period (${eligibility.daysRemaining} day(s) remaining)`,
        );
      }
    }

    const updated = await this.prisma.requestResponse.upsert({
      where: {
        requestId_donorId: { requestId, donorId },
      },
      create: {
        requestId,
        donorId,
        status: input.status,
        respondedAt: new Date(),
      },
      update: {
        status: input.status,
        respondedAt: new Date(),
      },
    });

    if (input.status === 'ACCEPTED') {
      const bloodGroup = fromPrismaBloodGroup(request.bloodGroup);
      await this.notificationsService.createUserNotification(
        request.requesterId,
        'DONOR_ACCEPTED',
        'A Donor Accepted Your Request!',
        `A compatible donor accepted your ${bloodGroup} blood request for ${request.hospitalName}. Open the request to view their contact number.`,
        { requestId: request.id },
      );
      await this.notificationsService.sendEmailToUsers(
        [request.requesterId],
        `[BloodNetwork] Donor Accepted Your ${bloodGroup} Blood Request`,
        `Good news! A compatible donor has accepted your ${bloodGroup} blood request at ${request.hospitalName}. Open Blood Donor Network to view their phone number and coordinate.`,
      );
    }

    return {
      responseId: updated.id,
      status: updated.status,
      ...(input.status === 'ACCEPTED'
        ? {
            requesterContact: {
              name: request.requester.name,
              phone: request.requester.phone,
              hospitalName: request.hospitalName,
              address: request.address,
            },
          }
        : {}),
    };
  }

  async updateStatus(
    requestId: string,
    userId: string,
    role: UserRole,
    input: UpdateRequestStatusInput,
  ) {
    const request = await this.prisma.bloodRequest.findUnique({ where: { id: requestId } });
    if (!request) {
      throw new NotFoundException('Blood request not found');
    }
    if (request.requesterId !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('Only the requester or an admin can update this request status');
    }

    const updated = await this.prisma.bloodRequest.update({
      where: { id: requestId },
      data: { status: input.status },
      include: { requester: { select: { id: true, name: true } } },
    });

    return this.mapSummary(updated);
  }

  async getIncomingForDonor(donorId: string) {
    const responses = await this.prisma.requestResponse.findMany({
      where: {
        donorId,
        request: { status: 'OPEN' },
      },
      include: {
        request: {
          include: {
            requester: { select: { id: true, name: true, phone: true } },
          },
        },
      },
      orderBy: { notifiedAt: 'desc' },
      take: 30,
    });

    return responses.map((res) => ({
      responseId: res.id,
      responseStatus: res.status as ResponseStatus,
      distanceKm: res.distanceKm,
      notifiedAt: res.notifiedAt.toISOString(),
      request: this.mapSummary(
        res.request,
        undefined,
        undefined,
        res.status === 'ACCEPTED' || res.status === 'DONATED' ? res.request.requester.phone : undefined,
      ),
    }));
  }

  private maskName(fullName: string): string {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[1][0]}.`;
  }

  private mapSummary(
    req: {
      id: string;
      requesterId: string;
      hospitalName: string;
      bloodGroup: any;
      units: number;
      urgency: any;
      status: any;
      neededBy: Date;
      latitude: number;
      longitude: number;
      city: string;
      address: string;
      notes: string | null;
      createdAt: Date;
      requester: { name: string };
    },
    matchedCount?: number,
    acceptedCount?: number,
    requesterPhone?: string,
  ): BloodRequestSummary {
    return {
      id: req.id,
      requesterId: req.requesterId,
      requesterName: req.requester.name,
      ...(requesterPhone ? { requesterPhone } : {}),
      hospitalName: req.hospitalName,
      bloodGroup: fromPrismaBloodGroup(req.bloodGroup) as BloodGroup,
      units: req.units,
      urgency: req.urgency as UrgencyLevel,
      status: req.status as RequestStatus,
      neededBy: req.neededBy.toISOString(),
      latitude: req.latitude,
      longitude: req.longitude,
      city: req.city,
      address: req.address,
      notes: req.notes,
      createdAt: req.createdAt.toISOString(),
      ...(matchedCount !== undefined ? { matchedCount } : {}),
      ...(acceptedCount !== undefined ? { acceptedCount } : {}),
    };
  }
}
