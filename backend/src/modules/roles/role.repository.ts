import { BaseRepository } from '../../shared/BaseRepository';
import { RoleModel } from './role.model';
import type { RoleDocument } from './role.model';
import type { RoleName } from '../../constants/roles';
import type { Permission } from '../../constants/permissions';

export class RoleRepository extends BaseRepository<RoleDocument> {
  constructor() {
    super(RoleModel, {
      searchFields: ['name', 'label', 'description'],
      allowedSortFields: ['rank', 'name', 'createdAt', 'updatedAt'],
      defaultSort: 'rank',
    });
  }

  async findByName(name: string): Promise<RoleDocument | null> {
    return this.findOne({ name });
  }

  async findByNames(names: string[]): Promise<RoleDocument[]> {
    return RoleModel.find({ name: { $in: names as RoleName[] } }).lean<RoleDocument[]>().exec();
  }

  async updatePermissions(name: string, permissions: string[]): Promise<RoleDocument | null> {
    return RoleModel.findOneAndUpdate(
      { name: name as RoleName },
      { $set: { permissions } },
      { returnDocument: 'after', runValidators: true },
    )
      .lean<RoleDocument>()
      .exec();
  }

  /** Names of the roles currently granted a permission (roles are editable). */
  async namesWithPermission(permission: string): Promise<string[]> {
    const rows = await RoleModel.find({ permissions: permission as Permission }).select('name').lean().exec();
    return rows.map((row) => String(row.name));
  }
}

export const roleRepository = new RoleRepository();
