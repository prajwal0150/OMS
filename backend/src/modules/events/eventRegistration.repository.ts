import { EventModel } from './event.model';
import {
  EventRegistrationModel,
  REGISTRATION_STATUS,
  type EventRegistrationDocument,
} from './eventRegistration.model';

export class EventRegistrationRepository {
  /**
   * Takes one seat if any is left, in a single atomic update. No capacity (or
   * 0) means unlimited. Returns false when the event is full.
   */
  async reserveSeat(eventId: string): Promise<boolean> {
    const result = await EventModel.updateOne(
      {
        _id: eventId,
        $or: [
          { capacity: { $exists: false } },
          { capacity: null },
          { capacity: 0 },
          { $expr: { $lt: [{ $ifNull: ['$registeredCount', 0] }, '$capacity'] } },
        ],
      },
      { $inc: { registeredCount: 1 } },
    ).exec();
    return result.modifiedCount > 0;
  }

  async releaseSeat(eventId: string): Promise<void> {
    await EventModel.updateOne(
      { _id: eventId, registeredCount: { $gt: 0 } },
      { $inc: { registeredCount: -1 } },
    ).exec();
  }

  /** Marks the member registered; returns the record as it was before. */
  async activate(
    data: { event: string; member: string; user: string; district?: string; unit?: string },
  ): Promise<EventRegistrationDocument | null> {
    return EventRegistrationModel.findOneAndUpdate(
      { event: data.event, member: data.member },
      {
        $set: {
          user: data.user,
          status: REGISTRATION_STATUS.REGISTERED,
          registeredAt: new Date(),
          ...(data.district ? { district: data.district } : {}),
          ...(data.unit ? { unit: data.unit } : {}),
        },
        $unset: { cancelledAt: 1 },
      },
      { upsert: true, returnDocument: 'before', setDefaultsOnInsert: true },
    )
      .lean<EventRegistrationDocument>()
      .exec();
  }

  /** Cancels an active registration; true when one was cancelled. */
  async cancel(eventId: string, memberId: string): Promise<boolean> {
    const result = await EventRegistrationModel.updateOne(
      { event: eventId, member: memberId, status: REGISTRATION_STATUS.REGISTERED },
      { $set: { status: REGISTRATION_STATUS.CANCELLED, cancelledAt: new Date() } },
    ).exec();
    return result.modifiedCount > 0;
  }

  async activeForEvent(eventId: string): Promise<EventRegistrationDocument[]> {
    return EventRegistrationModel.find({ event: eventId, status: REGISTRATION_STATUS.REGISTERED })
      .sort({ registeredAt: 1 })
      .populate({ path: 'member', select: 'memberId firstName middleName lastName phone email unit' })
      .lean<EventRegistrationDocument[]>()
      .exec();
  }

  /** The member's active registrations among the given events. */
  async activeEventIdsForMember(memberId: string, eventIds: string[]): Promise<Set<string>> {
    if (eventIds.length === 0) return new Set();
    const rows = await EventRegistrationModel.find({
      member: memberId,
      event: { $in: eventIds },
      status: REGISTRATION_STATUS.REGISTERED,
    })
      .select('event')
      .lean()
      .exec();
    return new Set(rows.map((row) => String(row.event)));
  }
}

export const eventRegistrationRepository = new EventRegistrationRepository();
