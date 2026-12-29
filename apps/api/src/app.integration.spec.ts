import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';

describe('Blood Donor Network — Live Integration Flow (Phase 1-3)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let donorToken: string;
  let requesterToken: string;
  let hospitalToken: string;
  let adminToken: string;

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    await app.listen(0, '127.0.0.1');

    const address = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

    const jwt = app.get(JwtService);
    const config = app.get(ConfigService);
    const secret =
      config.get<string>('JWT_ACCESS_SECRET') ||
      'dev-access-secret-change-in-production-min-32-chars';

    donorToken = await jwt.signAsync(
      { sub: '11111111-1111-4111-8111-111111111111', phone: '+919810000001', role: 'DONOR' },
      { secret },
    );
    requesterToken = await jwt.signAsync(
      { sub: '33333333-3333-4333-8333-333333333333', phone: '+919810000003', role: 'REQUESTER' },
      { secret },
    );
    hospitalToken = await jwt.signAsync(
      { sub: '44444444-4444-4444-8444-444444444444', phone: '+919810000004', role: 'HOSPITAL' },
      { secret },
    );
    adminToken = await jwt.signAsync(
      { sub: '99999999-9999-4999-8999-999999999999', phone: '+919810000099', role: 'ADMIN' },
      { secret },
    );
  });

  afterAll(async () => {
    await app.close();
  });

  async function api<T>(path: string, options: RequestInit = {}, token?: string): Promise<{ status: number; data: T }> {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
    const data = (await res.json()) as T;
    return { status: res.status, data };
  }

  it('finds nearby compatible donors within 15-30 km', async () => {
    // Seeded Aarav (O-) is ~0.8 km away, Priya (A+) is ~2.8 km away from 28.6139, 77.2090
    const res = await api<any[]>('/donors/nearby?group=A%2B&lat=28.6139&lng=77.209&radius=30');
    expect(res.status).toBe(200);
    expect(res.data.length).toBeGreaterThanOrEqual(2);
    expect(res.data[0].distanceKm).toBeLessThanOrEqual(30);
  });

  it('creates a blood request (30 km + sendSms), triggers on-demand SMS, and reveals donor phone only on ACCEPTED', async () => {
    const created = await api<any>(
      '/requests',
      {
        method: 'POST',
        body: JSON.stringify({
          bloodGroup: 'O+',
          units: 2,
          hospitalName: 'Safdarjung Hospital',
          urgency: 'CRITICAL',
          neededBy: new Date(Date.now() + 5 * 3600 * 1000).toISOString(),
          latitude: 28.5672,
          longitude: 77.205,
          city: 'New Delhi',
          address: 'Ring Road, Ansari Nagar West',
          radiusKm: 30,
          sendSms: true,
          sendEmail: true,
        }),
      },
      requesterToken,
    );
    expect(created.status).toBe(201);
    expect(created.data.searchRadiusKm).toBe(30);
    expect(created.data.initialMatchCount).toBeGreaterThanOrEqual(1);

    const requestId = created.data.request.id;

    // On-demand SMS alert endpoint
    const smsRes = await api<any>(
      `/requests/${requestId}/notify-sms`,
      {
        method: 'POST',
        body: JSON.stringify({ radiusKm: 30 }),
      },
      requesterToken,
    );
    expect(smsRes.status).toBe(201);
    expect(smsRes.data.provider).toBe('SIMULATED');
    expect(smsRes.data.sentCount).toBeGreaterThanOrEqual(1);

    // Update donor email via PATCH /auth/me and test on-demand Email alert
    const emailUpdate = await api<any>(
      '/auth/me',
      {
        method: 'PATCH',
        body: JSON.stringify({ email: 'updated.donor@example.com' }),
      },
      donorToken,
    );
    expect(emailUpdate.status).toBe(200);
    expect(emailUpdate.data.email).toBe('updated.donor@example.com');

    const emailRes = await api<any>(
      `/requests/${requestId}/notify-email`,
      {
        method: 'POST',
        body: JSON.stringify({ radiusKm: 30 }),
      },
      requesterToken,
    );
    expect(emailRes.status).toBe(201);
    expect(emailRes.data.provider).toBe('SIMULATED');
    expect(emailRes.data.sentCount).toBeGreaterThanOrEqual(1);

    // Before donor accepts: donor phone must remain hidden
    const beforeAccept = await api<any>(`/requests/${requestId}`, {}, requesterToken);
    expect(beforeAccept.status).toBe(200);
    expect(beforeAccept.data.responses[0].donorPhone).toBeUndefined();

    // Donor accepts
    const acceptRes = await api<any>(
      `/requests/${requestId}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({ status: 'ACCEPTED' }),
      },
      donorToken,
    );
    expect(acceptRes.status).toBe(201);
    expect(acceptRes.data.status).toBe('ACCEPTED');
    expect(acceptRes.data.requesterContact.phone).toBe('+919810000003');

    // After donor accepts: donor phone is revealed to requester
    const afterAccept = await api<any>(`/requests/${requestId}`, {}, requesterToken);
    expect(afterAccept.data.responses[0].donorPhone).toBe('+919810000001');
  });

  it('registers a blood bank, updates inventory, creates & RSVPs to a camp, and records a donation with badges', async () => {
    const hosp = await api<any>(
      '/hospitals',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'Apollo Blood Bank',
          address: 'Sarita Vihar, Mathura Road',
          city: 'New Delhi',
          latitude: 28.5387,
          longitude: 77.2836,
          contactPhone: '+919810001234',
        }),
      },
      hospitalToken,
    );
    expect(hosp.status).toBe(201);

    const inv = await api<any>(
      '/inventory',
      {
        method: 'PUT',
        body: JSON.stringify({
          hospitalId: hosp.data.id,
          bloodGroup: 'B-',
          unitsAvailable: 7,
        }),
      },
      hospitalToken,
    );
    expect(inv.status).toBe(200);
    expect(inv.data.unitsAvailable).toBe(7);

    const camp = await api<any>(
      '/camps',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Weekend Lifesaver Camp',
          locationName: 'Nehru Place Plaza',
          city: 'New Delhi',
          date: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString(),
        }),
      },
      hospitalToken,
    );
    expect(camp.status).toBe(201);

    const rsvp = await api<any>(`/camps/${camp.data.id}/register`, { method: 'POST' }, donorToken);
    expect(rsvp.status).toBe(201);
    expect(rsvp.data.registered).toBe(true);

    // Record donation for donor (had 1 seeded donation -> now 2)
    const donation = await api<any>(
      '/donations',
      {
        method: 'POST',
        body: JSON.stringify({
          hospitalId: hosp.data.id,
          units: 1,
        }),
      },
      donorToken,
    );
    expect(donation.status).toBe(201);

    const history = await api<any>('/donations/me', {}, donorToken);
    expect(history.status).toBe(200);
    expect(history.data.totalDonations).toBeGreaterThanOrEqual(2);
    expect(history.data.badges.find((b: any) => b.id === 'first-drop')?.earned).toBe(true);
  });

  it('enforces admin role and returns live platform stats & notifications', async () => {
    const forbidden = await api<any>('/admin/stats', {}, donorToken);
    expect(forbidden.status).toBe(403);

    const stats = await api<any>('/admin/stats', {}, adminToken);
    expect(stats.status).toBe(200);
    expect(stats.data.totalUsers).toBeGreaterThanOrEqual(5);
    expect(stats.data.totalDonations).toBeGreaterThanOrEqual(2);

    const notifs = await api<any[]>('/notifications', {}, donorToken);
    expect(notifs.status).toBe(200);
    expect(notifs.data.length).toBeGreaterThanOrEqual(1);

    const markAll = await api<any>('/notifications/read-all', { method: 'PATCH' }, donorToken);
    expect(markAll.status).toBe(200);
  });
});
