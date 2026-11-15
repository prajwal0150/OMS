import { lazy } from 'react';
import { ROLE } from '../../../types';
import { buildWorkspaceRoutes } from '../Workspaces/buildWorkspaceRoutes';

/**
 * Unit Committee Member workspace. Shares the Unit Admin panel's pages, because
 * both are scoped to one unit; permissions hide the management actions this
 * role does not hold.
 */
const U = {
  Dashboard: lazy(() => import('../UnitAdmin/Dashboard/pages/DashboardPage')),
  Profile: lazy(() => import('../UnitAdmin/Profile/pages/ProfilePage')),
  Communities: lazy(() => import('../UnitAdmin/Communities/pages/CommunitiesPage')),
  Members: lazy(() => import('../UnitAdmin/Members/pages/MembersPage')),
  MemberDetails: lazy(() => import('../UnitAdmin/Members/pages/MemberDetailsPage')),
  Committees: lazy(() => import('../UnitAdmin/Committees/pages/CommitteesPage')),
  Events: lazy(() => import('../UnitAdmin/Events/pages/EventsPage')),
  Attendance: lazy(() => import('../UnitAdmin/Attendance/pages/AttendancePage')),
  Announcements: lazy(() => import('../UnitAdmin/Announcements/pages/AnnouncementsPage')),
  ContentFeed: lazy(() => import('../UnitAdmin/Content/pages/ContentFeedPage')),
  CreateContent: lazy(() => import('../UnitAdmin/Content/pages/CreateContentPage')),
  EditContent: lazy(() => import('../UnitAdmin/Content/pages/EditContentPage')),
  ContentPreview: lazy(() => import('../UnitAdmin/Content/pages/ContentPreviewPage')),
  Reports: lazy(() => import('../UnitAdmin/Reports/pages/ReportsPage')),
};

export const unitCommitteeRoutes = buildWorkspaceRoutes({
  roles: [ROLE.UNIT_COMMITTEE_MEMBER],
  pages: U,
});

export default unitCommitteeRoutes;
