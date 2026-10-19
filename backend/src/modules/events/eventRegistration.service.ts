import { EVENT_LEVEL, EVENT_STATUS } from '../../constants/enums';
import { ApiError } from '../../utils/ApiError';
import { refId } from '../../utils/strings';
import type { AuthUser } from '../../types/auth';
import { resolveMemberAudience, type MemberAudience } from '../members/memberAudience';
import { eventRepository } from './event.repository';
import type { EventDocument } from './event.model';
import { eventRegistrationRepository } from './eventRegistration.repository';

/** Whether an event is addressed to the member (same rules as "My events"). */
export const eventIsForAudience = (event: EventDocument, audience: MemberAudience): boolean => {
  if (refId(event.district) !== audience.district) return false;
  switch (event.level) {
    case EVENT_LEVEL.DISTRICT:
      return true;
    case EVENT_LEVEL.UNIT:
      return refId(event.unit) === audience.unit;
    case EVENT_LEVEL.COMMUNITY:
      return audience.communities.includes(String(refId(event.community)));
    case EVENT_LEVEL.COMMITTEE:
      return audience.committees.includes(String(refId(event.committee)));
    default:
      return false;
  }
};

/**
 * Event registration from the member portal. A member may register for a
 * scheduled event that is addressed to them, requires registration, has not
 * started and whose deadline has not passed, while seats remain.
 */
export class EventRegistrationService {
  private async loadOpenEvent(user: AuthUser, eventId: string) {
    const audience = await resolveMemberAudience(user);
    const event = await eventRepository.findById(eventId);
    if (!event || !eventIsForAudience(event, audience)) throw ApiError.notFound('Event not found');
    if (!event.registrationRequired) throw ApiError.badRequest('This event does not take registrations');
    if (event.status !== EVENT_STATUS.SCHEDULED) {
      throw ApiError.badRequest('Registration is only possible for scheduled events');
    }
    const now = new Date();
    if (new Date(event.startDate) < now) throw ApiError.badRequest('This event has already started');
    if (event.registrationDeadline && new Date(event.registrationDeadline) < now) {
      throw ApiError.badRequest('Registration for this event has closed');
    }
    return { event, audience };
  }

  async register(user: AuthUser, eventId: string) {
    const { event, audience } = await this.loadOpenEvent(user, eventId);
    if (!(await eventRegistrationRepository.reserveSeat(eventId))) {
      throw ApiError.conflict('This event is full');
    }
    const before = await eventRegistrationRepository.activate({
      event: eventId,
      member: audience.memberId,
      user: user.id,
      ...(audience.district ? { district: audience.district } : {}),
      ...(audience.unit ? { unit: audience.unit } : {}),
    });
    // Already registered (e.g. a double click): give the extra seat back.
    if (before?.status === 'REGISTERED') await eventRegistrationRepository.releaseSeat(eventId);
    return { registered: true, eventId, title: event.title };
  }

  /** Cancels before the event starts; frees the seat. */
  async cancel(user: AuthUser, eventId: string) {
    const audience = await resolveMemberAudience(user);
    const event = await eventRepository.findById(eventId);
    if (!event || !eventIsForAudience(event, audience)) throw ApiError.notFound('Event not found');
    if (new Date(event.startDate) < new Date()) throw ApiError.badRequest('This event has already started');
    if (await eventRegistrationRepository.cancel(eventId, audience.memberId)) {
      await eventRegistrationRepository.releaseSeat(eventId);
    }
    return { registered: false, eventId };
  }

  /** Registrants of an event inside the caller's scope (staff). */
  async listForEvent(user: AuthUser, eventId: string) {
    const event = await eventRepository.findByIdScoped(eventId, user, 'Event');
    const registrations = await eventRegistrationRepository.activeForEvent(eventId);
    return {
      event: { _id: String(event._id), title: event.title, capacity: event.capacity ?? null },
      total: registrations.length,
      registrations,
    };
  }

  /** Adds `myRegistration` to each event of the member's list. */
  async annotateForMember<T extends { _id: unknown }>(user: AuthUser, events: T[]) {
    if (!user.member) return events;
    const ids = await eventRegistrationRepository.activeEventIdsForMember(
      String(user.member),
      events.map((event) => String(event._id)),
    );
    return events.map((event) => ({ ...event, myRegistration: ids.has(String(event._id)) }));
  }
}

export const eventRegistrationService = new EventRegistrationService();
