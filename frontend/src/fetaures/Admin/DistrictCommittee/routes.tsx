import { lazy } from 'react';
import { ROLE } from '../../../types';
import { buildWorkspaceRoutes } from '../Workspaces/buildWorkspaceRoutes';

/**
 * District Committee Member workspace. Shares the District Admin panel's
 * pages, because both work across one whole district; permissions hide the
 * management actions this role does not hold.
 */
const D = {
  Dashboard: lazy(() => import('../DistrictAdmin/Dashboard/pages/DashboardPage')),
  Profile: lazy(() => import('../DistrictAdmin/Profile/pages/ProfilePage')),
  Units: lazy(() => import('../DistrictAdmin/Units/pages/UnitsPage')),
  Communities: lazy(() => import('../DistrictAdmin/Communities/pages/CommunitiesPage')),
  Members: lazy(() => import('../DistrictAdmin/Members/pages/MembersPage')),
  MemberDetails: lazy(() => import('../DistrictAdmin/Members/pages/MemberDetailsPage')),
  Committees: lazy(() => import('../DistrictAdmin/Committees/pages/CommitteesPage')),
  Events: lazy(() => import('../DistrictAdmin/Events/pages/EventsPage')),
  Attendance: lazy(() => import('../DistrictAdmin/Attendance/pages/AttendancePage')),
  Announcements: lazy(() => import('../DistrictAdmin/Announcements/pages/AnnouncementsPage')),
  ContentFeed: lazy(() => import('../DistrictAdmin/Content/pages/ContentFeedPage')),
  CreateContent: lazy(() => import('../DistrictAdmin/Content/pages/CreateContentPage')),
  EditContent: lazy(() => import('../DistrictAdmin/Content/pages/EditContentPage')),
  ContentPreview: lazy(() => import('../DistrictAdmin/Content/pages/ContentPreviewPage')),
  Reports: lazy(() => import('../DistrictAdmin/Reports/pages/ReportsPage')),
};

export const districtCommitteeRoutes = buildWorkspaceRoutes({
  roles: [ROLE.DISTRICT_COMMITTEE_MEMBER],
  pages: D,
});

export default districtCommitteeRoutes;
