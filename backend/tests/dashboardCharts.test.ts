import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { ATTENDANCE_STATUS, EVENT_LEVEL, EVENT_STATUS, EVENT_TYPE } from '../src/constants/enums';
import { ROLE_NAMES } from '../src/constants/roles';
import { AttendanceModel } from '../src/modules/attendance/attendance.model';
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

/**
 * Dashboard series come from aggregation pipelines, which - unlike find() -
 * do not cast string ids. A scoped caller's `{ district: "<id string>" }`
 * must still match, or every chart is empty for everyone but the Super Admin.
 */
describe('Dashboard charts for scoped callers', () => {
  let districtToken: string;
  let unitToken: string;
  let otherDistrictToken: string;

  beforeAll(async () => {
    await seedFoundation();
    const district = (await createDistrict('Sunsari', 'SUN')).id;
    const otherDistrict = (await createDistrict('Morang', 'MOR')).id;
    const unit = await createUnit(district, 'Itahari Unit', 'SUN-IT');
    const members = await Promise.all([
      createMember({ district, unit }),
      createMember({ district, unit }),
      createMember({ district, unit }),
    ]);
    await createMember({ district: otherDistrict });

    const event = await EventModel.create({
      title: 'Unit meeting',
      type: EVENT_TYPE.MEETING,
      level: EVENT_LEVEL.UNIT,
      startDate: new Date(),
      status: EVENT_STATUS.COMPLETED,
      district,
      unit,
    });
    await AttendanceModel.insertMany(
      members.map((member, index) => ({
        member: member.id,
        event: event._id,
        date: new Date(),
        status: index === 0 ? ATTENDANCE_STATUS.ABSENT : ATTENDANCE_STATUS.PRESENT,
        district,
        unit,
      })),
    );

    await createUser({ email: 'charts.dadmin@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district });
    await createUser({ email: 'charts.uadmin@hps.test', role: ROLE_NAMES.UNIT_ADMIN, district, unit });
    await createUser({ email: 'charts.other@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district: otherDistrict });
    districtToken = await login('charts.dadmin@hps.test');
    unitToken = await login('charts.uadmin@hps.test');
    otherDistrictToken = await login('charts.other@hps.test');
  });

  const sum = (rows: Array<{ count?: number; total?: number }>, key: 'count' | 'total') =>
    rows.reduce((total, row) => total + Number(row[key] ?? 0), 0);

  for (const [label, token] of [
    ['district administrator', () => districtToken],
    ['unit administrator', () => unitToken],
  ] as const) {
    it(`fills the charts for a ${label}`, async () => {
      const response = await request(app).get('/api/reports/dashboard').set(bearer(token()));
      expect(response.status).toBe(200);
      const { charts } = response.body.data;
      expect(sum(charts.membersByUnit, 'count')).toBe(3);
      expect(sum(charts.monthlyGrowth, 'count')).toBe(3);
      expect(sum(charts.attendanceTrend, 'total')).toBe(3);
      expect(charts.eventParticipation).toEqual([
        expect.objectContaining({ title: 'Unit meeting', present: 2, total: 3 }),
      ]);
      // Two check-ins today (the absence does not count).
      expect(charts.activityCalendar).toEqual([
        { date: new Date().toISOString().slice(0, 10), count: 2 },
      ]);
    });
  }

  it('keeps another district’s charts empty of this data', async () => {
    const response = await request(app).get('/api/reports/dashboard').set(bearer(otherDistrictToken));
    expect(response.status).toBe(200);
    expect(sum(response.body.data.charts.attendanceTrend, 'total')).toBe(0);
    expect(response.body.data.charts.eventParticipation).toEqual([]);
  });
});
