import { DOCUMENT_CATEGORY, VISIBILITY } from '../../constants/enums';
import { ApiError } from '../../utils/ApiError';
import { ScopedCrudService } from '../../shared/ScopedCrudService';
import { buildDateRange, combineFilters, readEnum } from '../../shared/queryFilters';
import { getStorageProvider } from '../../services/storage';
import type { AuthUser } from '../../types/auth';
import { documentRepository } from './document.repository';
import type { DocumentFileDocument } from './document.model';
import type { StoredFile } from '../../services/storage/StorageProvider';
import type { Readable } from 'node:stream';
import { PERMISSIONS } from '../../constants/permissions';
import { resolveMemberAudience, visibilityConditions } from '../members/memberAudience';

export interface DocumentDownload {
  stream: Readable;
  name: string;
  type: string;
  size: number;
}

export interface DocumentMetadata {
  title?: string;
  description?: string;
  category?: string;
  visibility?: string;
  unit?: string;
  community?: string;
  committee?: string;
  event?: string;
  tags?: string[];
  date?: string;
}

export class DocumentService extends ScopedCrudService<DocumentFileDocument> {
  constructor() {
    super({
      entityLabel: 'Document',
      auditEntity: 'Document',
      repository: documentRepository,
      buildListFilter: (query) =>
        combineFilters(
          readEnum(query.category, Object.values(DOCUMENT_CATEGORY))
            ? { category: query.category }
            : {},
          readEnum(query.visibility, Object.values(VISIBILITY))
            ? { visibility: query.visibility }
            : {},
          typeof query.unit === 'string' && query.unit ? { unit: query.unit } : {},
          typeof query.community === 'string' && query.community
            ? { community: query.community }
            : {},
          typeof query.event === 'string' && query.event ? { event: query.event } : {},
          Object.keys(buildDateRange(query.from, query.to, { endOfDay: true })).length > 0
            ? { date: buildDateRange(query.from, query.to, { endOfDay: true }) }
            : {},
        ) as Record<string, unknown>,
    });
  }

  /** Uploads a document and stores its metadata (single file per document). */
  async uploadDocument(
    user: AuthUser,
    file: StoredFile | undefined,
    metadata: DocumentMetadata,
  ): Promise<DocumentFileDocument> {
    if (!file) throw ApiError.badRequest('No file uploaded');
    if (!metadata.title) throw ApiError.badRequest('A document title is required');

    const category =
      (readEnum(metadata.category, Object.values(DOCUMENT_CATEGORY)) as
        | (typeof DOCUMENT_CATEGORY)[keyof typeof DOCUMENT_CATEGORY]
        | undefined) ?? DOCUMENT_CATEGORY.OFFICIAL_DOCUMENTS;
    const visibility =
      (readEnum(metadata.visibility, Object.values(VISIBILITY)) as
        | (typeof VISIBILITY)[keyof typeof VISIBILITY]
        | undefined) ?? VISIBILITY.MEMBERS_ONLY;

    const payload = {
      title: metadata.title,
      description: metadata.description,
      category,
      visibility,
      unit: metadata.unit,
      community: metadata.community,
      committee: metadata.committee,
      event: metadata.event,
      tags: metadata.tags ?? [],
      date: metadata.date ? new Date(metadata.date) : new Date(),
      uploadedBy: user.id,
      district: user.district ?? undefined,
      file: {
        url: file.url,
        key: file.key,
        name: file.originalName,
        type: file.mimeType,
        size: file.size,
        storageProvider: file.storageProvider,
      },
    };

    return documentRepository.create(payload);
  }

  async removeDocument(user: AuthUser, id: string): Promise<void> {
    const document = await documentRepository.findByIdScoped(id, user, 'Document');
    await getStorageProvider()
      .remove(document.file.key)
      .catch(() => undefined);
    await documentRepository.deleteById(id);
  }

  /** Public documents (visibility PUBLIC only). */
  async listPublic(query: Record<string, unknown>) {
    const filter: Record<string, unknown> = { visibility: VISIBILITY.PUBLIC };
    const category = readEnum(query.category, Object.values(DOCUMENT_CATEGORY));
    if (category) filter.category = category;
    return documentRepository.list(null, query, filter);
  }

  /**
   * The visibility rules for a member account, as a Mongo `$or`: public and
   * members-only documents, plus district / unit / community / committee
   * documents of the member's own assignments.
   */
  private async memberVisibilityFilter(user: AuthUser): Promise<Record<string, unknown>> {
    const audience = await resolveMemberAudience(user);
    return { $or: visibilityConditions(audience, VISIBILITY) };
  }

  /**
   * Documents a signed in member may access, honouring visibility rules.
   *
   * The visibility filter is the whole restriction. The caller's organizational
   * scope is not applied on top: for a member that scope is `{ _id: <member> }`
   * - a member id, which no document has - so it used to empty the list.
   */
  async listForMember(user: AuthUser, query: Record<string, unknown>) {
    const filter = await this.memberVisibilityFilter(user);
    return documentRepository.list(null, query, filter);
  }

  /**
   * Resolves a document the caller may download, or throws.
   *
   * - Public documents: anyone, signed in or not.
   * - Staff holding `document.view`: documents inside their organizational scope.
   * - Member accounts: the member visibility rules above.
   *
   * Anything else answers 404 rather than 403 so the endpoint does not reveal
   * which ids exist. An anonymous request for a private document answers 401,
   * which lets the web client refresh an expired token and retry.
   */
  async resolveDownload(user: AuthUser | undefined, id: string): Promise<DocumentFileDocument> {
    const document = await documentRepository.findById(id);
    if (!document) throw ApiError.notFound('Document not found');
    if (document.visibility === VISIBILITY.PUBLIC) return document;
    if (!user) throw ApiError.unauthorized('Sign in to download this document');

    if (user.permissions.includes(PERMISSIONS.DOCUMENT_VIEW)) {
      const inScope = await documentRepository.count(user, { _id: document._id });
      if (inScope > 0) return document;
    }
    if (user.member) {
      const allowed = await documentRepository.count(null, {
        $and: [{ _id: document._id }, await this.memberVisibilityFilter(user)],
      });
      if (allowed > 0) return document;
    }
    throw ApiError.notFound('Document not found');
  }

  /** Opens an authorized document for streaming and counts the download. */
  async openForDownload(user: AuthUser | undefined, id: string): Promise<DocumentDownload> {
    const document = await this.resolveDownload(user, id);
    const stream = await getStorageProvider().open(document.file.key);
    if (!stream) throw ApiError.notFound('The file for this document is no longer available');
    await documentRepository.incrementDownloads(id);
    return {
      stream,
      name: document.file.name,
      type: document.file.type,
      size: document.file.size,
    };
  }

  async registerDownload(id: string): Promise<void> {
    await documentRepository.incrementDownloads(id);
  }

  async categoryStats(user: AuthUser) {
    const match = documentRepository.buildFilter(user, {});
    return documentRepository.categoryBreakdown(match as Record<string, unknown>);
  }
}

export const documentService = new DocumentService();
