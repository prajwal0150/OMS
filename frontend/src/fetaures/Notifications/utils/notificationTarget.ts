import type { NotificationItem } from '../../../types';

/**
 * Where opening a notification should take this viewer.
 *
 * One notification is often sent to members and staff alike, and the stored
 * `link` is a single path. Members read things in the portal, staff in their
 * workspace, so the destination is chosen from the entity and the viewer's
 * role. Links the backend already aims at a workspace are kept as they are.
 */
export const notificationTarget = (
  notification: Pick<NotificationItem, 'entity' | 'entityId' | 'link'>,
  role: string | null,
): string | null => {
  const isMember = role === 'MEMBER';
  const link = notification.link ?? null;

  switch (notification.entity) {
    case 'Announcement':
      return isMember ? '/portal/announcements' : '/admin/announcements';
    case 'Event':
      if (isMember) return '/portal/events';
      return '/admin/events';
    case 'Content':
      if (isMember) return '/portal/content';
      return notification.entityId ? `/admin/content/${notification.entityId}/preview` : '/admin/content';
    default:
      break;
  }
  if (link?.startsWith('/admin') && isMember) return '/portal/notifications';
  return link;
};

export default notificationTarget;
