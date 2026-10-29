import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { stripOperators } from '../src/middleware/sanitizeInput';
import { createApp } from '../src/app';

describe('Operator-key sanitizing', () => {
  it('drops $-prefixed and dotted keys at every depth', () => {
    expect(
      stripOperators({
        status: { $ne: 'ACTIVE' },
        'profile.role': 'SUPER_ADMIN',
        nested: { ok: 1, deeper: [{ $where: 'sleep(1000)', keep: true }] },
        $or: [{}],
      }),
    ).toEqual({ status: {}, nested: { ok: 1, deeper: [{ keep: true }] } });
  });

  it('leaves ordinary values, arrays and dates alone', () => {
    const when = new Date();
    expect(stripOperators({ title: 'A $5 raffle', tags: ['a', 'b'], when })).toEqual({
      title: 'A $5 raffle',
      tags: ['a', 'b'],
      when,
    });
  });

  it('neutralises an operator smuggled through the query string', async () => {
    // Would match every non-matching email if the operator reached Mongo.
    const response = await request(createApp())
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(response.status).toBe(422);
  });
});
