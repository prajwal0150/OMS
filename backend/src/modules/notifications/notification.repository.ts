import mongoose from 'mongoose';
import { BaseRepository } from '../../shared/BaseRepository';
import { NotificationModel } from './notification.model';
import type { NotificationDocument } from './notification.model';
export class NotificationRepository extends BaseRepository<NotificationDocument> {
  constructor() {
    super(NotificationModel, {
      searchFields: ['title', 'message'],
      allowedSortFields: ['createdAt', 'isRead', 'type'],
      defaultSort: 'createdAt',
    });
  }

  async unreadCount(recipientId: string): Promise<number> {
    return NotificationModel.countDocuments({ recipient: recipientId, isRead: false }).exec();
  }

  async markRead(recipientId: string, notificationId: string): Promise<boolean> {
    const result = await NotificationModel.updateOne(
      { _id: notificationId, recipient: recipientId },
      { $set: { isRead: true, readAt: new Date() } },
    ).exec();
    return result.modifiedCount > 0;
  }

  async markAllRead(recipientId: string): Promise<number> {
    const result = await NotificationModel.updateMany(
      { recipient: recipientId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
    ).exec();
    return result.modifiedCount;
  }

  async typeBreakdown(recipientId: string) {
    return this.aggregate<{ _id: string; count: number }>([
      { $match: { recipient: new mongoose.Types.ObjectId(recipientId), isRead: false } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]);
  }

  /** Deletes a notification only when it belongs to the recipient. */
  async removeForRecipient(recipientId: string, notificationId: string): Promise<boolean> {
    const result = await NotificationModel.deleteOne({ _id: notificationId, recipient: recipientId }).exec();
    return result.deletedCount > 0;
  }

  /** Stores notifications and returns them as plain objects. */
  async insertNotifications(entries: Record<string, unknown>[]): Promise<Record<string, unknown>[]> {
    if (entries.length === 0) return [];
    const created = await NotificationModel.insertMany(entries);
    return created.map((document) => (document as unknown as { toObject(): Record<string, unknown> }).toObject());
  }
}

export const notificationRepository = new NotificationRepository();
