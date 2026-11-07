import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  FileText,
  IdCard,
  LayoutDashboard,
  Megaphone,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { PERMISSIONS } from '../../../../types';
import type { NavSection } from '../../Layouts/config/navigation';

/**
 * Community Coordinator navigation.
 *
 * A coordinator runs one community inside one unit: they register and edit
 * its members, organise its events, take attendance and publish to it. The
 * API narrows every list to the assigned community.
 */
export const COMMUNITY_COORDINATOR_NAV_SECTIONS: NavSection[] = [
  {
    items: [{ label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true }],
  },
  {
    heading: 'My community',
    items: [
      {
        label: 'Community',
        to: '/admin/communities',
        icon: UsersRound,
        permissions: [PERMISSIONS.COMMUNITY_VIEW],
      },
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
      { label: 'Content', to: '/admin/content', icon: FileText, permissions: [PERMISSIONS.CONTENT_VIEW] },
    ],
  },
  {
    heading: 'Insight',
    items: [{ label: 'Reports', to: '/admin/reports', icon: BarChart3, permissions: [PERMISSIONS.REPORT_VIEW] }],
  },
];

export default COMMUNITY_COORDINATOR_NAV_SECTIONS;
