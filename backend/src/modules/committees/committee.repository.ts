import mongoose from 'mongoose';
import { BaseRepository } from '../../shared/BaseRepository';
import { CommitteeModel } from './committee.model';
import type { CommitteeDocument } from './committee.model';

const POPULATE = [
  { path: 'district', select: 'name code' },
  { path: 'unit', select: 'name code location' },
  { path: 'community', select: 'name code targetGroup' },
  { path: 'positions.member', select: 'memberId firstName middleName lastName photo status' },
];

export class CommitteeRepository extends BaseRepository<CommitteeDocument> {
  constructor() {
    super(CommitteeModel, {
      searchFields: ['name', 'description'],
      allowedSortFields: ['name', 'level', 'createdAt', 'status', 'startDate'],
      defaultSort: 'createdAt',
      populate: POPULATE,
    });
  }

  async addPosition(committeeId: string, entry: Record<string, unknown>) {
    return CommitteeModel.findByIdAndUpdate(
      committeeId,
      { $push: { positions: entry } },
      { returnDocument: 'after' },
    )
      .populate(POPULATE)
      .lean<CommitteeDocument>()
      .exec();
  }

  async updatePosition(
    committeeId: string,
    positionId: string,
    update: Record<string, unknown>,
  ) {
    const set: Record<string, unknown> = {};
    for (const key of ['position', 'member', 'assignedDate', 'endDate', 'remarks', 'active']) {
      if (update[key] !== undefined) set[`positions.$.${key}`] = update[key];
    }
    return CommitteeModel.findOneAndUpdate(
      { _id: committeeId, 'positions._id': positionId },
      { $set: set },
      { returnDocument: 'after' },
    )
      .populate(POPULATE)
      .lean<CommitteeDocument>()
      .exec();
  }

  async removePosition(committeeId: string, positionId: string) {
    return CommitteeModel.findByIdAndUpdate(
      committeeId,
      { $pull: { positions: { _id: positionId } } },
      { returnDocument: 'after' },
    )
      .populate(POPULATE)
      .lean<CommitteeDocument>()
      .exec();
  }

  async findForMember(memberId: string) {
    const objectId = new mongoose.Types.ObjectId(memberId);
    return CommitteeModel.find({ 'positions.member': objectId })
      .populate(POPULATE)
      .lean<CommitteeDocument[]>()
      .exec();
  }

  /**
   * A committee member's scope is `{ committee: <id> }`, but a committee has
   * no `committee` field - it *is* the committee. `strictQuery` silently drops
   * unknown paths, so without this mapping the restriction vanished and a
   * committee member could list every committee in the district.
   */
  protected override translateScope(filter: Record<string, unknown>): Record<string, unknown> {
    if (!('committee' in filter)) return filter;
    const { committee, ...rest } = filter;
    return { ...rest, _id: committee };
  }

  async countByLevels(match: Record<string, unknown>) {
    const translated = this.translateScope(match);
    if (typeof translated._id === 'string' && mongoose.isValidObjectId(translated._id)) {
      // Aggregation does not cast like find() does.
      translated._id = new mongoose.Types.ObjectId(translated._id);
    }
    const rows = await this.aggregate<{ _id: string; count: number }>([
      { $match: translated },
      { $group: { _id: '$level', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    return rows.map((row) => ({ key: String(row._id), label: String(row._id), count: row.count }));
  }

  /** Member ids holding an active position in the committee. */
  async activeMemberIds(committeeId: string): Promise<string[]> {
    const committee = await CommitteeModel.findById(committeeId).select('positions').lean().exec();
    return (committee?.positions ?? [])
      .filter((entry) => entry.active !== false && entry.member)
      .map((entry) => String(entry.member));
  }
}

export const committeeRepository = new CommitteeRepository();
