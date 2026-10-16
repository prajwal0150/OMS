import type { PipelineStage } from 'mongoose';
import { BaseRepository } from '../../shared/BaseRepository';
import { ContentModel } from './content.model';
import type { ContentDocument } from './content.model';

const POPULATE = [
  { path: 'district', select: 'name code province' },
  { path: 'unit', select: 'name code location' },
  { path: 'community', select: 'name code targetGroup' },
  { path: 'committee', select: 'name level' },
  { path: 'event', select: 'title startDate type' },
  // The feed renders the attached files, so their metadata has to arrive with
  // the post instead of forcing a second request per card.
  { path: 'documents', select: 'title description category file date' },
  { path: 'author', select: 'firstName lastName email photo role' },
  { path: 'publishedBy', select: 'firstName lastName' },
];

export class ContentRepository extends BaseRepository<ContentDocument> {
  constructor() {
    super(ContentModel, {
      searchFields: ['title', 'summary', 'slug', 'tags'],
      allowedSortFields: ['publishedAt', 'createdAt', 'updatedAt', 'title', 'views', 'status'],
      defaultSort: 'publishedAt',
      populate: POPULATE,
    });
  }

  async findBySlug(slug: string): Promise<ContentDocument | null> {
    return this.findOne({ slug });
  }

  async slugExists(slug: string): Promise<boolean> {
    return this.exists({ slug });
  }

  async incrementViews(slug: string): Promise<void> {
    await ContentModel.updateOne({ slug }, { $inc: { views: 1 } }).exec();
  }

  async countByStatus(match: Record<string, unknown>) {
    const rows = await this.aggregate<{ _id: string; count: number }>([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    return rows.map((row) => ({ key: String(row._id), count: row.count }));
  }

  async countByType(match: Record<string, unknown>) {
    const rows = await this.aggregate<{ _id: string; count: number }>([
      { $match: match },
      { $group: { _id: '$contentType', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    return rows.map((row) => ({ key: String(row._id), label: String(row._id), count: row.count }));
  }

  async monthlyCounts(
    match: Record<string, unknown>,
    since: Date,
  ): Promise<Array<{ month: string; count: number }>> {
    const pipeline: PipelineStage[] = [
      { $match: { ...match, createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ];
    const rows = await this.aggregate<{ _id: string; count: number }>(pipeline);
    return rows.map((row) => ({ month: row._id, count: row.count }));
  }

  /** Gallery items across published content (public gallery page). */
  async galleryItems(
    match: Record<string, unknown>,
    limit = 60,
  ): Promise<Array<{ url: string; caption?: string; alt?: string; title: string; slug: string; createdAt: Date }>> {
    const rows = await this.aggregate<{
      url: string;
      caption?: string;
      alt?: string;
      title: string;
      slug: string;
      createdAt: Date;
    }>([
      { $match: { ...match, 'gallery.0': { $exists: true } } },
      { $sort: { publishedAt: -1, createdAt: -1 } },
      { $limit: limit },
      { $unwind: '$gallery' },
      {
        $project: {
          _id: 0,
          url: '$gallery.url',
          caption: '$gallery.caption',
          alt: '$gallery.alt',
          title: '$title',
          slug: '$slug',
          createdAt: '$createdAt',
        },
      },
    ]);
    return rows;
  }

  /** One row per video of matching content, newest first, paginated. */
  async videoItems(
    match: Record<string, unknown>,
    page: number,
    limit: number,
  ): Promise<{
    items: Array<{ _id: string; videoUrl: string; videoType?: string; thumbnail?: string; caption?: string; title: string; slug: string; publishedAt?: Date }>;
    total: number;
  }> {
    const [result] = await this.aggregate<{
      items: Array<{ _id: string; videoUrl: string; videoType?: string; thumbnail?: string; caption?: string; title: string; slug: string; publishedAt?: Date }>;
      total: Array<{ count: number }>;
    }>([
      { $match: { ...match, 'videos.0': { $exists: true } } },
      { $unwind: '$videos' },
      { $sort: { publishedAt: -1, createdAt: -1, 'videos._id': 1 } },
      {
        $facet: {
          items: [
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $project: {
                _id: '$videos._id',
                videoUrl: '$videos.videoUrl',
                videoType: '$videos.videoType',
                thumbnail: '$videos.thumbnail',
                caption: '$videos.caption',
                title: '$title',
                slug: '$slug',
                publishedAt: '$publishedAt',
              },
            },
          ],
          total: [{ $count: 'count' }],
        },
      },
    ]);
    return { items: result?.items ?? [], total: result?.total[0]?.count ?? 0 };
  }
}

export const contentRepository = new ContentRepository();
