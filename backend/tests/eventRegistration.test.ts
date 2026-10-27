import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { EVENT_LEVEL, EVENT_STATUS, EVENT_TYPE } from '../src/constants/enums';
import { ROLE_NAMES } from '../src/constants/roles';
import { EventModel } from '../src/modules/events/event.model';
import {
  app,
  bearer,
  createDistrict,
  createMember,
  createUnit,
  createUser,
  login,
  seedFoundation,
} from './helpers';

const DAY = 86_400_000;

describe('Event registration', () => {
  let district: string;
  let unitA: string;
  let tokens: string[];
  let outsiderToken: string;
  let districtAdminToken: string;
  let otherDistrictToken: string;

  const createEvent = async (overrides: Record<string, unknown> = {}) =>
    String(
      (
        await EventModel.create({
          title: 'Unit retreat',
          type: EVENT_TYPE.MEETING,
          level: EVENT_LEVEL.UNIT,
          unit: unitA,
          district,
          startDate: new Date(Date.now() + 7 * DAY),
          status: EVENT_STATUS.SCHEDULED,
          registrationRequired: true,
          capacity: 2,
          ...overrides,
        })
      )._id,
    );

  const register = (eventId: string, token: string) =>
    request(app).post(`/api/events/${eventId}/registration`).set(bearer(token));

  const seats = async (eventId: string) => (await EventModel.findById(eventId).lean())?.registeredCount;

  beforeAll(async () => {
    await seedFoundation();
    district = (await createDistrict('Sunsari', 'SUN')).id;
    const otherDistrict = (await createDistrict('Morang', 'MOR')).id;
    unitA = await createUnit(district, 'Itahari Unit', 'SUN-IT');
    const unitB = await createUnit(district, 'Dharan Unit', 'SUN-DH');

    tokens = [];
    for (let index = 0; index < 4; index += 1) {
      const member = await createMember({ district, unit: unitA });
      await createUser({ email: `reg.m${index}@hps.test`, role: ROLE_NAMES.MEMBER, district, unit: unitA, member: member.id });
      tokens.push(await login(`reg.m${index}@hps.test`));
    }
    const outsider = await createMember({ district, unit: unitB });
    await createUser({ email: 'reg.out@hps.test', role: ROLE_NAMES.MEMBER, district, unit: unitB, member: outsider.id });
    outsiderToken = await login('reg.out@hps.test');

    await createUser({ email: 'reg.dadmin@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district });
    await createUser({ email: 'reg.other@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district: otherDistrict });
    districtAdminToken = await login('reg.dadmin@hps.test');
    otherDistrictToken = await login('reg.other@hps.test');
  });

  it('registers members until the event is full, once each', async () => {
    const eventId = await createEvent();
    expect((await register(eventId, tokens[0]!)).status).toBe(201);
    expect((await register(eventId, tokens[0]!)).status).toBe(201); // repeat: no extra seat
    expect(await seats(eventId)).toBe(1);

    expect((await register(eventId, tokens[1]!)).status).toBe(201);
    const full = await register(eventId, tokens[2]!);
    expect(full.status).toBe(409);
    expect(await seats(eventId)).toBe(2);

    // Cancelling frees the seat for someone else.
    const cancel = await request(app).delete(`/api/events/${eventId}/registration`).set(bearer(tokens[0]!));
    expect(cancel.status).toBe(200);
    expect((await register(eventId, tokens[2]!)).status).toBe(201);
    expect(await seats(eventId)).toBe(2);

    const mine = await request(app).get('/api/events/mine').set(bearer(tokens[2]!));
    const entry = (mine.body.data as Array<{ _id: string; myRegistration?: boolean }>).find(
      (item) => String(item._id) === eventId,
    );
    expect(entry?.myRegistration).toBe(true);
  });

  it('never oversells the last seat under concurrent requests', async () => {
    const eventId = await createEvent({ capacity: 1 });
    const results = await Promise.all(tokens.map((token) => register(eventId, token)));
    expect(results.filter((result) => result.status === 201)).toHaveLength(1);
    expect(results.filter((result) => result.status === 409)).toHaveLength(3);
    expect(await seats(eventId)).toBe(1);
  });

  it('refuses events not addressed to the member, closed or not taking registrations', async () => {
    expect((await register(await createEvent(), outsiderToken)).status).toBe(404);
    expect((await register(await createEvent({ registrationRequired: false }), tokens[0]!)).status).toBe(400);
    expect(
      (await register(await createEvent({ registrationDeadline: new Date(Date.now() - DAY) }), tokens[0]!)).status,
    ).toBe(400);
    expect((await register(await createEvent({ status: EVENT_STATUS.DRAFT }), tokens[0]!)).status).toBe(400);
  });

  it('lists registrants to staff inside the event scope only', async () => {
    const eventId = await createEvent({ capacity: 0 });
    await register(eventId, tokens[0]!);
    await register(eventId, tokens[1]!);

    const own = await request(app).get(`/api/events/${eventId}/registrations`).set(bearer(districtAdminToken));
    expect(own.status).toBe(200);
    expect(own.body.data.total).toBe(2);
    expect(own.body.data.registrations[0].member).toHaveProperty('firstName');

    const foreign = await request(app).get(`/api/events/${eventId}/registrations`).set(bearer(otherDistrictToken));
    expect(foreign.status).toBe(404);
  });
});
