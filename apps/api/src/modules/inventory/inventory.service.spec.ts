import { ForbiddenException } from '@nestjs/common';
import { InventoryService } from './inventory.service';

describe('InventoryService', () => {
  const mockPrisma = {
    hospital: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
    bloodInventory: {
      upsert: jest.fn(),
    },
    $executeRaw: jest.fn(),
  } as any;

  let service: InventoryService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new InventoryService(mockPrisma);
  });

  it('prevents non-hospital non-admin users from registering a blood bank', async () => {
    await expect(
      service.registerHospital('user-1', 'DONOR', {
        name: 'Test Bank',
        address: 'Main Road, Sector 1',
        city: 'Delhi',
        latitude: 28.6,
        longitude: 77.2,
        contactPhone: '9876543210',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents updating stock of a hospital owned by another user', async () => {
    mockPrisma.hospital.findUnique.mockResolvedValue({
      id: 'hosp-1',
      ownerId: 'owner-1',
    });

    await expect(
      service.updateInventory('other-user', 'HOSPITAL', {
        hospitalId: 'hosp-1',
        bloodGroup: 'O+',
        unitsAvailable: 10,
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
