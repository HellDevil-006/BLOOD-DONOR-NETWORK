import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { RequestsService } from './requests.service';

describe('RequestsService', () => {
  const mockPrisma = {
    bloodRequest: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    donorProfile: {
      findUnique: jest.fn(),
    },
    requestResponse: {
      upsert: jest.fn(),
    },
  } as any;

  const mockDonorsService = {
    findNearbyCompatibleDonors: jest.fn(),
  } as any;

  const mockNotificationsService = {
    dispatchDonorAlerts: jest.fn(),
    createUserNotification: jest.fn(),
    sendPhoneSmsToDonors: jest.fn(),
    sendEmailToUsers: jest.fn(),
  } as any;

  let service: RequestsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new RequestsService(mockPrisma, mockDonorsService, mockNotificationsService);
  });

  it('hides donor phone number until status is ACCEPTED', async () => {
    mockPrisma.bloodRequest.findUnique.mockResolvedValue({
      id: 'req-1',
      requesterId: 'user-req',
      hospitalName: 'AIIMS',
      bloodGroup: 'O_POS',
      units: 2,
      urgency: 'CRITICAL',
      status: 'OPEN',
      neededBy: new Date('2026-12-12T10:00:00Z'),
      latitude: 28.56,
      longitude: 77.21,
      city: 'Delhi',
      address: 'Ansari Nagar',
      notes: null,
      createdAt: new Date('2026-12-11T10:00:00Z'),
      requester: { id: 'user-req', name: 'Rahul', phone: '+919999999999' },
      responses: [
        {
          id: 'res-1',
          donorId: 'donor-1',
          status: 'NOTIFIED',
          distanceKm: 2.3,
          notifiedAt: new Date(),
          respondedAt: null,
          donor: {
            id: 'donor-1',
            name: 'Amit Sharma',
            phone: '+918888888888',
            donorProfile: { bloodGroup: 'O_POS' },
          },
        },
        {
          id: 'res-2',
          donorId: 'donor-2',
          status: 'ACCEPTED',
          distanceKm: 4.1,
          notifiedAt: new Date(),
          respondedAt: new Date(),
          donor: {
            id: 'donor-2',
            name: 'Priya Verma',
            phone: '+917777777777',
            donorProfile: { bloodGroup: 'O_NEG' },
          },
        },
      ],
    });

    const result = await service.getRequestById('req-1', 'user-req', 'REQUESTER');
    expect(result.responses[0].donorPhone).toBeUndefined();
    expect(result.responses[0].donorName).toBe('Amit S.');
    expect(result.responses[1].donorPhone).toBe('+917777777777');
    expect(result.responses[1].donorName).toBe('Priya Verma');
  });

  it('blocks donor from accepting if within 90-day recovery gap', async () => {
    mockPrisma.bloodRequest.findUnique.mockResolvedValue({
      id: 'req-1',
      requesterId: 'user-req',
      status: 'OPEN',
      bloodGroup: 'O_POS',
      hospitalName: 'AIIMS',
      address: 'Delhi',
      requester: { id: 'user-req', name: 'Rahul', phone: '+919999999999' },
    });

    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    mockPrisma.donorProfile.findUnique.mockResolvedValue({
      userId: 'donor-1',
      lastDonationDate: tenDaysAgo,
    });

    await expect(
      service.respondToRequest('req-1', 'donor-1', { status: 'ACCEPTED' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents non-owner non-admin from updating request status', async () => {
    mockPrisma.bloodRequest.findUnique.mockResolvedValue({
      id: 'req-1',
      requesterId: 'owner-1',
    });

    await expect(
      service.updateStatus('req-1', 'other-user', 'DONOR', { status: 'CANCELLED' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents non-owner from triggering phone SMS alert', async () => {
    mockPrisma.bloodRequest.findUnique.mockResolvedValue({
      id: 'req-1',
      requesterId: 'owner-1',
      status: 'OPEN',
      responses: [],
    });

    await expect(
      service.sendPhoneSmsAlert('req-1', 'other-user', 'DONOR', { radiusKm: 30 }),
    ).rejects.toThrow(ForbiddenException);
  });
});
