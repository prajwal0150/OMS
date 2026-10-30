import fs from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { ROLE_NAMES } from '../src/constants/roles';
import { env } from '../src/config/env';
import { matchesSignature } from '../src/middleware/fileSignature';
import { app, bearer, createDistrict, createUser, login, seedFoundation } from './helpers';

/** A real 1x1 transparent PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

describe('Upload content checks', () => {
  let token: string;
  const stored: string[] = [];

  beforeAll(async () => {
    await seedFoundation();
    const district = (await createDistrict('Sunsari', 'SUN')).id;
    await createUser({ email: 'uploads.dadmin@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district });
    token = await login('uploads.dadmin@hps.test');
  });

  afterAll(async () => {
    await Promise.all(stored.map((file) => fs.unlink(path.join(env.uploadDirAbsolute, file)).catch(() => undefined)));
  });

  it('recognises real file signatures and rejects disguised ones', () => {
    expect(matchesSignature('image/png', PNG)).toBe(true);
    expect(matchesSignature('image/jpeg', PNG)).toBe(false);
    expect(matchesSignature('application/pdf', Buffer.from('%PDF-1.7\n'))).toBe(true);
    expect(matchesSignature('application/pdf', Buffer.from('<html><script>'))).toBe(false);
    expect(matchesSignature('text/csv', Buffer.from('name,unit\nAsha,Itahari\n'))).toBe(true);
    expect(matchesSignature('text/plain', Buffer.from([0x4d, 0x5a, 0x00, 0x90]))).toBe(false);
    expect(matchesSignature('application/x-msdownload', Buffer.from('MZ'))).toBe(false);
  });

  it('stores a genuine image and serves it sandboxed', async () => {
    const response = await request(app)
      .post('/api/media/upload')
      .set(bearer(token))
      .attach('files', PNG, { filename: 'pixel.png', contentType: 'image/png' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);

    const url = String(response.body.data[0].storageUrl);
    stored.push(url.replace(/^\/uploads\//, ''));
    const served = await request(app).get(url);
    expect(served.status).toBe(200);
    expect(served.headers['x-content-type-options']).toBe('nosniff');
    expect(served.headers['content-security-policy']).toContain('sandbox');
  });

  it('rejects a file whose bytes do not match its declared type', async () => {
    const response = await request(app)
      .post('/api/media/upload')
      .set(bearer(token))
      .attach('files', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'photo.png',
        contentType: 'image/png',
      });
    expect(response.status).toBe(400);
    // Nothing from the rejected upload is left in the temporary folder.
    const leftovers = await fs.readdir(path.join(env.uploadDirAbsolute, 'tmp')).catch(() => []);
    expect(leftovers.filter((name) => name.endsWith('.png'))).toEqual([]);
  });

  it('rejects SVG images, which can carry script', async () => {
    const response = await request(app)
      .post('/api/media/upload')
      .set(bearer(token))
      .attach('files', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), {
        filename: 'logo.svg',
        contentType: 'image/svg+xml',
      });
    expect(response.status).toBe(400);
  });
});
