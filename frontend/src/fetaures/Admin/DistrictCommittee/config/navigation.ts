import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  FileText,
  IdCard,
  LayoutDashboard,
  Megaphone,
  Network,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { PERMISSIONS } from '../../../../types';
import type { NavSection } from '../../Layouts/config/navigation';

/**
 * District Committee Member navigation.
 *
 * District-wide read access plus event, attendance, content and announcement
 * authoring. Member, unit and committee management, administrators and the
 * review queue are absent: the role holds none of those permissions.
 */
export const DISTRICT_COMMITTEE_NAV_SECTIONS: NavSection[] = [
  {
    items: [{ label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true }],
  },
  {
    heading: 'Organization',
    items: [
      { label: 'Units', to: '/admin/units', icon: Network, permissions: [PERMISSIONS.UNIT_VIEW] },
      {
        label: 'Communities',
        to: '/admin/communities',
        icon: UsersRound,
        permissions: [PERMISSIONS.COMMUNITY_VIEW],
      },
    ],
  },
  {
    heading: 'People',
    items: [
      { label: 'Members', to: '/admin/members', icon: IdCard, permissions: [PERMISSIONS.MEMBER_VIEW] },
      {
        label: 'Committees',
        to: '/admin/committees',
        icon: ShieldCheck,
        permissions: [PERMISSIONS.COMMITTEE_VIEW],
      },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { label: 'Events', to: '/admin/events', icon: CalendarDays, permissions: [PERMISSIONS.EVENT_VIEW] },
      {
        label: 'Attendance',
        to: '/admin/attendance',
        icon: ClipboardCheck,
        permissions: [PERMISSIONS.ATTENDANCE_VIEW],
      },
      {
        label: 'Announcements',
        to: '/admin/announcements',
        icon: Megaphone,
        permissions: [PERMISSIONS.ANNOUNCEMENT_VIEW],
      },
    ],
  },
  {
    heading: 'Content',
    items: [{ label: 'Content', to: '/admin/content', icon: FileText, permissions: [PERMISSIONS.CONTENT_VIEW] }],
  },
  {
    heading: 'Insight',
    items: [{ label: 'Reports', to: '/admin/reports', icon: BarChart3, permissions: [PERMISSIONS.REPORT_VIEW] }],
  },
];

export default DISTRICT_COMMITTEE_NAV_SECTIONS;
