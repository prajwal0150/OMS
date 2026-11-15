import type { ComponentType, ReactNode } from 'react';
import { Navigate, Route } from 'react-router-dom';
import { ProtectedRoute } from '../../Auth/routeGuards/AuthGuards';
import AdminLayout from '../Layouts/pages/AdminLayout';
import NotificationsPage from '../../Notifications/pages/NotificationsPage';
import { PERMISSIONS } from '../../../types';

/**
 * Route table builder for the staff workspaces that have no feature copies of
 * their own: District Committee Member, Unit Committee Member, Community
 * Coordinator and Committee Member.
 *
 * These roles do the same kinds of work as a district or unit admin, with
 * fewer permissions and a narrower scope. Rather than duplicating every
 * feature a fifth to eighth time, each workspace reuses the pages of the panel
 * whose scope it shares:
 *
 * - the pages are already scope-aware (the API filters by the caller's
 *   district / unit / community / committee in MongoDB), and
 * - every action button inside them is gated on a permission, so a role that
 *   cannot create members simply sees no "Add member" button.
 *
 * Each route is still guarded on the permission the page needs, and the
 * backend re-checks permissions and scope on every request.
 */
type Page = ComponentType;

export interface WorkspacePages {
  Dashboard: Page;
  Profile: Page;
  Units?: Page;
  Communities?: Page;
  Members?: Page;
  MemberDetails?: Page;
  AddMember?: Page;
  EditMember?: Page;
  Committees?: Page;
  Events?: Page;
  Attendance?: Page;
  Announcements?: Page;
  ContentFeed?: Page;
  CreateContent?: Page;
  EditContent?: Page;
  ContentPreview?: Page;
  Reports?: Page;
}

export interface WorkspaceRouteOptions {
  /** The role(s) this workspace belongs to. */
  roles: string[];
  pages: WorkspacePages;
}

const guarded = (permission: string, Component: Page): ReactNode => (
  <ProtectedRoute permissions={[permission]}>
    <Component />
  </ProtectedRoute>
);

/** Only the routes whose page exists are mounted. */
const optional = (path: string, permission: string, Component?: Page) =>
  Component ? <Route path={path} element={guarded(permission, Component)} /> : null;

export function buildWorkspaceRoutes({ roles, pages }: WorkspaceRouteOptions) {
  const { Dashboard, Profile } = pages;
  return (
    <Route
      path="/admin"
      element={
        <ProtectedRoute roles={roles}>
          <AdminLayout />
        </ProtectedRoute>
      }
    >
      <Route index element={<Dashboard />} />
      {optional('units', PERMISSIONS.UNIT_VIEW, pages.Units)}
      {optional('communities', PERMISSIONS.COMMUNITY_VIEW, pages.Communities)}
      {optional('members', PERMISSIONS.MEMBER_VIEW, pages.Members)}
      {optional('members/new', PERMISSIONS.MEMBER_CREATE, pages.AddMember)}
      {optional('members/:id/edit', PERMISSIONS.MEMBER_UPDATE, pages.EditMember)}
      {optional('members/:id', PERMISSIONS.MEMBER_VIEW, pages.MemberDetails)}
      {optional('committees', PERMISSIONS.COMMITTEE_VIEW, pages.Committees)}
      {optional('events', PERMISSIONS.EVENT_VIEW, pages.Events)}
      {optional('attendance', PERMISSIONS.ATTENDANCE_VIEW, pages.Attendance)}
      {optional('announcements', PERMISSIONS.ANNOUNCEMENT_VIEW, pages.Announcements)}
      {optional('content', PERMISSIONS.CONTENT_VIEW, pages.ContentFeed)}
      {optional('content/new', PERMISSIONS.CONTENT_CREATE, pages.CreateContent)}
      {optional('content/:id/edit', PERMISSIONS.CONTENT_UPDATE, pages.EditContent)}
      {optional('content/:id/preview', PERMISSIONS.CONTENT_VIEW, pages.ContentPreview)}
      {optional('reports', PERMISSIONS.REPORT_VIEW, pages.Reports)}
      <Route path="profile" element={<Profile />} />
      <Route path="notifications" element={<NotificationsPage />} />
      {/* Dashboard tiles link to every module; send links to a module this
          workspace lacks back to the dashboard instead of a blank 404. */}
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Route>
  );
}

export default buildWorkspaceRoutes;
