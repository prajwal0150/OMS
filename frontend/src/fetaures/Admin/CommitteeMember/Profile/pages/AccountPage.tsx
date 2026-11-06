import { Link } from 'react-router-dom';
import { IdCard, KeyRound } from 'lucide-react';
import { Badge, Button, DescriptionList, PageHeader, Section, statusTone } from '../../../../../components';
import { useAuthState } from '../../../../Auth/hooks/useAuth';
import { ROLE_LABEL, humanize } from '../../../../../types';

/**
 * Committee Member account page.
 *
 * Committee members are not administrators, so `/administrators/me` is closed
 * to them. Their account identity comes from the session, and personal
 * details (phone, address, photo) are maintained on their member record
 * through the member portal - the only place a non-administrator may edit
 * their own information.
 */
export function AccountPage() {
  const { user, displayName } = useAuthState();
  if (!user) return null;

  return (
    <div className="space-y-3">
      <PageHeader title="My account" description="Your sign-in details and organizational assignment." />
      <Section title="Account">
        <DescriptionList
          items={[
            { label: 'Name', value: displayName },
            { label: 'Email', value: user.email },
            { label: 'Role', value: ROLE_LABEL[user.role] },
            {
              label: 'Status',
              value: <Badge tone={statusTone(user.status)}>{humanize(user.status)}</Badge>,
            },
          ]}
        />
        <p className="mt-3 text-xs text-muted">
          Your role, committee and status are assigned by an administrator and cannot be changed here.
        </p>
      </Section>
      <div className="flex flex-wrap gap-2">
        <Link to="/change-password">
          <Button variant="secondary" size="sm">
            <KeyRound className="h-3.5 w-3.5" aria-hidden />
            Change password
          </Button>
        </Link>
        {user.member && (
          <Link to="/portal/profile">
            <Button variant="secondary" size="sm">
              <IdCard className="h-3.5 w-3.5" aria-hidden />
              Edit my member profile
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}

export default AccountPage;
