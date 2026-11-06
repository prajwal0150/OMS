import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  FileText,
  IdCard,
  LayoutDashboard,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';
import { PERMISSIONS } from '../../../../types';
import type { NavSection } from '../../Layouts/config/navigation';

/**
 * Committee Member navigation.
 *
 * A read-only workspace around one committee: its positions, the members and
 * events in its scope, and the reports it may view. Committee members are not
 * administrators, so nothing here creates or edits records.
 */
export const COMMITTEE_MEMBER_NAV_SECTIONS: NavSection[] = [
  {
    items: [{ label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true }],
  },
  {
    heading: 'My committee',
    items: [
      {
        label: 'Committee',
        to: '/admin/committees',
        icon: ShieldCheck,
        permissions: [PERMISSIONS.COMMITTEE_VIEW],
      },
      { label: 'Members', to: '/admin/members', icon: IdCard, permissions: [PERMISSIONS.MEMBER_VIEW] },
    ],
  },
  {
    heading: 'Activity',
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

export default COMMITTEE_MEMBER_NAV_SECTIONS;
