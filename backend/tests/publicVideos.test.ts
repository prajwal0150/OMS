import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { CONTENT_STATUS, CONTENT_TYPE, VISIBILITY } from '../src/constants/enums';
import { ContentModel } from '../src/modules/content/content.model';
import type { ContentStatus, Visibility } from '../src/constants/enums';
import { app, createDistrict, seedFoundation } from './helpers';

describe('Public video stories', () => {
  beforeAll(async () => {
    await seedFoundation();
    const district = (await createDistrict('Sunsari', 'SUN')).id;
    const post = (title: string, status: ContentStatus, visibility: Visibility, videos: number) =>
      ContentModel.create({
        title,
        slug: title.toLowerCase().replace(/\s+/g, '-'),
        contentType: CONTENT_TYPE.NEWS,
        content: `<p>${title}</p>`,
        status,
        visibility,
        publishedAt: new Date(),
        district,
        videos: Array.from({ length: videos }, (_, index) => ({
          videoUrl: `https://www.youtube.com/watch?v=${title.replace(/\s+/g, '')}${index}`,
          caption: `${title} clip ${index}`,
        })),
      });
    await post('Public festival', CONTENT_STATUS.PUBLISHED, VISIBILITY.PUBLIC, 3);
    await post('Public rally', CONTENT_STATUS.PUBLISHED, VISIBILITY.PUBLIC, 2);
    await post('Members only meeting', CONTENT_STATUS.PUBLISHED, VISIBILITY.MEMBERS_ONLY, 1);
    await post('Draft clip', CONTENT_STATUS.DRAFT, VISIBILITY.PUBLIC, 1);
  });

  it('lists every video of published public content, one row per video', async () => {
    const response = await request(app).get('/api/content/public/videos?limit=12');
    expect(response.status).toBe(200);
    const titles = (response.body.data as Array<{ title: string }>).map((item) => item.title);
    expect(titles).toHaveLength(5);
    expect(new Set(titles)).toEqual(new Set(['Public festival', 'Public rally']));
    expect(response.body.meta.pagination.total).toBe(5);
  });

  it('paginates', async () => {
    const response = await request(app).get('/api/content/public/videos?page=2&limit=2');
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.meta.pagination).toMatchObject({ page: 2, totalPages: 3, hasNextPage: true });
  });
});
