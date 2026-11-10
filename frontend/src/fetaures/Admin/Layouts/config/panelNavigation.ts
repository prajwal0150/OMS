import type { NavSection } from './navigation';
import { SUPER_ADMIN_NAV_SECTIONS } from '../../SuperAdmin/config/navigation';
import { DISTRICT_ADMIN_NAV_SECTIONS } from '../../DistrictAdmin/config/navigation';
import { UNIT_ADMIN_NAV_SECTIONS } from '../../UnitAdmin/config/navigation';
import { DISTRICT_COMMITTEE_NAV_SECTIONS } from '../../DistrictCommittee/config/navigation';
import { UNIT_COMMITTEE_NAV_SECTIONS } from '../../UnitCommittee/config/navigation';
import { COMMUNITY_COORDINATOR_NAV_SECTIONS } from '../../CommunityCoordinator/config/navigation';
import { COMMITTEE_MEMBER_NAV_SECTIONS } from '../../CommitteeMember/config/navigation';
import { ROLE } from '../../../../types';

/**
 * The workspace a role belongs to. Every staff role has one; only plain
 * members have none (they use the member portal).
 */
export type AdminPanel =
  | 'superAdmin'
  | 'districtAdmin'
  | 'unitAdmin'
  | 'districtCommittee'
  | 'unitCommittee'
  | 'communityCoordinator'
  | 'committeeMember';

export const panelNavSections: Record<AdminPanel, NavSection[]> = {
  superAdmin: SUPER_ADMIN_NAV_SECTIONS,
  districtAdmin: DISTRICT_ADMIN_NAV_SECTIONS,
  unitAdmin: UNIT_ADMIN_NAV_SECTIONS,
  districtCommittee: DISTRICT_COMMITTEE_NAV_SECTIONS,
  unitCommittee: UNIT_COMMITTEE_NAV_SECTIONS,
  communityCoordinator: COMMUNITY_COORDINATOR_NAV_SECTIONS,
  committeeMember: COMMITTEE_MEMBER_NAV_SECTIONS,
};

const PANEL_BY_ROLE: Record<string, AdminPanel> = {
  [ROLE.SUPER_ADMIN]: 'superAdmin',
  [ROLE.DISTRICT_ADMIN]: 'districtAdmin',
  [ROLE.UNIT_ADMIN]: 'unitAdmin',
  [ROLE.DISTRICT_COMMITTEE_MEMBER]: 'districtCommittee',
  [ROLE.UNIT_COMMITTEE_MEMBER]: 'unitCommittee',
  [ROLE.COMMUNITY_COORDINATOR]: 'communityCoordinator',
  [ROLE.COMMITTEE_MEMBER]: 'committeeMember',
};

/** Resolves a role to its workspace, or null for plain members. */
export const panelForRole = (role: string | null): AdminPanel | null =>
  role ? (PANEL_BY_ROLE[role] ?? null) : null;

/** The signed-in role's own navigation, before any permission filtering. */
export const sectionsForRole = (role: string | null): NavSection[] => {
  const panel = panelForRole(role);
  return panel ? panelNavSections[panel] : [];
};
