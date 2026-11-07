import { lazy } from 'react';
import { ROLE } from '../../../types';
import { buildWorkspaceRoutes } from '../Workspaces/buildWorkspaceRoutes';

/**
 * Community Coordinator workspace. Reuses the Unit Admin panel's pages; the API
 * narrows every list to the coordinator's community, and coordinators may
 * register and edit that community's members.
 */
const U = {
  Dashboard: lazy(() => import('../UnitAdmin/Dashboard/pages/DashboardPage')),
  Profile: lazy(() => import('../UnitAdmin/Profile/pages/ProfilePage')),
  Communities: lazy(() => import('../UnitAdmin/Communities/pages/CommunitiesPage')),
  Members: lazy(() => import('../UnitAdmin/Members/pages/MembersPage')),
  MemberDetails: lazy(() => import('../UnitAdmin/Members/pages/MemberDetailsPage')),
  AddMember: lazy(() => import('../UnitAdmin/Members/pages/AddMemberPage')),
  EditMember: lazy(() => import('../UnitAdmin/Members/pages/EditMemberPage')),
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

export const communityCoordinatorRoutes = buildWorkspaceRoutes({
  roles: [ROLE.COMMUNITY_COORDINATOR],
  pages: U,
});

export default communityCoordinatorRoutes;
