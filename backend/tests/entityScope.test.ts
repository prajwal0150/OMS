import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { ROLE_NAMES } from '../src/constants/roles';
import { COMMITTEE_LEVEL, RECORD_STATUS } from '../src/constants/enums';
import { CommitteeModel } from '../src/modules/committees/committee.model';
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

const createCommittee = async (district: string, unit: string, name: string): Promise<string> => {
  const committee = await CommitteeModel.create({
    name,
    level: COMMITTEE_LEVEL.UNIT,
    district,
    unit,
    status: RECORD_STATUS.ACTIVE,
    positions: [],
  });
  return String(committee._id);
};

const ids = (body: { data: Array<{ _id: string }> }): string[] =>
  body.data.map((item) => String(item._id));

/**
 * A role scoped to one unit, community or committee must only see that one
 * record when it lists the entity itself. The scope filter names the field
 * (`unit`, `community`, `committee`) that *other* records use to point at the
 * entity; on the entity's own collection it has to become `_id`, otherwise
 * `strictQuery` drops it and the caller sees every sibling in the district.
 */
describe('Scope on the organizational entities themselves', () => {
  let unitA: string;
  let unitB: string;
  let communityA: string;
  let communityA2: string;
  let committeeA: string;
  let committeeB: string;

  let unitAdminToken: string;
  let coordinatorToken: string;
  let committeeMemberToken: string;
  let districtAdminToken: string;

  beforeAll(async () => {
    await seedFoundation();
    const district = (await createDistrict('Sunsari', 'SUN')).id;
    unitA = await createUnit(district, 'Itahari Unit', 'SUN-IT');
    unitB = await createUnit(district, 'Dharan Unit', 'SUN-DH');
    communityA = await createCommunity(district, 'IT-YOUTH', unitA);
    communityA2 = await createCommunity(district, 'IT-WOMEN', unitA);
    committeeA = await createCommittee(district, unitA, 'Itahari Unit Committee');
    committeeB = await createCommittee(district, unitB, 'Dharan Unit Committee');

    await createUser({ email: 'scope.dadmin@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district });
    await createUser({
      email: 'scope.uadmin@hps.test',
      role: ROLE_NAMES.UNIT_ADMIN,
      district,
      unit: unitA,
    });
    await createUser({
      email: 'scope.coordinator@hps.test',
      role: ROLE_NAMES.COMMUNITY_COORDINATOR,
      district,
      unit: unitA,
      community: communityA,
    });
    await createMember({ district, unit: unitA });
    await createMember({ district, unit: unitB });
    await createUser({
      email: 'scope.committee@hps.test',
      role: ROLE_NAMES.COMMITTEE_MEMBER,
      district,
      unit: unitA,
      committee: committeeA,
    });

    districtAdminToken = await login('scope.dadmin@hps.test');
    unitAdminToken = await login('scope.uadmin@hps.test');
    coordinatorToken = await login('scope.coordinator@hps.test');
    committeeMemberToken = await login('scope.committee@hps.test');
  });

  it('still shows a district administrator every unit and committee', async () => {
    const units = await request(app).get('/api/units').set(bearer(districtAdminToken));
    expect(units.status).toBe(200);
    expect(ids(units.body).sort()).toEqual([unitA, unitB].sort());

    const committees = await request(app).get('/api/committees').set(bearer(districtAdminToken));
    expect(committees.status).toBe(200);
    expect(ids(committees.body).sort()).toEqual([committeeA, committeeB].sort());
  });

  it('limits a unit administrator to their own unit', async () => {
    const list = await request(app).get('/api/units').set(bearer(unitAdminToken));
    expect(list.status).toBe(200);
    expect(ids(list.body)).toEqual([unitA]);

    const other = await request(app).get(`/api/units/${unitB}`).set(bearer(unitAdminToken));
    expect(other.status).toBe(404);
  });

  it('limits a community coordinator to their own community', async () => {
    const list = await request(app).get('/api/communities').set(bearer(coordinatorToken));
    expect(list.status).toBe(200);
    expect(ids(list.body)).toEqual([communityA]);

    const sibling = await request(app)
      .get(`/api/communities/${communityA2}`)
      .set(bearer(coordinatorToken));
    expect(sibling.status).toBe(404);
  });

  it('limits a committee member to their own committee', async () => {
    const list = await request(app).get('/api/committees').set(bearer(committeeMemberToken));
    expect(list.status).toBe(200);
    expect(ids(list.body)).toEqual([committeeA]);

    const own = await request(app)
      .get(`/api/committees/${committeeA}`)
      .set(bearer(committeeMemberToken));
    expect(own.status).toBe(200);

    const other = await request(app)
      .get(`/api/committees/${committeeB}`)
      .set(bearer(committeeMemberToken));
    expect(other.status).toBe(404);
  });

  it('limits a unit committee member to their unit when reading members and units', async () => {
    const units = await request(app).get('/api/units').set(bearer(committeeMemberToken));
    expect(ids(units.body)).toEqual([unitA]);

    const members = await request(app).get('/api/members').set(bearer(committeeMemberToken));
    expect(members.status).toBe(200);
    for (const member of members.body.data as Array<{ unit: unknown }>) {
      const unit = member.unit as { _id?: string } | string;
      expect(typeof unit === 'string' ? unit : unit?._id).toBe(unitA);
    }
  });

  it('counts only the committee member’s committee on their dashboard', async () => {
    const response = await request(app)
      .get('/api/reports/dashboard')
      .set(bearer(committeeMemberToken));
    expect(response.status).toBe(200);
    expect(response.body.data.totals.committees).toBe(1);
  });
});
