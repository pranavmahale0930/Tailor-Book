import request from 'supertest';
import { prisma } from '../src/config/prisma';
import { createApp } from '../src/app';

const shouldRunDbTests = Boolean(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
const describeDb = shouldRunDbTests ? describe : describe.skip;

describeDb('TailorBook End-to-End API Integration Tests', () => {
  const app = createApp();
  let shopAToken = '';
  let shopBToken = '';
  let customerMeenaId = '';
  let blouseServiceId = '';
  let picoFallServiceId = '';
  let blouseMeasurementId = '';
  let orderId = '';
  let firstPaymentId = '';

  beforeAll(async () => {
    // Safety guard: never allow tests to wipe a non-test database!
    const dbUrl = process.env.DATABASE_URL || '';
    if (!dbUrl.includes('test')) {
      throw new Error(
        `Refusing to run destructive integration tests against non-test DATABASE_URL: ${dbUrl}`,
      );
    }

    await prisma.$transaction([
      prisma.orderAuditLog.deleteMany(),
      prisma.orderStatusHistory.deleteMany(),
      prisma.paymentAdjustment.deleteMany(),
      prisma.payment.deleteMany(),
      prisma.orderItem.deleteMany(),
      prisma.order.deleteMany(),
      prisma.measurement.deleteMany(),
      prisma.serviceCatalog.deleteMany(),
      prisma.customer.deleteMany(),
      prisma.refreshToken.deleteMany(),
      prisma.user.deleteMany(),
      prisma.shop.deleteMany(),
    ]);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  test('health endpoint confirms DB connectivity', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');
  });

  test('protected endpoints reject unauthenticated requests', async () => {
    const res = await request(app).get('/api/customers');
    expect(res.status).toBe(401);
  });

  test('registers shop A and seeds default services automatically', async () => {
    const res = await request(app).post('/api/auth/register').send({
      ownerName: 'Sunita Patil',
      shopName: 'Sunita Ladies Tailor',
      phone: '9876543210',
      password: 'Password@123',
      language: 'MR',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.language).toBe('MR');
    shopAToken = res.body.data.token;

    const servicesRes = await request(app)
      .get('/api/services')
      .set('Authorization', `Bearer ${shopAToken}`);
    expect(servicesRes.status).toBe(200);
    expect(servicesRes.body.data.length).toBeGreaterThanOrEqual(8);

    const blouse = servicesRes.body.data.find((s: { code: string }) => s.code === 'BLOUSE_STITCHING');
    const picoFall = servicesRes.body.data.find((s: { code: string }) => s.code === 'PICO_FALL');
    expect(blouse).toBeTruthy();
    expect(picoFall).toBeTruthy();
    blouseServiceId = blouse.id;
    picoFallServiceId = picoFall.id;
  });

  test('rejects duplicate phone registration and wrong password login', async () => {
    const dup = await request(app).post('/api/auth/register').send({
      ownerName: 'Duplicate',
      shopName: 'Dup Shop',
      phone: '+91 98765 43210',
      password: 'Password@123',
    });
    expect(dup.status).toBe(409);

    const badLogin = await request(app).post('/api/auth/login').send({
      phone: '9876543210',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);

    const okLogin = await request(app).post('/api/auth/login').send({
      phone: '09876543210',
      password: 'Password@123',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.data.token).toBeTruthy();
  });

  test('registers shop B for cross-shop isolation verification', async () => {
    const res = await request(app).post('/api/auth/register').send({
      ownerName: 'Rekha Deshmukh',
      shopName: 'Rekha Boutique',
      phone: '9123456789',
      password: 'Password@123',
    });
    expect(res.status).toBe(201);
    shopBToken = res.body.data.token;
  });

  test('creates customer and detects duplicate phone numbers', async () => {
    const createRes = await request(app)
      .post('/api/customers')
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        name: 'Meena Joshi',
        phone: '+91 99887 76655',
        address: 'Kothrud, Pune',
      });
    expect(createRes.status).toBe(201);
    customerMeenaId = createRes.body.data.id;

    const checkRes = await request(app)
      .get('/api/customers/check-phone?phone=9988776655')
      .set('Authorization', `Bearer ${shopAToken}`);
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.data.exists).toBe(true);
    expect(checkRes.body.data.customer.id).toBe(customerMeenaId);

    const dupRes = await request(app)
      .post('/api/customers')
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        name: 'Meena Duplicate',
        phone: '9988776655',
      });
    expect(dupRes.status).toBe(409);
  });

  test('shop B cannot read shop A customer (ownership isolation)', async () => {
    const res = await request(app)
      .get(`/api/customers/${customerMeenaId}`)
      .set('Authorization', `Bearer ${shopBToken}`);
    expect(res.status).toBe(404);
  });

  test('creates garment-specific measurements with history', async () => {
    const blouseRes = await request(app)
      .post('/api/measurements')
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        customerId: customerMeenaId,
        garmentType: 'BLOUSE',
        label: 'Paithani Blouse',
        unit: 'INCH',
        values: {
          length: 14,
          chest: 36,
          waist: 30,
          shoulder: 14.5,
          frontNeckDepth: 6.5,
          backNeckDepth: 9,
          sleeveLength: 9.5,
        },
        notes: 'Keep slight margin inside',
      });
    expect(blouseRes.status).toBe(201);
    blouseMeasurementId = blouseRes.body.data.id;

    const customRes = await request(app)
      .post('/api/measurements')
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        customerId: customerMeenaId,
        garmentType: 'CUSTOM',
        customGarmentName: 'Nauvari Petticoat',
        unit: 'CM',
        values: { Length: 96, Waist: 76 },
      });
    expect(customRes.status).toBe(201);

    const listRes = await request(app)
      .get(`/api/measurements?customerId=${customerMeenaId}`)
      .set('Authorization', `Bearer ${shopAToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(2);
  });

  test('creates multi-item order with server-calculated totals & measurement snapshot', async () => {
    const deliveryDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        customerId: customerMeenaId,
        expectedDeliveryDate: deliveryDate,
        notes: 'Festive order',
        // Attempting to pass bogus totalAmount — backend MUST ignore it!
        totalAmount: 1,
        items: [
          {
            serviceId: picoFallServiceId,
            quantity: 2,
            unitPrice: 100,
          },
          {
            serviceId: blouseServiceId,
            quantity: 1,
            unitPrice: 400,
            measurementId: blouseMeasurementId,
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.totalAmount).toBe(600);
    expect(res.body.data.paidAmount).toBe(0);
    expect(res.body.data.balanceAmount).toBe(600);
    expect(res.body.data.paymentStatus).toBe('UNPAID');
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.items[1].measurementSnapshot).toBeTruthy();
    orderId = res.body.data.id;
  });

  test('changing service default price does not alter historical order items', async () => {
    const patchRes = await request(app)
      .patch(`/api/services/${blouseServiceId}`)
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({ defaultPrice: 550 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.defaultPrice).toBe(550);

    const orderRes = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${shopAToken}`);
    expect(orderRes.status).toBe(200);
    const blouseItem = orderRes.body.data.items.find(
      (i: { serviceId: string }) => i.serviceId === blouseServiceId,
    );
    expect(blouseItem.unitPrice).toBe(400);
    expect(orderRes.body.data.totalAmount).toBe(600);
  });

  test('records partial payments, enforces idempotency, and updates balance accurately', async () => {
    // First payment: ₹300 (₹600 -> ₹300)
    const p1 = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        orderId,
        amount: 300,
        method: 'UPI',
        referenceId: 'UPI-12345',
        idempotencyKey: 'idem-meena-first-300',
      });
    expect(p1.status).toBe(201);
    expect(p1.body.data.duplicate).toBe(false);
    expect(p1.body.data.order.paidAmount).toBe(300);
    expect(p1.body.data.order.balanceAmount).toBe(300);
    expect(p1.body.data.order.paymentStatus).toBe('PARTIALLY_PAID');
    firstPaymentId = p1.body.data.payment.id;

    // Duplicate retry with same idempotencyKey — MUST NOT double charge!
    const dup = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        orderId,
        amount: 300,
        method: 'UPI',
        idempotencyKey: 'idem-meena-first-300',
      });
    expect(dup.status).toBe(200);
    expect(dup.body.data.duplicate).toBe(true);
    expect(dup.body.data.order.paidAmount).toBe(300);

    // Second payment: ₹200 (₹300 -> ₹100)
    const p2 = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        orderId,
        amount: 200,
        method: 'CASH',
        idempotencyKey: 'idem-meena-second-200',
      });
    expect(p2.status).toBe(201);
    expect(p2.body.data.order.paidAmount).toBe(500);
    expect(p2.body.data.order.balanceAmount).toBe(100);
    expect(p2.body.data.order.paymentStatus).toBe('PARTIALLY_PAID');

    // Attempt overpayment (> ₹100 remaining) — rejected!
    const over = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        orderId,
        amount: 150,
        method: 'CASH',
      });
    expect(over.status).toBe(400);
  });

  test('reversing a payment keeps original record intact and prevents double reversal', async () => {
    const rev = await request(app)
      .post(`/api/payments/${firstPaymentId}/reverse`)
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({ reason: 'Entered twice by mistake' });
    expect(rev.status).toBe(200);
    expect(rev.body.data.order.paidAmount).toBe(200);
    expect(rev.body.data.order.balanceAmount).toBe(400);
    expect(rev.body.data.order.paymentStatus).toBe('REFUNDED_ADJUSTED');

    // Double reversal blocked
    const revAgain = await request(app)
      .post(`/api/payments/${firstPaymentId}/reverse`)
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({ reason: 'Retry reversal' });
    expect(revAgain.status).toBe(409);

    // Original payment record still exists as REVERSED
    const orderRes = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${shopAToken}`);
    expect(orderRes.body.data.payments).toHaveLength(2);
    const reversedPay = orderRes.body.data.payments.find(
      (p: { id: string }) => p.id === firstPaymentId,
    );
    expect(reversedPay.status).toBe('REVERSED');
    expect(orderRes.body.data.adjustments).toHaveLength(1);
  });

  test('editing an order preserves existing payment records', async () => {
    const editRes = await request(app)
      .patch(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({
        reason: 'Added 1 more saree pico+fall',
        items: [
          { serviceId: picoFallServiceId, quantity: 3, unitPrice: 100 },
          {
            serviceId: blouseServiceId,
            quantity: 1,
            unitPrice: 400,
            measurementId: blouseMeasurementId,
          },
        ],
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.totalAmount).toBe(700);
    expect(editRes.body.data.paidAmount).toBe(200);
    expect(editRes.body.data.balanceAmount).toBe(500);
    expect(editRes.body.data.payments).toHaveLength(2);
  });

  test('enforces valid order status transitions and records history', async () => {
    // Cannot jump from PENDING directly to DELIVERED
    const bad = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({ status: 'DELIVERED' });
    expect(bad.status).toBe(400);

    const s1 = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({ status: 'IN_PROGRESS' });
    expect(s1.status).toBe(200);

    const s2 = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({ status: 'READY' });
    expect(s2.status).toBe(200);

    const s3 = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({ status: 'DELIVERED' });
    expect(s3.status).toBe(200);
    expect(s3.body.data.deliveredAt).toBeTruthy();
    expect(s3.body.data.statusHistory.length).toBe(4);

    // Terminal state cannot transition back
    const back = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shopAToken}`)
      .send({ status: 'READY' });
    expect(back.status).toBe(400);
  });

  test('analytics accurately separates order value, collected, outstanding, and delivered', async () => {
    const dash = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${shopAToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.todayCollections).toBe(200);
    expect(dash.body.data.totalOutstandingBalance).toBe(500);
    expect(dash.body.data.totalCustomers).toBe(1);

    const report = await request(app)
      .get('/api/analytics/reports?period=month')
      .set('Authorization', `Bearer ${shopAToken}`);
    expect(report.status).toBe(200);
    expect(report.body.data.metrics.totalOrderValue).toBe(700);
    expect(report.body.data.metrics.totalCollected).toBe(200);
    expect(report.body.data.metrics.outstandingBalance).toBe(500);
    expect(report.body.data.metrics.deliveredOrderValue).toBe(700);
    expect(report.body.data.serviceWiseRevenue.length).toBe(2);
    expect(report.body.data.customerPendingBalances[0].outstandingBalance).toBe(500);
  });

  test('CSV exports return valid downloadable content', async () => {
    const ordersCsv = await request(app)
      .get('/api/exports/orders.csv')
      .set('Authorization', `Bearer ${shopAToken}`);
    expect(ordersCsv.status).toBe(200);
    expect(ordersCsv.headers['content-type']).toContain('text/csv');
    expect(ordersCsv.text).toContain('Meena Joshi');
    expect(ordersCsv.text).toContain('700.00');
  });
});
