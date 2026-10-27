import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  COMMITTEE_LEVEL,
  COMMITTEE_POSITION,
  DOCUMENT_CATEGORY,
  RECORD_STATUS,
  VISIBILITY,
} from '../src/constants/enums';
import type { Visibility } from '../src/constants/enums';
import { ROLE_NAMES } from '../src/constants/roles';
import { env } from '../src/config/env';
import { CommitteeModel } from '../src/modules/committees/committee.model';
import { DocumentFileModel } from '../src/modules/documents/document.model';
import {
  app,
  bearer,
  binaryParser,
  createDistrict,
  createMember,
  createUnit,
  createUser,
  login,
  seedFoundation,
} from './helpers';

const writtenFiles: string[] = [];

/** Writes a real file into the upload folder and records a document for it. */
const createDocument = async (options: {
  district: string;
  visibility: Visibility;
  unit?: string;
  committee?: string;
  withFile?: boolean;
}): Promise<{ id: string; key: string; body: string }> => {
  const key = `documents/test-${crypto.randomBytes(6).toString('hex')}.txt`;
  const body = `contents of ${key}`;
  if (options.withFile !== false) {
    const absolute = path.join(env.uploadDirAbsolute, key);
    await fs.mkdir(path.dirname(absolute), { recursive: true });
    await fs.writeFile(absolute, body);
    writtenFiles.push(absolute);
  }
  const document = await DocumentFileModel.create({
    title: `Document ${options.visibility}`,
    file: {
      url: `/uploads/${key}`,
      key,
      name: 'Minutes March.txt',
      type: 'text/plain',
      size: Buffer.byteLength(body),
      storageProvider: 'local',
    },
    category: DOCUMENT_CATEGORY.REPORTS,
    district: options.district,
    ...(options.unit ? { unit: options.unit } : {}),
    ...(options.committee ? { committee: options.committee } : {}),
    visibility: options.visibility,
    date: new Date(),
    tags: [],
  });
  return { id: String(document._id), key, body };
};

const fileOf = (id: string) => `/api/documents/${id}/file`;

/**
 * Documents are only reachable through GET /api/documents/:id/file, which
 * checks visibility and scope on every request. The static /uploads/documents
 * path is closed.
 */
describe('Authorized document downloads', () => {
  let districtA: string;
  let unitA: string;
  let unitB: string;

  let publicDoc: Awaited<ReturnType<typeof createDocument>>;
  let districtDoc: Awaited<ReturnType<typeof createDocument>>;
  let unitADoc: Awaited<ReturnType<typeof createDocument>>;
  let unitBDoc: Awaited<ReturnType<typeof createDocument>>;
  let committeeDoc: Awaited<ReturnType<typeof createDocument>>;
  let missingFileDoc: Awaited<ReturnType<typeof createDocument>>;

  let districtAdminToken: string;
  let otherDistrictAdminToken: string;
  let memberToken: string;

  beforeAll(async () => {
    await seedFoundation();
    districtA = (await createDistrict('Sunsari', 'SUN')).id;
    const districtB = (await createDistrict('Morang', 'MOR')).id;
    unitA = await createUnit(districtA, 'Itahari Unit', 'SUN-IT');
    unitB = await createUnit(districtA, 'Dharan Unit', 'SUN-DH');

    const member = await createMember({ district: districtA, unit: unitA });
    const committee = await CommitteeModel.create({
      name: 'Itahari Unit Committee',
      level: COMMITTEE_LEVEL.UNIT,
      district: districtA,
      unit: unitA,
      status: RECORD_STATUS.ACTIVE,
      positions: [{ position: COMMITTEE_POSITION.SECRETARY, member: member.id, active: true }],
    });

    publicDoc = await createDocument({ district: districtA, visibility: VISIBILITY.PUBLIC });
    districtDoc = await createDocument({ district: districtA, visibility: VISIBILITY.DISTRICT_ONLY });
    unitADoc = await createDocument({ district: districtA, unit: unitA, visibility: VISIBILITY.UNIT_ONLY });
    unitBDoc = await createDocument({ district: districtA, unit: unitB, visibility: VISIBILITY.UNIT_ONLY });
    committeeDoc = await createDocument({
      district: districtA,
      committee: String(committee._id),
      visibility: VISIBILITY.COMMITTEE_ONLY,
    });
    missingFileDoc = await createDocument({
      district: districtA,
      visibility: VISIBILITY.PUBLIC,
      withFile: false,
    });

    await createUser({ email: 'docs.dadmin@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district: districtA });
    await createUser({ email: 'docs.other@hps.test', role: ROLE_NAMES.DISTRICT_ADMIN, district: districtB });
    await createUser({
      email: 'docs.member@hps.test',
      role: ROLE_NAMES.MEMBER,
      district: districtA,
      unit: unitA,
      member: member.id,
    });
    districtAdminToken = await login('docs.dadmin@hps.test');
    otherDistrictAdminToken = await login('docs.other@hps.test');
    memberToken = await login('docs.member@hps.test');
  });

  afterAll(async () => {
    await Promise.all(writtenFiles.map((file) => fs.unlink(file).catch(() => undefined)));
  });

  it('closes the static /uploads/documents path', async () => {
    const response = await request(app).get(`/uploads/${publicDoc.key}`);
    expect(response.status).toBe(404);
  });

  it('serves public documents to anonymous visitors as an attachment and counts them', async () => {
    const response = await request(app)
      .get(fileOf(publicDoc.id))
      .buffer(true)
      .parse(binaryParser);
    expect(response.status).toBe(200);
    expect(response.headers['content-disposition']).toContain('attachment');
    expect(response.headers['content-disposition']).toContain('Minutes March.txt');
    expect(response.headers['cache-control']).toBe('no-store');
    expect((response.body as Buffer).toString()).toBe(publicDoc.body);

    const stored = await DocumentFileModel.findById(publicDoc.id).lean();
    expect(stored?.downloadCount).toBe(1);
  });

  it('asks anonymous visitors to sign in for a private document', async () => {
    const response = await request(app).get(fileOf(districtDoc.id));
    expect(response.status).toBe(401);
  });

  it('lets an administrator download documents inside their scope only', async () => {
    const own = await request(app).get(fileOf(districtDoc.id)).set(bearer(districtAdminToken));
    expect(own.status).toBe(200);

    const foreign = await request(app).get(fileOf(districtDoc.id)).set(bearer(otherDistrictAdminToken));
    expect(foreign.status).toBe(404);
  });

  it('applies the member visibility rules to downloads', async () => {
    for (const allowed of [districtDoc, unitADoc, committeeDoc]) {
      const response = await request(app).get(fileOf(allowed.id)).set(bearer(memberToken));
      expect(response.status, allowed.key).toBe(200);
    }
    const otherUnit = await request(app).get(fileOf(unitBDoc.id)).set(bearer(memberToken));
    expect(otherUnit.status).toBe(404);
  });

  it('lists the same documents in the member portal', async () => {
    const response = await request(app).get('/api/documents/mine').set(bearer(memberToken));
    expect(response.status).toBe(200);
    const ids = (response.body.data as Array<{ _id: string }>).map((item) => String(item._id));
    expect(ids).toEqual(
      expect.arrayContaining([publicDoc.id, districtDoc.id, unitADoc.id, committeeDoc.id]),
    );
    expect(ids).not.toContain(unitBDoc.id);
  });

  it('reports a missing file instead of failing', async () => {
    const response = await request(app).get(fileOf(missingFileDoc.id));
    expect(response.status).toBe(404);
  });
});
