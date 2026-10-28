import nodemailer from 'nodemailer';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { ROLE_NAMES } from '../src/constants/roles';
import { mailService } from '../src/services/mail/mailService';
import { app, createDistrict, createUser, PASSWORD, seedFoundation } from './helpers';

describe('Password reset email', () => {
  const transport = nodemailer.createTransport({ jsonTransport: true });
  const sendMail = vi.spyOn(transport, 'sendMail');

  beforeAll(async () => {
    await seedFoundation();
    const district = (await createDistrict('Sunsari', 'SUN')).id;
    await createUser({ email: 'reset.me@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district, firstName: 'Asha' });
    mailService.configure(transport);
  });

  afterAll(() => mailService.configure(null));

  it('emails a working reset link to the account', async () => {
    const response = await request(app).post('/api/auth/forgot-password').send({ email: 'reset.me@hps.test' });
    expect(response.status).toBe(200);
    expect(sendMail).toHaveBeenCalledTimes(1);

    const message = sendMail.mock.calls[0]![0] as { to: string; text: string; html: string };
    expect(message.to).toBe('reset.me@hps.test');
    const link = /\/reset-password\/([a-f0-9]{64})/.exec(message.text);
    expect(link).not.toBeNull();
    expect(message.html).toContain(link![0]);

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: link![1], password: `${PASSWORD}x`, newPassword: `${PASSWORD}x`, confirmPassword: `${PASSWORD}x` });
    expect(reset.status, JSON.stringify(reset.body)).toBe(200);
  });

  it('sends nothing for an unknown address, and says the same thing', async () => {
    sendMail.mockClear();
    const response = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@hps.test' });
    expect(response.status).toBe(200);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
