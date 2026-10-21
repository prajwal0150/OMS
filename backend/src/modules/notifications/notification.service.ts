import mongoose from 'mongoose';
import { NOTIFICATION_TYPE } from '../../constants/enums';
import type { NotificationType } from '../../constants/enums';
import { userRepository } from '../users/user.repository';
import { memberRepository } from '../members/member.repository';
import { committeeRepository } from '../committees/committee.repository';
import { roleRepository } from '../roles/role.repository';
import { ACCOUNT_STATUS } from '../../constants/enums';
import { ROLE_NAMES } from '../../constants/roles';
import type { Permission } from '../../constants/permissions';
import { ApiError } from '../../utils/ApiError';
import { notificationBus } from './notification.events';
import { pushService, type PushMessage } from './push/push.service';
import { notificationRepository } from './notification.repository';

export interface NotificationInput {
  type: NotificationType;
  title: string;
  message?: string;
  link?: string;
  entity?: string;
  entityId?: string;
  district?: string | null;
  unit?: string | null;
  community?: string | null;
  createdBy?: string;
}

/**
 * Who a notification is for. Fields combine (AND): `{ unit, community }`
 * means that community inside that unit.
 *
 * - `members`: exactly these member records (selected-member announcements).
 * - `district` / `unit` / `community` / `committee`: member accounts whose
 *   member record belongs there (committee = holds an active position), plus
 *   staff accounts assigned there.
 * - `permission`: only accounts whose role or own grants include it - for
 *   inbox-style notices such as contact messages, where organizational scope
 *   is irrelevant.
 */
export interface NotificationAudience {
  district?: string | null;
  unit?: string | null;
  community?: string | null;
  committee?: string | null;
  members?: string[];
  permission?: Permission;
}

/** Fan out notifications to individual users or to an audience. */
export class NotificationService {
  /**
   * Stores one notification per recipient and pushes each to the recipient's
   * open realtime streams.
   */
  async notifyUsers(recipientIds: string[], input: NotificationInput): Promise<number> {
    const unique = Array.from(new Set(recipientIds.filter(Boolean)));
    const entries = unique.map((recipient) => ({
      recipient,
      type: input.type,
      title: input.title,
      message: input.message,
      link: input.link,
      entity: input.entity,
      entityId: input.entityId,
      district: input.district ?? undefined,
      unit: input.unit ?? undefined,
      community: input.community ?? undefined,
      createdBy: input.createdBy,
      isRead: false,
    }));
    const created = await notificationRepository.insertNotifications(entries);
    const pushMessages = new Map<string, PushMessage>();
    for (const notification of created) {
      const recipient = String(notification.recipient);
      notificationBus.publish({ recipient, notification });
      pushMessages.set(recipient, {
        title: input.title,
        ...(input.message ? { body: input.message } : {}),
        tag: String(notification._id),
        // The client routes /notifications to the signed-in role's inbox.
        url: '/notifications',
      });
    }
    // Best effort and off the request path: a slow push service must not
    // delay the action that created the notification.
    void pushService.sendToUsers(pushMessages).catch(() => undefined);
    return created.length;
  }

  /** Resolves an audience to active account ids. No pagination cap. */
  async resolveRecipients(audience: NotificationAudience): Promise<string[]> {
    const active = { status: ACCOUNT_STATUS.ACTIVE };

    if (audience.permission) {
      const roles = await roleRepository.namesWithPermission(audience.permission);
      return userRepository.idsWhere({
        ...active,
        $or: [{ role: { $in: roles } }, { permissions: audience.permission }],
      });
    }

    if (audience.members) {
      if (audience.members.length === 0) return [];
      return userRepository.idsWhere({ ...active, member: { $in: audience.members } });
    }

    // Member records in the audience...
    const memberFilter: Record<string, unknown> = {};
    if (audience.district) memberFilter.district = audience.district;
    if (audience.unit) memberFilter.unit = audience.unit;
    if (audience.community) memberFilter.communities = audience.community;
    if (audience.committee) {
      memberFilter._id = { $in: await committeeRepository.activeMemberIds(audience.committee) };
    }
    const memberIds = await memberRepository.idsWhere(memberFilter);

    // ...and staff assigned to the same place.
    const staffFilter: Record<string, unknown> = { role: { $ne: ROLE_NAMES.MEMBER } };
    if (audience.district) staffFilter.district = audience.district;
    if (audience.unit) staffFilter.unit = audience.unit;
    if (audience.community) staffFilter.community = audience.community;
    if (audience.committee) staffFilter.committee = audience.committee;

    return userRepository.idsWhere({
      ...active,
      $or: [{ role: ROLE_NAMES.MEMBER, member: { $in: memberIds } }, staffFilter],
    });
  }

  async notifyAudience(audience: NotificationAudience, input: NotificationInput): Promise<number> {
    return this.notifyUsers(await this.resolveRecipients(audience), input);
  }

  /** @deprecated Use `notifyAudience`; kept for existing callers. */
  async notifyScope(
    filter: { district?: string | null; unit?: string | null; community?: string | null },
    input: NotificationInput,
  ): Promise<number> {
    return this.notifyAudience(filter, input);
  }

  async list(recipientId: string, query: Record<string, unknown>) {
    const filter: Record<string, unknown> = { recipient: recipientId };
    if (query.isRead !== undefined) {
      filter.isRead = String(query.isRead) === 'true';
    }
    if (typeof query.type === 'string' && query.type) filter.type = query.type;
    return notificationRepository.list(null, query, filter);
  }

  async unreadCount(recipientId: string): Promise<number> {
    return notificationRepository.unreadCount(recipientId);
  }

  async markRead(recipientId: string, notificationId: string): Promise<boolean> {
    if (!mongoose.isValidObjectId(notificationId)) return false;
    return notificationRepository.markRead(recipientId, notificationId);
  }

  async markAllRead(recipientId: string): Promise<number> {
    return notificationRepository.markAllRead(recipientId);
  }

  /** Deletes the caller's own notification; anyone else's answers 404. */
  async remove(recipientId: string, notificationId: string): Promise<void> {
    if (!mongoose.isValidObjectId(notificationId)) throw ApiError.notFound('Notification not found');
    const removed = await notificationRepository.removeForRecipient(recipientId, notificationId);
    if (!removed) throw ApiError.notFound('Notification not found');
  }

  /** Convenience helpers used by other services. */
  async contentSubmitted(title: string, contentId: string, recipientIds: string[], actorId: string) {
    return this.notifyUsers(recipientIds, {
      type: NOTIFICATION_TYPE.CONTENT_APPROVAL,
      title: 'Content awaiting review',
      message: `"${title}" has been submitted for review.`,
      link: `/admin/content/${contentId}`,
      entity: 'Content',
      entityId: contentId,
      createdBy: actorId,
    });
  }

  async contentPublished(
    title: string,
    contentId: string,
    recipientIds: string[],
    actorId: string,
  ) {
    return this.notifyUsers(recipientIds, {
      type: NOTIFICATION_TYPE.CONTENT_PUBLISHED,
      title: 'Content published',
      message: `"${title}" is now published.`,
      link: `/content/${contentId}`,
      entity: 'Content',
      entityId: contentId,
      createdBy: actorId,
    });
  }
}

export const notificationService = new NotificationService();
