import { ApiError } from '../../utils/ApiError';
import { refId } from '../../utils/strings';
import type { AuthUser } from '../../types/auth';
import { memberRepository } from './member.repository';
import { committeeRepository } from '../committees/committee.repository';

/**
 * Where a member account belongs, as plain ids: the basis of every "addressed
 * to me" rule in the member portal (announcements, content, documents, events)
 * and of notification targeting.
 *
 * Repositories populate references, so every id is normalised with `refId`
 * before it goes into a filter.
 */
export interface MemberAudience {
  memberId: string;
  district?: string;
  unit?: string;
  communities: string[];
  /** Committees in which the member holds a position. */
  committees: string[];
}

export const resolveMemberAudience = async (user: AuthUser): Promise<MemberAudience> => {
  if (!user.member) throw ApiError.forbidden('No member profile linked to this account');
  const member = await memberRepository.findById(String(user.member));
  if (!member) throw ApiError.forbidden('No member profile linked to this account');

  const committees = await committeeRepository.findForMember(String(member._id));
  return {
    memberId: String(member._id),
    district: refId(member.district),
    unit: refId(member.unit),
    communities: (member.communities ?? []).map(refId).filter((id): id is string => Boolean(id)),
    committees: committees.map((committee) => String(committee._id)),
  };
};

/**
 * `$or` conditions for records with a `visibility` field (content, documents):
 * public and members-only, plus district / unit / community / committee
 * records of the member's own assignments.
 */
export const visibilityConditions = (
  audience: MemberAudience,
  visibility: Record<'PUBLIC' | 'MEMBERS_ONLY' | 'DISTRICT_ONLY' | 'UNIT_ONLY' | 'COMMUNITY_ONLY' | 'COMMITTEE_ONLY', string>,
): Record<string, unknown>[] => {
  const conditions: Record<string, unknown>[] = [
    { visibility: { $in: [visibility.PUBLIC, visibility.MEMBERS_ONLY] } },
  ];
  if (audience.district) {
    conditions.push({ visibility: visibility.DISTRICT_ONLY, district: audience.district });
  }
  if (audience.unit) conditions.push({ visibility: visibility.UNIT_ONLY, unit: audience.unit });
  if (audience.communities.length > 0) {
    conditions.push({ visibility: visibility.COMMUNITY_ONLY, community: { $in: audience.communities } });
  }
  if (audience.committees.length > 0) {
    conditions.push({ visibility: visibility.COMMITTEE_ONLY, committee: { $in: audience.committees } });
  }
  return conditions;
};
