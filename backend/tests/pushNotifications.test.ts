import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import webpush from 'web-push';
import { ROLE_NAMES } from '../src/constants/roles';
import { notificationService } from '../src/modules/notifications/notification.service';
import { pushService } from '../src/modules/notifications/push/push.service';
import { PushSubscriptionModel } from '../src/modules/notifications/push/pushSubscription.model';
import { app, bearer, createDistrict, createUser, login, seedFoundation } from './helpers';

const device = (name: string) => ({
  endpoint: `https://push.example.test/send/${name}`,
  keys: { p256dh: `p256dh-${name}`, auth: `auth-${name}` },
});

/**
 * Web Push is optional: without VAPID keys it is off and says so; with keys,
 * every stored notification is also pushed to the recipient's devices.
 */
describe('Push notifications', () => {
  let aliceId: string;
  let bobId: string;
  let aliceToken: string;
  let bobToken: string;
  const send = vi.spyOn(webpush, 'sendNotification');

  beforeAll(async () => {
    await seedFoundation();
    const district = (await createDistrict('Sunsari', 'SUN')).id;
    aliceId = await createUser({ email: 'push.alice@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district });
    bobId = await createUser({ email: 'push.bob@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district });
    aliceToken = await login('push.alice@hps.test');
    bobToken = await login('push.bob@hps.test');
  });

  afterAll(() => {
    pushService.configure(null);
    send.mockRestore();
  });

  it('reports push as unavailable and refuses subscriptions without VAPID keys', async () => {
    pushService.configure(null);
    const config = await request(app).get('/api/notifications/push/config').set(bearer(aliceToken));
    expect(config.status).toBe(200);
    expect(config.body.data).toEqual({ enabled: false, publicKey: null });

    const subscribe = await request(app)
      .post('/api/notifications/push/subscriptions')
      .set(bearer(aliceToken))
      .send(device('alice-laptop'));
    expect(subscribe.status).toBe(503);
  });

  it('accepts only https push endpoints', async () => {
    const keys = webpush.generateVAPIDKeys();
    pushService.configure({ ...keys, subject: 'mailto:test@hps.test' });

    const config = await request(app).get('/api/notifications/push/config').set(bearer(aliceToken));
    expect(config.body.data).toEqual({ enabled: true, publicKey: keys.publicKey });

    const insecure = await request(app)
      .post('/api/notifications/push/subscriptions')
      .set(bearer(aliceToken))
      .send({ ...device('x'), endpoint: 'http://push.example.test/send/x' });
    expect(insecure.status).toBe(422);
  });

  it('pushes stored notifications to the recipient’s devices only', async () => {
    send.mockResolvedValue({ statusCode: 201, body: '', headers: {} });
    await request(app)
      .post('/api/notifications/push/subscriptions')
      .set(bearer(aliceToken))
      .send(device('alice-phone'))
      .expect(201);
    await request(app)
      .post('/api/notifications/push/subscriptions')
      .set(bearer(bobToken))
      .send(device('bob-phone'))
      .expect(201);

    send.mockClear();
    await notificationService.notifyUsers([aliceId], { type: 'SYSTEM', title: 'Hello Alice', message: 'Body' });

    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const [subscription, payload] = send.mock.calls[0]!;
    expect(subscription.endpoint).toBe(device('alice-phone').endpoint);
    expect(JSON.parse(String(payload))).toMatchObject({ title: 'Hello Alice', body: 'Body', url: '/notifications' });
  });

  it('forgets devices the push service reports as gone', async () => {
    send.mockClear();
    send.mockRejectedValueOnce(Object.assign(new Error('Gone'), { statusCode: 410 }));
    await notificationService.notifyUsers([bobId], { type: 'SYSTEM', title: 'Hello Bob' });

    await vi.waitFor(async () => {
      expect(await PushSubscriptionModel.exists({ endpoint: device('bob-phone').endpoint })).toBeNull();
    });
  });

  it('moves a device to the account now signed in on it', async () => {
    await request(app)
      .post('/api/notifications/push/subscriptions')
      .set(bearer(bobToken))
      .send(device('alice-phone'))
      .expect(201);
    const row = await PushSubscriptionModel.findOne({ endpoint: device('alice-phone').endpoint }).lean();
    expect(String(row?.user)).toBe(bobId);
  });

  it('removes only the caller’s own device on unsubscribe', async () => {
    await request(app)
      .delete('/api/notifications/push/subscriptions')
      .set(bearer(aliceToken))
      .send({ endpoint: device('alice-phone').endpoint })
      .expect(200);
    // Now owned by Bob, so Alice's request removed nothing.
    expect(await PushSubscriptionModel.exists({ endpoint: device('alice-phone').endpoint })).toBeTruthy();

    await request(app)
      .delete('/api/notifications/push/subscriptions')
      .set(bearer(bobToken))
      .send({ endpoint: device('alice-phone').endpoint })
      .expect(200);
    expect(await PushSubscriptionModel.exists({ endpoint: device('alice-phone').endpoint })).toBeNull();
  });
});
