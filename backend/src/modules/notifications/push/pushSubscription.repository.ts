import { PushSubscriptionModel } from './pushSubscription.model';
import type { PushSubscriptionDocument } from './pushSubscription.model';

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
}

export class PushSubscriptionRepository {
  /**
   * Saves the device for this user. An endpoint already registered to someone
   * else (another account signed in on the same browser before) moves to the
   * current user, so the previous account stops receiving on this device.
   */
  async upsertForUser(userId: string, input: PushSubscriptionInput): Promise<void> {
    await PushSubscriptionModel.updateOne(
      { endpoint: input.endpoint },
      { $set: { user: userId, keys: input.keys, userAgent: input.userAgent } },
      { upsert: true, runValidators: true },
    ).exec();
  }

  async countForUser(userId: string): Promise<number> {
    return PushSubscriptionModel.countDocuments({ user: userId }).exec();
  }

  /** Drops the user's oldest devices beyond `keep`. */
  async trimForUser(userId: string, keep: number): Promise<void> {
    const stale = await PushSubscriptionModel.find({ user: userId })
      .sort({ updatedAt: -1 })
      .skip(keep)
      .select('_id')
      .lean()
      .exec();
    if (stale.length > 0) {
      await PushSubscriptionModel.deleteMany({ _id: { $in: stale.map((row) => row._id) } }).exec();
    }
  }

  async removeForUser(userId: string, endpoint: string): Promise<void> {
    await PushSubscriptionModel.deleteOne({ user: userId, endpoint }).exec();
  }

  async removeByEndpoint(endpoint: string): Promise<void> {
    await PushSubscriptionModel.deleteOne({ endpoint }).exec();
  }

  async findForUsers(userIds: string[]): Promise<PushSubscriptionDocument[]> {
    if (userIds.length === 0) return [];
    return PushSubscriptionModel.find({ user: { $in: userIds } })
      .lean<PushSubscriptionDocument[]>()
      .exec();
  }
}

export const pushSubscriptionRepository = new PushSubscriptionRepository();
