import mongoose from 'mongoose';
import type { QueryFilter, Model, PipelineStage, PopulateOptions, SortOrder } from 'mongoose';
import type { AuthUser } from '../types/auth';
import type { PaginationMeta } from '../types/api';
import { ApiError } from '../utils/ApiError';
import { buildPaginationMeta, parsePagination } from '../utils/pagination';
import { escapeRegex } from '../utils/strings';
import { buildScopeFilter } from './scope';

export interface BaseRepositoryOptions {
  searchFields?: string[];
  allowedSortFields?: string[];
  defaultSort?: string;
  defaultLimit?: number;
  populate?: string | PopulateOptions | (string | PopulateOptions)[];
}

export interface ListOptions {
  page: number;
  limit: number;
  skip: number;
  sort: Record<string, SortOrder>;
}

export interface ListResult<TDocument> {
  items: TDocument[];
  meta: PaginationMeta;
}

type QueryLike = Record<string, unknown>;

/**
 * Small reusable repository base class.
 * Module repositories extend it and add their own project specific queries.
 * Organizational scope is applied here so it can never be bypassed by a module.
 */
export class BaseRepository<TDocument extends mongoose.Document> {
  constructor(
    protected readonly model: Model<TDocument>,
    protected readonly options: BaseRepositoryOptions = {},
  ) {}

  get searchableFields(): string[] {
    return this.options.searchFields ?? [];
  }


  private getPopulateOptions(): any {
    return (this.options.populate ?? []) as any;
  }

  /**
   * Lean documents do not expose the `id` virtual, so it is re-attached here.
   * Without it, code that reads `document.id` silently receives `undefined`
   * (which used to update the wrong record or the first record in a collection).
   */
  private withId<TDocumentLike extends { _id?: unknown }>(
    document: TDocumentLike | null,
  ): TDocumentLike | null {
    if (!document) return null;
    return {
      ...(document as Record<string, unknown>),
      id: String(document._id),
    } as unknown as TDocumentLike;
  }

  buildSearchFilter(search?: string): QueryFilter<TDocument> {
    if (!search || search.trim().length === 0 || this.searchableFields.length === 0) {
      return {};
    }
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    return {
      $or: this.searchableFields.map((field) => ({ [field]: pattern })),
    } as QueryFilter<TDocument>;
  }

  /**
   * Adapts a scope filter to this collection. `buildScopeFilter` speaks in the
   * vocabulary of scoped records (`district`, `unit`, `committee`...), but a
   * collection that *is* one of those entities identifies itself by `_id`
   * instead. Such repositories override this; the default leaves it untouched.
   */
  protected translateScope(filter: QueryLike): QueryLike {
    return filter;
  }

  /** Merges caller filters, search terms and the caller's organizational scope. */
  buildFilter(
    user: AuthUser | null | undefined,
    filter: QueryLike = {},
    options: { search?: string; scopeOverrides?: QueryLike } = {},
  ): QueryFilter<TDocument> {
    const scopeFilter = this.translateScope(buildScopeFilter(user, options.scopeOverrides ?? {}));
    const searchFilter = this.buildSearchFilter(options.search);
    const conditions: QueryLike[] = [scopeFilter, searchFilter, this.translateScope(filter)].filter(
      (condition) => Object.keys(condition).length > 0,
    );
    if (conditions.length === 0) return {};
    if (conditions.length === 1) return conditions[0] as QueryFilter<TDocument>;
    return { $and: conditions } as QueryFilter<TDocument>;
  }

  parseListQuery(query: QueryLike = {}): ListOptions {
    return parsePagination(query, {
      allowedSortFields: this.options.allowedSortFields,
      defaultSort: this.options.defaultSort ?? 'createdAt',
      ...(this.options.defaultLimit ? { defaultLimit: this.options.defaultLimit } : {}),
    });
  }

  async list(
    user: AuthUser | null | undefined,
    query: QueryLike = {},
    filter: QueryLike = {},
  ): Promise<ListResult<TDocument>> {
    const { page, limit, skip, sort } = this.parseListQuery(query);
    const search = typeof query.search === 'string' ? query.search : undefined;
    const finalFilter = this.buildFilter(user, filter, search ? { search } : {});

    const [items, total] = await Promise.all([
      this.model
        .find(finalFilter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate(this.getPopulateOptions())
        .lean<TDocument[]>()
        .exec(),
      this.model.countDocuments(finalFilter).exec(),
    ]);

    return {
      items: items.map((item) => this.withId(item) as TDocument),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async findById(id: string): Promise<TDocument | null> {
    if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid identifier');
    const document = await this.model
      .findById(id)
      .populate(this.getPopulateOptions())
      .lean<TDocument>()
      .exec();
    return this.withId(document);
  }

  async findOne(filter: QueryLike): Promise<TDocument | null> {
    const document = await this.model
      .findOne(filter as QueryFilter<TDocument>)
      .populate(this.getPopulateOptions())
      .lean<TDocument>()
      .exec();
    return this.withId(document);
  }

  async exists(filter: QueryLike): Promise<boolean> {
    const found = await this.model.exists(filter as QueryFilter<TDocument>).exec();
    return Boolean(found);
  }

  /** Finds a document and guarantees it lives inside the caller's scope. */
  async findByIdScoped(id: string, user: AuthUser, entityLabel = 'Record'): Promise<TDocument> {
    if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid identifier');
    const scopeFilter = this.translateScope(buildScopeFilter(user));
    const conditions: QueryLike[] = [{ _id: id }, scopeFilter].filter(
      (condition) => Object.keys(condition).length > 0,
    );
    const document = await this.model
      .findOne({ $and: conditions } as QueryFilter<TDocument>)
      .populate(this.getPopulateOptions())
      .lean<TDocument>()
      .exec();

    if (!document) {
      throw ApiError.notFound(
        `${entityLabel} not found or outside your assigned organizational scope`,
      );
    }
    return this.withId(document) as TDocument;
  }

  async create(data: QueryLike): Promise<TDocument> {
    // Callers pass validated payloads; Mongoose 9 types `create()` input as
    // Partial<RawDocType>, which a generic repository cannot know statically.
    const created = await this.model.create(data as Partial<TDocument>);
    return (created as unknown as { toObject(): TDocument }).toObject();
  }

  async insertMany(documents: QueryLike[]): Promise<TDocument[]> {
    const created = await this.model.insertMany(documents);
    return created as unknown as TDocument[];
  }

  async updateById(id: string, data: QueryLike): Promise<TDocument | null> {
    if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid identifier');
    const document = await this.model
      .findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true })
      .populate(this.getPopulateOptions())
      .lean<TDocument>()
      .exec();
    return this.withId(document);
  }

  /** Scoped update — the caller may only touch documents inside their scope. */
  async updateScoped(
    id: string,
    user: AuthUser,
    data: QueryLike,
    entityLabel = 'Record',
  ): Promise<TDocument | null> {
    await this.findByIdScoped(id, user, entityLabel);
    return this.updateById(id, data);
  }

  async deleteById(id: string): Promise<boolean> {
    if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid identifier');
    const result = await this.model.findByIdAndDelete(id).exec();
    return Boolean(result);
  }

  async deleteScoped(id: string, user: AuthUser, entityLabel = 'Record'): Promise<boolean> {
    await this.findByIdScoped(id, user, entityLabel);
    return this.deleteById(id);
  }

  async count(user: AuthUser | null | undefined, filter: QueryLike = {}): Promise<number> {
    return this.model.countDocuments(this.buildFilter(user, filter)).exec();
  }

  /**
   * Runs an aggregation. A leading `$match` is cast to the schema first, the
   * way find() casts its filter: aggregation passes values through verbatim,
   * so the string ids in scope filters (`{ district: "<id>" }`) never matched
   * an ObjectId and every scoped dashboard series came back empty. Only the
   * first stage is cast - later `$match` stages see computed fields.
   */
  async aggregate<R>(pipeline: PipelineStage[]): Promise<R[]> {
    const [first, ...rest] = pipeline;
    const stages =
      first && '$match' in first
        ? [{ $match: this.castMatch(first.$match as Record<string, unknown>) } as PipelineStage, ...rest]
        : pipeline;
    return this.model.aggregate<R>(stages).exec();
  }

  /** Casts a filter to this model's schema types (ObjectIds, dates, enums). */
  protected castMatch(match: Record<string, unknown>): Record<string, unknown> {
    try {
      return this.model.find().cast(this.model, match) as Record<string, unknown>;
    } catch {
      // An uncastable value can only fail to match; keep the original filter.
      return match;
    }
  }

  /** Paginated aggregate, used by the reporting services. */
  async aggregatePaginated<R>(
    pipeline: PipelineStage[],
    page: number,
    limit: number,
  ): Promise<{ items: R[]; meta: PaginationMeta }> {
    const results = await this.aggregate<{ items: R[]; count: Array<{ total: number }> }>([
      ...pipeline,
      {
        $facet: {
          items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          count: [{ $count: 'total' }],
        },
      } as unknown as PipelineStage,
    ]);

    const bucket = results[0] ?? { items: [], count: [] };
    const total = bucket.count?.[0]?.total ?? 0;
    return { items: bucket.items ?? [], meta: buildPaginationMeta(total, page, limit) };
  }
}

