import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  ACCOUNT_STATUS,
  COMMITTEE_LEVEL,
  COMMITTEE_POSITION,
  EVENT_LEVEL,
  EVENT_STATUS,
  EVENT_TYPE,
  MEMBER_STATUS,
  MEMBERSHIP_TYPE,
  RECORD_STATUS,
  TARGET_TYPE,
} from '../src/constants/enums';
import { ROLE_NAMES } from '../src/constants/roles';
import { AnnouncementModel } from '../src/modules/announcements/announcement.model';
import { announcementService } from '../src/modules/announcements/announcement.service';
import { CommitteeModel } from '../src/modules/committees/committee.model';
import { MemberModel } from '../src/modules/members/member.model';
import { NotificationModel } from '../src/modules/notifications/notification.model';
import { notificationService } from '../src/modules/notifications/notification.service';
import { UserModel } from '../src/modules/users/user.model';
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

/** Ids of the accounts that received a notification about an entity. */
const recipientsOf = async (entityId: string): Promise<string[]> => {
  const rows = await NotificationModel.find({ entityId }).select('recipient').lean();
  return rows.map((row) => String(row.recipient)).sort();
};

const sorted = (...ids: string[]) => [...ids].sort();

/**
 * Notifications reach exactly the people a record is addressed to: no wider
 * (a committee notice used to reach the whole district, and contact messages
 * every account), no narrower (recipients used to be capped at 200).
 */
describe('Notification targeting', () => {
  let district: string;
  let unitA: string;
  let unitB: string;
  let committee: string;

  let superAdmin: string;
  let districtAdmin: string;
  let unitAdminA: string;
  let youthMemberUser: string;
  let unitMemberUser: string;
  let otherUnitMemberUser: string;
  let youthMemberId: string;

  let districtAdminToken: string;
  let youthMemberToken: string;
  let unitMemberToken: string;

  beforeAll(async () => {
    await seedFoundation();
    district = (await createDistrict('Sunsari', 'SUN')).id;
    unitA = await createUnit(district, 'Itahari Unit', 'SUN-IT');
    unitB = await createUnit(district, 'Dharan Unit', 'SUN-DH');
    const youth = await createCommunity(district, 'IT-YOUTH', unitA);

    const youthMember = await createMember({ district, unit: unitA, communities: [youth] });
    const unitMember = await createMember({ district, unit: unitA });
    const otherUnitMember = await createMember({ district, unit: unitB });
    youthMemberId = youthMember.id;
    committee = String(
      (
        await CommitteeModel.create({
          name: 'Itahari Unit Committee',
          level: COMMITTEE_LEVEL.UNIT,
          district,
          unit: unitA,
          status: RECORD_STATUS.ACTIVE,
          positions: [{ position: COMMITTEE_POSITION.SECRETARY, member: unitMember.id, active: true }],
        })
      )._id,
    );

    superAdmin = await createUser({ email: 'n.super@hps.test', role: ROLE_NAMES.SUPER_ADMIN });
    districtAdmin = await createUser({ email: 'n.dadmin@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district });
    unitAdminA = await createUser({ email: 'n.uadmin@hps.test', role: ROLE_NAMES.UNIT_ADMIN, district, unit: unitA });
    youthMemberUser = await createUser({
      email: 'n.youth@hps.test',
      role: ROLE_NAMES.MEMBER,
      district,
      unit: unitA,
      member: youthMember.id,
    });
    unitMemberUser = await createUser({
      email: 'n.unit@hps.test',
      role: ROLE_NAMES.MEMBER,
      district,
      unit: unitA,
      member: unitMember.id,
    });
    otherUnitMemberUser = await createUser({
      email: 'n.other@hps.test',
      role: ROLE_NAMES.MEMBER,
      district,
      unit: unitB,
      member: otherUnitMember.id,
    });

    districtAdminToken = await login('n.dadmin@hps.test');
    youthMemberToken = await login('n.youth@hps.test');
    unitMemberToken = await login('n.unit@hps.test');

    // Context for the per-audience tests below.
    void youth;
  });

  const announce = async (body: Record<string, unknown>): Promise<string> => {
    const response = await request(app)
      .post('/api/announcements')
      .set(bearer(districtAdminToken))
      .send({ title: 'Notice for testing', content: 'Body text', ...body });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    return String(response.body.data._id);
  };

  it('notifies only the selected members of a selected-member notice', async () => {
    const id = await announce({ targetType: TARGET_TYPE.SELECTED_MEMBERS, selectedMembers: [youthMemberId] });
    expect(await recipientsOf(id)).toEqual([youthMemberUser]);
  });

  it('notifies only the position holders and committee staff of a committee notice', async () => {
    const id = await announce({ targetType: TARGET_TYPE.COMMITTEE, unit: unitA, committee });
    expect(await recipientsOf(id)).toEqual([unitMemberUser]);
  });

  it('notifies a unit notice to that unit’s members and unit staff only', async () => {
    const id = await announce({ targetType: TARGET_TYPE.UNIT, unit: unitA });
    expect(await recipientsOf(id)).toEqual(sorted(youthMemberUser, unitMemberUser, unitAdminA));
  });

  it('notifies a district notice to everyone assigned to the district', async () => {
    const id = await announce({ targetType: TARGET_TYPE.DISTRICT });
    const recipients = await recipientsOf(id);
    expect(recipients).toEqual(
      sorted(districtAdmin, unitAdminA, youthMemberUser, unitMemberUser, otherUnitMemberUser),
    );
    expect(recipients).not.toContain(superAdmin);
  });

  it('holds a future-dated notice until its publish date, then notifies once', async () => {
    const id = await announce({
      targetType: TARGET_TYPE.UNIT,
      unit: unitA,
      publishDate: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });
    expect(await recipientsOf(id)).toEqual([]);

    // Not visible in the portal before its date either.
    const early = await request(app).get('/api/announcements/mine').set(bearer(unitMemberToken));
    expect((early.body.data as Array<{ _id: string }>).map((item) => String(item._id))).not.toContain(id);

    await AnnouncementModel.updateOne({ _id: id }, { publishDate: new Date(Date.now() - 1000) });
    await announcementService.dispatchDueNotifications();
    await announcementService.dispatchDueNotifications();
    expect(await recipientsOf(id)).toEqual(sorted(youthMemberUser, unitMemberUser, unitAdminA));
  });

  it('sends contact messages only to accounts that can read the inbox', async () => {
    const response = await request(app).post('/api/contact-messages').send({
      name: 'Visitor',
      email: 'visitor@example.com',
      subject: 'Question',
      message: 'How do I join the youth community?',
    });
    expect(response.status).toBe(201);
    // The inbox notice is sent after the visitor's response, without blocking it.
    await vi.waitFor(async () => {
      const rows = await NotificationModel.find({ type: 'CONTACT_MESSAGE' }).select('recipient').lean();
      expect(rows.map((row) => String(row.recipient))).toEqual([superAdmin]);
    });
  });

  it('notifies the audience when an event is scheduled', async () => {
    const response = await request(app)
      .post('/api/events')
      .set(bearer(districtAdminToken))
      .send({
        title: 'Unit gathering',
        type: EVENT_TYPE.MEETING,
        level: EVENT_LEVEL.UNIT,
        unit: unitA,
        startDate: new Date(Date.now() + 86_400_000).toISOString(),
        status: EVENT_STATUS.SCHEDULED,
      });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect(await recipientsOf(String(response.body.data._id))).toEqual(
      sorted(youthMemberUser, unitMemberUser, unitAdminA),
    );
  });

  it('does not cap large audiences', async () => {
    const bulkDistrict = (await createDistrict('Bulk', 'BLK')).id;
    const members = await MemberModel.insertMany(
      Array.from({ length: 230 }, (_, index) => ({
        memberId: `BULK-${String(index).padStart(5, '0')}`,
        firstName: 'Bulk',
        lastName: String(index),
        district: bulkDistrict,
        membershipType: MEMBERSHIP_TYPE.REGULAR,
        status: MEMBER_STATUS.ACTIVE,
        joinedDate: new Date(),
      })),
    );
    await UserModel.insertMany(
      members.map((member, index) => ({
        firstName: 'Bulk',
        lastName: String(index),
        email: `bulk.${index}@hps.test`,
        passwordHash: 'not-a-real-hash',
        role: ROLE_NAMES.MEMBER,
        district: bulkDistrict,
        member: member._id,
        status: ACCOUNT_STATUS.ACTIVE,
      })),
    );
    const sent = await notificationService.notifyAudience(
      { district: bulkDistrict },
      { type: 'SYSTEM', title: 'Bulk test', entityId: 'bulk-test' },
    );
    expect(sent).toBe(230);
  });

  it('refuses to delete another account’s notification', async () => {
    const own = await NotificationModel.findOne({ recipient: unitMemberUser }).lean();
    expect(own).toBeTruthy();

    const attempt = await request(app)
      .delete(`/api/notifications/${String(own?._id)}`)
      .set(bearer(youthMemberToken));
    expect(attempt.status).toBe(404);
    expect(await NotificationModel.exists({ _id: own?._id })).toBeTruthy();

    const allowed = await request(app)
      .delete(`/api/notifications/${String(own?._id)}`)
      .set(bearer(unitMemberToken));
    expect(allowed.status).toBe(200);
  });
});

describe('Realtime notification stream', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('requires a signed-in account', async () => {
    const response = await fetch(`${baseUrl}/api/notifications/stream`);
    expect(response.status).toBe(401);
  });

  it('pushes the caller’s new notifications, and only theirs', async () => {
    const token = await login('n.youth@hps.test');
    const me = String((await UserModel.findOne({ email: 'n.youth@hps.test' }).lean())?._id);
    const someoneElse = String((await UserModel.findOne({ email: 'n.unit@hps.test' }).lean())?._id);

    const controller = new AbortController();
    const response = await fetch(`${baseUrl}/api/notifications/stream`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let received = '';
    const readUntil = async (marker: string) => {
      while (!received.includes(marker)) {
        const { value, done } = await reader.read();
        if (done) break;
        received += decoder.decode(value, { stream: true });
      }
    };

    await readUntil('event: ready');
    await notificationService.notifyUsers([someoneElse], { type: 'SYSTEM', title: 'Not for you' });
    await notificationService.notifyUsers([me], { type: 'SYSTEM', title: 'Live hello' });
    await readUntil('Live hello');
    controller.abort();

    expect(received).toContain('event: notification');
    expect(received).toContain('Live hello');
    expect(received).not.toContain('Not for you');
  });
});
