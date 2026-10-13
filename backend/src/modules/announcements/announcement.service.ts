import { resolveMemberAudience } from '../members/memberAudience';
import { NOTIFICATION_TYPE, RECORD_STATUS, TARGET_TYPE } from '../../constants/enums';
import { ApiError } from '../../utils/ApiError';
import { sanitizeRichText, stripHtml, truncate, refId } from '../../utils/strings';
import { ScopedCrudService } from '../../shared/ScopedCrudService';
import { assertParentsInDistrict } from '../../shared/parentScope';
import { buildDateRange, combineFilters, readEnum } from '../../shared/queryFilters';
import type { AuthUser } from '../../types/auth';
import { announcementRepository } from './announcement.repository';
import type { AnnouncementDocument } from './announcement.model';
import { memberRepository } from '../members/member.repository';
import { notificationService, type NotificationAudience } from '../notifications/notification.service';

interface AudienceRefs {
  unit?: string;
  community?: string;
  committee?: string;
}

/**
 * Validates the audience a notice is addressed to. Runs on create *and* update
 * so an edit can never leave a unit notice without a unit.
 */
const resolveAudience = async (
  districtId: string | undefined,
  targetType: string,
  refs: AudienceRefs,
): Promise<void> => {
  if (targetType === TARGET_TYPE.DISTRICT && !districtId) {
    throw ApiError.badRequest('A district is required for a district announcement');
  }
  if (targetType === TARGET_TYPE.UNIT && !refs.unit) {
    throw ApiError.badRequest('A unit is required for a unit announcement');
  }
  if (targetType === TARGET_TYPE.COMMUNITY && !refs.community) {
    throw ApiError.badRequest('A community is required for a community announcement');
  }
  if (targetType === TARGET_TYPE.COMMITTEE && !refs.committee) {
    throw ApiError.badRequest('A committee is required for a committee announcement');
  }
  await assertParentsInDistrict(districtId, refs);
};

export class AnnouncementService extends ScopedCrudService<AnnouncementDocument> {
  constructor() {
    super({
      entityLabel: 'Announcement',
      auditEntity: 'Announcement',
      repository: announcementRepository,
      buildListFilter: (query) =>
        combineFilters(
          readEnum(query.targetType, Object.values(TARGET_TYPE))
            ? { targetType: query.targetType }
            : {},
          readEnum(query.status, Object.values(RECORD_STATUS)) ? { status: query.status } : {},
          typeof query.unit === 'string' && query.unit ? { unit: query.unit } : {},
          typeof query.community === 'string' && query.community
            ? { community: query.community }
            : {},
          typeof query.committee === 'string' && query.committee
            ? { committee: query.committee }
            : {},
          Object.keys(buildDateRange(query.from, query.to, { endOfDay: true })).length > 0
            ? { publishDate: buildDateRange(query.from, query.to, { endOfDay: true }) }
            : {},
        ) as Record<string, unknown>,
      prepareCreate: async (user, payload) => {
        const targetType = String(payload.targetType ?? TARGET_TYPE.DISTRICT);
        const districtId = refId(payload.district) ?? user.district ?? undefined;
        await resolveAudience(districtId, targetType, {
          unit: payload.unit ? String(payload.unit) : undefined,
          community: payload.community ? String(payload.community) : undefined,
          committee: payload.committee ? String(payload.committee) : undefined,
        });

        const selectedMembers = Array.isArray(payload.selectedMembers)
          ? (payload.selectedMembers as unknown[]).map(String)
          : [];
        for (const memberId of selectedMembers) {
          await memberRepository.findByIdScoped(memberId, user, 'Member');
        }

        return {
          ...payload,
          title: String(payload.title ?? '').trim(),
          content: sanitizeRichText(String(payload.content ?? '')),
          district: districtId,
          targetType,
          selectedMembers,
          publishDate: payload.publishDate ?? new Date(),
          createdBy: user.id,
        };
      },
      prepareUpdate: async (user, existing, payload) => {
        // `existing` arrives populated, so every ref is unwrapped with refId().
        const targetType = String(payload.targetType ?? existing.targetType);
        const districtId = refId(payload.district ?? existing.district) ?? user.district ?? undefined;
        await resolveAudience(districtId, targetType, {
          unit: payload.unit !== undefined ? String(payload.unit) : refId(existing.unit),
          community:
            payload.community !== undefined ? String(payload.community) : refId(existing.community),
          committee:
            payload.committee !== undefined
              ? String(payload.committee)
              : refId(existing.committee),
        });

        return {
          ...payload,
          targetType,
          ...(typeof payload.content === 'string'
            ? { content: sanitizeRichText(payload.content) }
            : {}),
          // A district wide notice carries no parent, whatever it used to target.
          ...(targetType === TARGET_TYPE.DISTRICT
            ? { unit: null, community: null, committee: null, selectedMembers: [] }
            : {}),
        };
      },
    });
  }

  /**
   * Notifies the audience now when the announcement is already live, or
   * flags it so `dispatchDueNotifications` sends it on its publish date.
   */
  async create(user: AuthUser, payload: Record<string, unknown>) {
    const announcement = await super.create(user, payload);
    const doc = announcement as unknown as AnnouncementDocument;
    if (doc.status !== RECORD_STATUS.ACTIVE) return announcement;
    if (new Date(doc.publishDate) > new Date()) {
      await announcementRepository.markNotified(String(doc._id), true);
    } else {
      await this.dispatchNotifications(doc, user.id);
    }
    return announcement;
  }

  /**
   * Sends the notifications of scheduled announcements whose publish date has
   * arrived. Called every minute by the server; safe to call repeatedly.
   */
  async dispatchDueNotifications(): Promise<number> {
    const due = await announcementRepository.findDueNotifications();
    for (const doc of due) {
      // Withdrawn or already expired while waiting: nothing to announce.
      const expired = doc.expiryDate && new Date(doc.expiryDate) < new Date();
      if (doc.status === RECORD_STATUS.ACTIVE && !expired) {
        await this.dispatchNotifications(doc, doc.createdBy ? String(doc.createdBy) : undefined);
      } else {
        await announcementRepository.markNotified(String(doc._id), false);
      }
    }
    return due.length;
  }

  /**
   * Notifies exactly the announcement's audience. Selected-member and
   * committee notices used to fall back to the whole district, which pushed
   * their text to people they were not addressed to.
   */
  private async dispatchNotifications(doc: AnnouncementDocument, actorId?: string): Promise<void> {
    const id = String(doc._id);
    const district = refId(doc.district) ?? null;
    const audience: NotificationAudience =
      doc.targetType === TARGET_TYPE.SELECTED_MEMBERS
        ? { members: (doc.selectedMembers ?? []).map((member) => String(refId(member))) }
        : doc.targetType === TARGET_TYPE.COMMITTEE
          ? { district, committee: refId(doc.committee) ?? null }
          : doc.targetType === TARGET_TYPE.COMMUNITY
            ? { district, unit: refId(doc.unit) ?? null, community: refId(doc.community) ?? null }
            : doc.targetType === TARGET_TYPE.UNIT
              ? { district, unit: refId(doc.unit) ?? null }
              : { district };

    await notificationService.notifyAudience(audience, {
      type: NOTIFICATION_TYPE.ANNOUNCEMENT,
      title: doc.title ? `Announcement: ${truncate(doc.title, 120)}` : 'New announcement',
      message: truncate(stripHtml(String(doc.content ?? '')), 160),
      link: `/announcements/${id}`,
      entity: 'Announcement',
      entityId: id,
      ...(actorId ? { createdBy: actorId } : {}),
    });
    await announcementRepository.markNotified(id, false);
  }

  /** Public announcements for the public website. */
  async listPublic(query: Record<string, unknown>) {
    return announcementRepository.list(null, query, {
      isPublic: true,
      status: RECORD_STATUS.ACTIVE,
      ...announcementRepository.filterActive(),
    } as Record<string, unknown>);
  }

  async getPublicById(id: string) {
    const announcement = await announcementRepository.findById(id);
    if (!announcement || !announcement.isPublic) throw ApiError.notFound('Announcement not found');
    return announcement;
  }

  /** Announcements relevant to a member: scope targeted plus selected members. */
  async listForMember(user: AuthUser, query: Record<string, unknown>) {
    const audience = await resolveMemberAudience(user);
    const conditions: Record<string, unknown>[] = [
      { targetType: TARGET_TYPE.SELECTED_MEMBERS, selectedMembers: audience.memberId },
    ];
    if (audience.district) conditions.push({ targetType: TARGET_TYPE.DISTRICT, district: audience.district });
    if (audience.unit) conditions.push({ targetType: TARGET_TYPE.UNIT, unit: audience.unit });
    if (audience.communities.length > 0) {
      conditions.push({ targetType: TARGET_TYPE.COMMUNITY, community: { $in: audience.communities } });
    }
    if (audience.committees.length > 0) {
      conditions.push({ targetType: TARGET_TYPE.COMMITTEE, committee: { $in: audience.committees } });
    }

    // Published (not future-dated) and not expired, addressed to the member.
    return announcementRepository.list(user, query, {
      status: RECORD_STATUS.ACTIVE,
      $and: [{ $or: conditions }, announcementRepository.filterActive()],
    } as Record<string, unknown>);
  }

  async monthly(user: AuthUser, months = 12) {
    const since = new Date();
    since.setMonth(since.getMonth() - (months - 1));
    since.setDate(1);
    since.setHours(0, 0, 0, 0);
    const match = announcementRepository.buildFilter(user, {});
    return announcementRepository.countByMonth(match as Record<string, unknown>, since);
  }

  async report(user: AuthUser, query: Record<string, unknown>, limit = 200) {
    const filter = this.options.buildListFilter ? this.options.buildListFilter(query) : {};
    const { items } = await announcementRepository.list(user, { ...query, limit }, filter);
    return {
      rows: items.map((announcement) => ({
        title: announcement.title,
        targetType: announcement.targetType,
        unit: (announcement.unit as unknown as { name?: string } | undefined)?.name ?? '—',
        community:
          (announcement.community as unknown as { name?: string } | undefined)?.name ?? '—',
        publishDate: new Date(announcement.publishDate).toISOString().slice(0, 10),
        expiryDate: announcement.expiryDate
          ? new Date(announcement.expiryDate).toISOString().slice(0, 10)
          : '—',
        status: announcement.status,
        audience: announcement.isPublic ? 'Public' : 'Members',
      })),
    };
  }
}

export const announcementService = new AnnouncementService();
