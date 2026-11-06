import { lazy } from 'react';
import { ROLE } from '../../../types';
import { buildWorkspaceRoutes } from '../Workspaces/buildWorkspaceRoutes';

/**
 * Committee Member workspace. Read-only pages from the Unit Admin panel,
 * scoped by the API to the member's committee, with a committee-first
 * dashboard and an account page (committee members are not administrators,
 * so the administrator profile endpoint is closed to them).
 */
const U = {
  Dashboard: lazy(() => import('./Dashboard/pages/DashboardPage')),
  Profile: lazy(() => import('./Profile/pages/AccountPage')),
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

export const committeeMemberRoutes = buildWorkspaceRoutes({
  roles: [ROLE.COMMITTEE_MEMBER],
  pages: U,
});

export default committeeMemberRoutes;
