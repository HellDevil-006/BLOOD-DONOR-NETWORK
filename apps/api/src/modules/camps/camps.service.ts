import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CampSummary, CreateCampInput, ListCampsQuery } from '@blood-donor/shared';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class CampsService {
  constructor(private readonly prisma: PrismaService) {}

  async listCamps(query: ListCampsQuery, currentUserId?: string): Promise<CampSummary[]> {
    const camps = await this.prisma.camp.findMany({
      where: {
        ...(query.city ? { city: { contains: query.city, mode: 'insensitive' } } : {}),
      },
      include: {
        organizer: { select: { id: true, name: true } },
        registrations: { select: { userId: true } },
      },
      orderBy: { date: 'asc' },
    });

    return camps.map((c) => this.mapCamp(c, currentUserId));
  }

  async createCamp(organizerId: string, input: CreateCampInput): Promise<CampSummary> {
    const date = new Date(input.date);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('Invalid camp date');
    }

    const camp = await this.prisma.camp.create({
      data: {
        organizerId,
        title: input.title,
        locationName: input.locationName,
        city: input.city,
        latitude: input.latitude,
        longitude: input.longitude,
        date,
        description: input.description,
      },
      include: {
        organizer: { select: { id: true, name: true } },
        registrations: { select: { userId: true } },
      },
    });

    return this.mapCamp(camp, organizerId);
  }

  async toggleRegistration(
    campId: string,
    userId: string,
  ): Promise<{ registered: boolean; campId: string }> {
    const camp = await this.prisma.camp.findUnique({ where: { id: campId } });
    if (!camp) {
      throw new NotFoundException('Donation camp not found');
    }

    const existing = await this.prisma.campRegistration.findUnique({
      where: { campId_userId: { campId, userId } },
    });

    if (existing) {
      await this.prisma.campRegistration.delete({
        where: { campId_userId: { campId, userId } },
      });
      return { registered: false, campId };
    }

    await this.prisma.campRegistration.create({
      data: { campId, userId },
    });
    return { registered: true, campId };
  }

  private mapCamp(c: any, currentUserId?: string): CampSummary {
    const regs: Array<{ userId: string }> = c.registrations || [];
    return {
      id: c.id,
      organizerId: c.organizerId,
      organizerName: c.organizer?.name || 'Organizer',
      title: c.title,
      locationName: c.locationName,
      city: c.city,
      latitude: c.latitude ?? null,
      longitude: c.longitude ?? null,
      date: c.date instanceof Date ? c.date.toISOString() : String(c.date),
      description: c.description ?? null,
      registeredCount: regs.length,
      isRegistered: currentUserId ? regs.some((r) => r.userId === currentUserId) : false,
      createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : String(c.createdAt),
    };
  }
}
