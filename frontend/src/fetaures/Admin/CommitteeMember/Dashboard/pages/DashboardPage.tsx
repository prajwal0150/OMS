import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ShieldCheck, UserRound } from 'lucide-react';
import { Badge, Button, EmptyState, ErrorState, Section, Skeleton, statusTone } from '../../../../../components';
import { fetchCommittees } from '../../../UnitAdmin/Committees/services/committeeService';
import UnitDashboardPage from '../../../UnitAdmin/Dashboard/pages/DashboardPage';
import { normalizeApiError } from '../../../../../services/api/apiClient';
import { humanize, refName, type Committee } from '../../../../../types';

const dateOf = (value?: string) => (value ? format(new Date(value), 'd MMM yyyy') : null);

function CommitteeCard({ committee }: { committee: Committee }) {
  const positions = (committee.positions ?? []).filter((entry) => entry.active !== false);
  const where = refName(committee.community) ?? refName(committee.unit) ?? refName(committee.district);
  const term = [dateOf(committee.startDate), dateOf(committee.endDate)].filter(Boolean).join(' – ');

  return (
    <div className="rounded-lg border border-line bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-secondary">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
            {committee.name}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {humanize(committee.level)} committee{where ? ` · ${where}` : ''}
            {term ? ` · Term ${term}` : ''}
          </p>
        </div>
        <Badge tone={statusTone(committee.status)}>{humanize(committee.status)}</Badge>
      </div>
      {committee.description && <p className="mt-2 text-sm text-slate-600">{committee.description}</p>}
      {positions.length === 0 ? (
        <p className="mt-2 text-xs text-muted">No positions have been assigned yet.</p>
      ) : (
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {positions.map((entry) => (
            <li key={entry._id} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-sm">
              <UserRound className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
              <span className="min-w-0 truncate text-slate-700">{refName(entry.member) ?? 'Vacant'}</span>
              <span className="ml-auto shrink-0 text-xs text-muted">{humanize(entry.position)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Committee Member dashboard: the committee comes first (who holds which
 * position, the term, its status), followed by the shared scope-aware
 * statistics. `/committees` is narrowed by the API to the member's own
 * committee, so no client-side filtering is needed.
 */
export function DashboardPage() {
  const [committees, setCommittees] = useState<Committee[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Bumped by "Retry" to run the request again. */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchCommittees({ limit: 10 })
      .then((result) => {
        if (!cancelled) setCommittees(result.items);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(normalizeApiError(caught).message);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setError(null);
    setCommittees(null);
    setAttempt((value) => value + 1);
  };

  return (
    <div className="space-y-3">
      <Section
        title="My committee"
        description="Your committee, its term and who holds each position."
        actions={
          <Link to="/admin/committees">
            <Button variant="secondary" size="sm">
              Open committee
            </Button>
          </Link>
        }
      >
        {error ? (
          <ErrorState message={error} onRetry={retry} />
        ) : committees === null ? (
          <Skeleton className="h-28 w-full rounded-lg" />
        ) : committees.length === 0 ? (
          <EmptyState
            title="No committee assigned"
            description="Your account is not linked to a committee yet. Ask your unit or district administrator to assign one."
          />
        ) : (
          <div className="grid gap-3">
            {committees.map((committee) => (
              <CommitteeCard key={committee._id} committee={committee} />
            ))}
          </div>
        )}
      </Section>
      <UnitDashboardPage />
    </div>
  );
}

export default DashboardPage;
