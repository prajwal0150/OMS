import { resolveMemberAudience } from '../members/memberAudience';
import { EVENT_LEVEL, EVENT_STATUS, EVENT_TYPE, NOTIFICATION_TYPE } from '../../constants/enums';
import { notificationService, type NotificationAudience } from '../notifications/notification.service';
import { ApiError } from '../../utils/ApiError';
import { refId } from '../../utils/strings';
import { ScopedCrudService } from '../../shared/ScopedCrudService';
import { assertParentsInDistrict } from '../../shared/parentScope';
import { buildDateRange, combineFilters, readEnum } from '../../shared/queryFilters';
import type { AuthUser } from '../../types/auth';
import { eventRepository } from './event.repository';
import type { EventDocument } from './event.model';
import { attendanceRepository } from '../attendance/attendance.repository';

/** An event may only be pinned to a parent that lives in its own district. */
const resolveParents = async (
  districtId: string,
  level: string,
  payload: Record<string, unknown>,
): Promise<{ unit?: string; community?: string; committee?: string }> => {
  const unit = payload.unit ? String(payload.unit) : undefined;
  const community = payload.community ? String(payload.community) : undefined;
  const committee = payload.committee ? String(payload.committee) : undefined;

  if (level === EVENT_LEVEL.UNIT && !unit) {
    throw ApiError.badRequest('A unit is required for a unit level event');
  }
  if (level === EVENT_LEVEL.COMMUNITY && !community) {
    throw ApiError.badRequest('A community is required for a community level event');
  }
  if (level === EVENT_LEVEL.COMMITTEE && !committee) {
    throw ApiError.badRequest('A committee is required for a committee level event');
  }

  await assertParentsInDistrict(districtId, { unit, community, committee });
  return { unit, community, committee };
};

/**
 * Statuses the public website may show. Drafts are unfinished and cancelled
 * events are withdrawn, so neither is published - in the list or by id.
 */
export const PUBLIC_EVENT_STATUSES: string[] = [
  EVENT_STATUS.SCHEDULED,
  EVENT_STATUS.ONGOING,
  EVENT_STATUS.COMPLETED,
];

/** Who an event is for, from its level and parents. */
const eventAudience = (event: EventDocument): NotificationAudience => {
  const district = refId(event.district) ?? null;
  switch (event.level) {
    case EVENT_LEVEL.COMMITTEE:
      return { district, committee: refId(event.committee) ?? null };
    case EVENT_LEVEL.COMMUNITY:
      return { district, unit: refId(event.unit) ?? null, community: refId(event.community) ?? null };
    case EVENT_LEVEL.UNIT:
      return { district, unit: refId(event.unit) ?? null };
    default:
      return { district };
  }
};

const LIVE_EVENT_STATUSES: string[] = [EVENT_STATUS.SCHEDULED, EVENT_STATUS.ONGOING];

export class EventService extends ScopedCrudService<EventDocument> {
  /** Announces a new event once it is scheduled (drafts stay quiet). */
  override async create(user: AuthUser, payload: Record<string, unknown>) {
    const created = await super.create(user, payload);
    const event = created as unknown as EventDocument;
    if (event.status === EVENT_STATUS.SCHEDULED) {
      await this.notifyAudience(event, user.id, 'scheduled');
    }
    return created;
  }

  /**
   * Notifies the audience when an event leaves draft for the schedule, and
   * when a live event is cancelled. Ordinary edits do not notify.
   */
  override async update(user: AuthUser, id: string, payload: Record<string, unknown>) {
    const before = await eventRepository.findByIdScoped(id, user, 'Event');
    const updated = await super.update(user, id, payload);
    const after = updated as unknown as EventDocument;
    if (before.status === EVENT_STATUS.DRAFT && after.status === EVENT_STATUS.SCHEDULED) {
      await this.notifyAudience(after, user.id, 'scheduled');
    } else if (
      LIVE_EVENT_STATUSES.includes(String(before.status)) &&
      after.status === EVENT_STATUS.CANCELLED
    ) {
      await this.notifyAudience(after, user.id, 'cancelled');
    }
    return updated;
  }

  private async notifyAudience(
    event: EventDocument,
    actorId: string,
    change: 'scheduled' | 'cancelled',
  ): Promise<void> {
    const id = String(event._id);
    const when = new Date(event.startDate).toDateString();
    await notificationService.notifyAudience(eventAudience(event), {
      type: NOTIFICATION_TYPE.EVENT,
      title: change === 'scheduled' ? `New event: ${event.title}` : `Event cancelled: ${event.title}`,
      message:
        change === 'scheduled'
          ? `${when}${event.location ? ` at ${event.location}` : ''}.`
          : `The event planned for ${when} has been cancelled.`,
      link: `/events/${id}`,
      entity: 'Event',
      entityId: id,
      createdBy: actorId,
    });
  }

  /**
   * Public event detail. The inherited lookup has no filter at all, so a
   * draft or cancelled event was readable by anyone who had its id.
   */
  override async getPublicById(id: string): Promise<any> {
    const event = await super.getPublicById(id);
    if (!PUBLIC_EVENT_STATUSES.includes(String(event.status))) {
      throw ApiError.notFound('Event not found');
    }
    return event;
  }

  constructor() {
    super({
      entityLabel: 'Event',
      auditEntity: 'Event',
      repository: eventRepository,
      buildListFilter: (query) =>
        combineFilters(
          readEnum(query.type, Object.values(EVENT_TYPE)) ? { type: query.type } : {},
          query.level ? { level: query.level } : {},
          readEnum(query.status, Object.values(EVENT_STATUS)) ? { status: query.status } : {},
          typeof query.unit === 'string' && query.unit ? { unit: query.unit } : {},
          typeof query.community === 'string' && query.community
            ? { community: query.community }
            : {},
          typeof query.committee === 'string' && query.committee
            ? { committee: query.committee }
            : {},
          Object.keys(buildDateRange(query.from, query.to, { endOfDay: true })).length > 0
            ? { startDate: buildDateRange(query.from, query.to, { endOfDay: true }) }
            : {},
        ) as Record<string, unknown>,
      prepareCreate: async (user, payload) => {
        const districtId = refId(payload.district) ?? String(user.district ?? '');
        if (!districtId) throw ApiError.badRequest('A district is required to create an event');
        if (!payload.startDate) throw ApiError.badRequest('A start date is required');
        const level = String(payload.level ?? EVENT_LEVEL.DISTRICT);
        await resolveParents(districtId, level, payload);
        return { ...payload, district: districtId, level, documents: payload.documents ?? [] };
      },
      prepareUpdate: async (user, existing, payload) => {
        // `existing` arrives populated, so every ref is unwrapped with refId().
        const districtId =
          refId(payload.district ?? existing.district) ?? String(user.district ?? '');
        const level = String(payload.level ?? existing.level);
        const merged = {
          unit: payload.unit !== undefined ? payload.unit : refId(existing.unit),
          community:
            payload.community !== undefined ? payload.community : refId(existing.community),
          committee:
            payload.committee !== undefined ? payload.committee : refId(existing.committee),
        };
        await resolveParents(districtId, level, merged);
        // A level change drops the parents the new level can no longer use.
        return {
          ...payload,
          level,
          ...(level === EVENT_LEVEL.DISTRICT ? { unit: null, community: null, committee: null } : {}),
        };
      },
      beforeRemove: async (_user, existing) => {
        // Attendance rows point at the event, so it may not just disappear.
        const marked = await attendanceRepository.count(null, { event: existing._id });
        if (marked > 0) {
          throw ApiError.conflict(
            'This event already has attendance records. Remove the attendance before deleting it.',
          );
        }
      },
    });
  }

  async upcoming(match: Record<string, unknown>, limit = 6): Promise<EventDocument[]> {
    return eventRepository.upcoming(match, limit);
  }

  async statusBreakdown(user: AuthUser) {
    const match = await eventRepository.buildFilter(user, {});
    return eventRepository.countByStatus(match as Record<string, unknown>);
  }

  async monthly(user: AuthUser, months = 12) {
    const since = new Date();
    since.setMonth(since.getMonth() - (months - 1));
    since.setDate(1);
    since.setHours(0, 0, 0, 0);
    const match = await eventRepository.buildFilter(user, {});
    return eventRepository.monthlyCounts(match as Record<string, unknown>, since);
  }

  /** Member portal: events relevant to the member's unit, community or district. */
  async myEvents(user: AuthUser, query: Record<string, unknown>) {
    const audience = await resolveMemberAudience(user);
    const scopeConditions: Record<string, unknown>[] = [{ level: 'DISTRICT' }];
    if (audience.unit) scopeConditions.push({ unit: audience.unit });
    if (audience.communities.length > 0) scopeConditions.push({ community: { $in: audience.communities } });
    if (audience.committees.length > 0) scopeConditions.push({ committee: { $in: audience.committees } });

    // `upcoming=true`: only what is still ahead (the dashboard's next events).
    const upcoming =
      query.upcoming === 'true'
        ? {
            status: { $in: [EVENT_STATUS.SCHEDULED, EVENT_STATUS.ONGOING] },
            startDate: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
          }
        : {};
    const filter = combineFilters({ $or: scopeConditions }, upcoming) as Record<string, unknown>;
    return eventRepository.list(user, { ...query, limit: query.limit ?? 50 }, filter);
  }
}

export const eventService = new EventService();

