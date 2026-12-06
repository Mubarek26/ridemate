import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { SMS_PROVIDER, SmsProvider } from '../src/sms/sms-provider.interface';

class InMemorySmsProvider implements SmsProvider {
  public readonly sentCodes = new Map<string, string>();

  async sendOtp(phone: string, code: string): Promise<void> {
    this.sentCodes.set(phone, code);
  }
}

describe('RideMate Main Flow (e2e)', () => {
  let app: INestApplication;
  const smsProvider = new InMemorySmsProvider();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SMS_PROVIDER)
      .useValue(smsProvider)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  async function authenticateUser(phone: string, fullName: string, gender: 'male' | 'female') {
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ phone }).expect(200);

    const code = smsProvider.sentCodes.get(phone);
    expect(code).toMatch(/^\d{6}$/);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone, code })
      .expect(200);

    const token = verifyRes.body.accessToken as string;

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName, gender })
      .expect(200);

    return {
      token,
      userId: verifyRes.body.user.id as string,
      refreshToken: verifyRes.body.refreshToken as string,
    };
  }

  it('runs a 3-person trip end-to-end: auth, search, join, fare split, book, paid, complete, rate', async () => {
    const suffix = String(Math.floor(10000000 + Math.random() * 89999999));
    const u1 = await authenticateUser(`+2519${suffix.slice(0, 8)}`, 'Creator User', 'female');
    const u2 = await authenticateUser(
      `+2519${String(Number(suffix.slice(0, 8)) + 1).slice(0, 8)}`,
      'Rider Two',
      'female',
    );
    const u3 = await authenticateUser(
      `+2519${String(Number(suffix.slice(0, 8)) + 2).slice(0, 8)}`,
      'Rider Three',
      'male',
    );

    const departAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/trips')
      .set('Authorization', `Bearer ${u1.token}`)
      .send({
        pickupLabel: 'Bole Medhanialem',
        pickupLat: 8.9974,
        pickupLng: 38.7868,
        destLabel: 'Meskel Square',
        destLat: 9.0108,
        destLng: 38.7613,
        departAt,
        seatsTotal: 3,
        estimatedFareEtb: 300,
        canBook: true,
      })
      .expect(201);

    const tripId = createRes.body.trip.id as string;

    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/trips/search')
      .set('Authorization', `Bearer ${u2.token}`)
      .query({
        pickupLat: 8.998,
        pickupLng: 38.787,
        destLat: 9.011,
        destLng: 38.761,
        departAt,
      })
      .expect(200);

    expect(searchRes.body.some((t: { id: string }) => t.id === tripId)).toBe(true);

    // Join requests & accept
    await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/requests`)
      .set('Authorization', `Bearer ${u2.token}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/requests`)
      .set('Authorization', `Bearer ${u3.token}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/members/${u2.userId}/accept`)
      .set('Authorization', `Bearer ${u1.token}`)
      .expect(200);

    const fullRes = await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/members/${u3.userId}/accept`)
      .set('Authorization', `Bearer ${u1.token}`)
      .expect(200);

    expect(fullRes.body.status).toBe('full');

    // Set fare (310 ETB across 3 -> 105 each for u2, u3; 100 for booker u1)
    const fareRes = await request(app.getHttpServer())
      .put(`/api/v1/trips/${tripId}/fare`)
      .set('Authorization', `Bearer ${u1.token}`)
      .send({ finalFareEtb: 310 })
      .expect(200);

    expect(fareRes.body.breakdown.perRiderShareEtb).toBe(105);
    expect(fareRes.body.breakdown.bookerShareEtb).toBe(100);

    // Cannot mark booked before all confirm
    await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/mark-booked`)
      .set('Authorization', `Bearer ${u1.token}`)
      .expect(400);

    for (const user of [u1, u2, u3]) {
      await request(app.getHttpServer())
        .post(`/api/v1/trips/${tripId}/confirm-share`)
        .set('Authorization', `Bearer ${user.token}`)
        .expect(200);
    }

    const bookedRes = await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/mark-booked`)
      .set('Authorization', `Bearer ${u1.token}`)
      .expect(200);
    expect(bookedRes.body.status).toBe('booked');

    await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/members/${u2.userId}/paid`)
      .set('Authorization', `Bearer ${u1.token}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/members/${u3.userId}/paid`)
      .set('Authorization', `Bearer ${u1.token}`)
      .expect(200);

    const completeRes = await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/complete`)
      .set('Authorization', `Bearer ${u1.token}`)
      .expect(200);
    expect(completeRes.body.status).toBe('completed');

    await request(app.getHttpServer())
      .post(`/api/v1/trips/${tripId}/ratings`)
      .set('Authorization', `Bearer ${u1.token}`)
      .send({
        ratings: [
          { rateeId: u2.userId, score: 5, tags: ['onTime'] },
          { rateeId: u3.userId, score: 4, tags: ['friendly'] },
        ],
      })
      .expect(201);
  });
});
