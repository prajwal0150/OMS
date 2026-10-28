import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  ATTENDANCE_STATUS,
  COMMITTEE_LEVEL,
  COMMITTEE_POSITION,
  CONTENT_STATUS,
  CONTENT_TYPE,
  EVENT_LEVEL,
  EVENT_STATUS,
  EVENT_TYPE,
  RECORD_STATUS,
  TARGET_TYPE,
  VISIBILITY,
} from '../src/constants/enums';
import { ROLE_NAMES } from '../src/constants/roles';
import { AnnouncementModel } from '../src/modules/announcements/announcement.model';
import { AttendanceModel } from '../src/modules/attendance/attendance.model';
import { CommitteeModel } from '../src/modules/committees/committee.model';
import { ContentModel } from '../src/modules/content/content.model';
import { EventModel } from '../src/modules/events/event.model';
import {
  app,
  bearer,
  createCommunity,
  createDistrict,
  createMember,
  createUnit,
  createUser,
  login,
  seedFoundation,
} from './helpers';

const titles = (body: { data: Array<{ title?: string; name?: string }> }): string[] =>
  body.data.map((item) => String(item.title ?? item.name));

/**
 * Every member portal list must return what is addressed to the member - and
 * nothing addressed elsewhere. The member's own organizational scope
 * (`{ _id: <member id> }`) must not be applied to these other collections.
 */
describe('Member portal lists', () => {
  let token: string;

  beforeAll(async () => {
    await seedFoundation();
    const district = (await createDistrict('Sunsari', 'SUN')).id;
    const unit = await createUnit(district, 'Itahari Unit', 'SUN-IT');
    const otherUnit = await createUnit(district, 'Dharan Unit', 'SUN-DH');
    const community = await createCommunity(district, 'IT-YOUTH', unit);
    const member = await createMember({ district, unit, communities: [community] });
    const outsider = await createMember({ district, unit: otherUnit });
    const committee = await CommitteeModel.create({
      name: 'Itahari Unit Committee',
      level: COMMITTEE_LEVEL.UNIT,
      district,
      unit,
      status: RECORD_STATUS.ACTIVE,
      positions: [{ position: COMMITTEE_POSITION.TREASURER, member: member.id, active: true }],
    });

    const announce = (title: string, extra: Record<string, unknown>) =>
      AnnouncementModel.create({ title, content: title, district, status: RECORD_STATUS.ACTIVE, ...extra });
    await announce('District notice', { targetType: TARGET_TYPE.DISTRICT });
    await announce('Unit notice', { targetType: TARGET_TYPE.UNIT, unit });
    await announce('Community notice', { targetType: TARGET_TYPE.COMMUNITY, unit, community });
    await announce('Committee notice', { targetType: TARGET_TYPE.COMMITTEE, unit, committee: committee._id });
    await announce('Personal notice', { targetType: TARGET_TYPE.SELECTED_MEMBERS, selectedMembers: [member.id] });
    await announce('Other unit notice', { targetType: TARGET_TYPE.UNIT, unit: otherUnit });
    await announce('Someone else notice', { targetType: TARGET_TYPE.SELECTED_MEMBERS, selectedMembers: [outsider.id] });

    const event = (title: string, extra: Record<string, unknown>) =>
      EventModel.create({
        title,
        type: EVENT_TYPE.MEETING,
        startDate: new Date(),
        status: EVENT_STATUS.SCHEDULED,
        district,
        ...extra,
      });
    const unitEvent = await event('Unit meeting', { level: EVENT_LEVEL.UNIT, unit });
    await event('District assembly', { level: EVENT_LEVEL.DISTRICT });
    await event('Other unit meeting', { level: EVENT_LEVEL.UNIT, unit: otherUnit });

    const content = (title: string, extra: Record<string, unknown>) =>
      ContentModel.create({
        title,
        slug: title.toLowerCase().replace(/\s+/g, '-'),
        contentType: CONTENT_TYPE.NEWS,
        content: `<p>${title}</p>`,
        status: CONTENT_STATUS.PUBLISHED,
        publishedAt: new Date(),
        district,
        ...extra,
      });
    await content('Unit story', { visibility: VISIBILITY.UNIT_ONLY, unit });
    await content('Other unit story', { visibility: VISIBILITY.UNIT_ONLY, unit: otherUnit });

    await AttendanceModel.create({
      member: member.id,
      event: unitEvent._id,
      date: new Date(),
      status: ATTENDANCE_STATUS.PRESENT,
      district,
      unit,
    });

    await createUser({
      email: 'portal.member@hps.test',
      role: ROLE_NAMES.MEMBER,
      district,
      unit,
      member: member.id,
    });
    token = await login('portal.member@hps.test');
  });

  it('lists the announcements addressed to the member', async () => {
    const response = await request(app).get('/api/announcements/mine').set(bearer(token));
    expect(response.status).toBe(200);
    const seen = titles(response.body);
    expect(seen).toEqual(
      expect.arrayContaining([
        'District notice',
        'Unit notice',
        'Community notice',
        'Committee notice',
        'Personal notice',
      ]),
    );
    expect(seen).not.toContain('Other unit notice');
    expect(seen).not.toContain('Someone else notice');
  });

  it('lists the member’s events', async () => {
    const response = await request(app).get('/api/events/mine').set(bearer(token));
    expect(response.status).toBe(200);
    const seen = titles(response.body);
    expect(seen).toEqual(expect.arrayContaining(['Unit meeting', 'District assembly']));
    expect(seen).not.toContain('Other unit meeting');
  });

  it('lists the content the member may read', async () => {
    const response = await request(app).get('/api/content/mine').set(bearer(token));
    expect(response.status).toBe(200);
    const seen = titles(response.body);
    expect(seen).toContain('Unit story');
    expect(seen).not.toContain('Other unit story');
  });

  it('lists the member’s attendance', async () => {
    const response = await request(app).get('/api/attendance/mine').set(bearer(token));
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
  });

  it('lists the member’s committees', async () => {
    const response = await request(app).get('/api/committees/mine').set(bearer(token));
    expect(response.status).toBe(200);
    expect(titles(response.body)).toEqual(['Itahari Unit Committee']);
  });
});
