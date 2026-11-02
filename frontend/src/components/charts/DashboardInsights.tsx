import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { ChevronRight, Network, UsersRound } from 'lucide-react';
import { Card } from '../ui';
import { getList } from '../../services/api/apiClient';
import { ACTIVITY_RAMP, EMPTY_CELL, STATUS_COLORS } from './chartColors';
import {
  refId,
  refName,
  type Breakdown,
  type Community,
  type DashboardData,
  type MemberStatusSummary,
  type Unit,
} from '../../types';

/*
 * Colours, validated with the dataviz palette script (light surface #fff):
 * - Status (part-to-whole, in this order so red only touches grey): green,
 *   amber, slate, red. Green↔amber sits in the CVD 6–8 band, so every segment
 *   is separated by a 2px gap and named with its count and share in text.
 * - Activity ramp (ordinal, one hue): all four steps pass monotone lightness,
 *   step gaps and light-end contrast. Zero days use a neutral empty cell.
 */


const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function InsightCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card padding="sm" className="min-w-0">
      <p className="text-sm font-semibold text-secondary">{title}</p>
      {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      <div className="mt-3">{children}</div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */


export interface Segment {
  key: string;
  label: string;
  value: number;
  color: string;
}

/**
 * Part-to-whole as one bar with 2px gaps, plus a legend naming every part
 * with its count and share - identity never rests on colour alone.
 */
export function SegmentedBar({ segments, emptyMessage }: { segments: Segment[]; emptyMessage: string }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  if (total === 0) return <p className="py-6 text-center text-sm text-muted">{emptyMessage}</p>;

  return (
    <div>
      <div
        className="flex h-3 w-full gap-0.5 overflow-hidden rounded-lg"
        role="img"
        aria-label={segments.map((segment) => `${segment.label} ${segment.value}`).join(', ')}
      >
        {segments.map((segment) =>
          segment.value === 0 ? null : (
            <span
              key={segment.key}
              title={`${segment.label}: ${segment.value} (${percent(segment.value, total)}%)`}
              className="h-full first:rounded-l-lg last:rounded-r-lg"
              style={{ width: `${(segment.value / total) * 100}%`, backgroundColor: segment.color }}
            />
          ),
        )}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center gap-2 text-xs">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: segment.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-slate-600">{segment.label}</span>
            <span className="font-medium text-slate-800">{segment.value}</span>
            <span className="w-9 text-right text-muted">{percent(segment.value, total)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Active vs inactive (and pending / suspended) members. */
export function MembershipStatusBar({ summary }: { summary: MemberStatusSummary }) {
  return (
    <SegmentedBar
      emptyMessage="No members recorded yet."
      segments={[
        { key: 'active', label: 'Active', value: summary.active ?? 0, color: STATUS_COLORS.good },
        { key: 'pending', label: 'Pending', value: summary.pending ?? 0, color: STATUS_COLORS.warning },
        { key: 'inactive', label: 'Inactive', value: summary.inactive ?? 0, color: STATUS_COLORS.neutral },
        { key: 'suspended', label: 'Suspended', value: summary.suspended ?? 0, color: STATUS_COLORS.critical },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */

/** Attendance rate of recent events: present out of everyone recorded. */
export function EventParticipation({ rows }: { rows: DashboardData['charts']['eventParticipation'] }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted">No attendance recorded yet.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((row, index) => {
        const rate = percent(row.present, row.total);
        return (
          <li key={row._id ?? `${row.title}-${index}`}>
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="min-w-0 truncate font-medium text-slate-700">{row.title}</span>
              <span className="shrink-0 text-muted">
                {row.present} of {row.total} · <span className="font-medium text-slate-800">{rate}%</span>
              </span>
            </div>
            {/* Track is context (everyone recorded); the fill is the one series. */}
            <div
              className="mt-1 h-2 w-full overflow-hidden rounded-lg bg-slate-100"
              role="img"
              aria-label={`${row.title}: ${row.present} present of ${row.total}`}
            >
              <div className="h-full rounded-lg bg-primary" style={{ width: `${rate}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */

const DAY = 24 * 60 * 60 * 1000;
const WEEKS = 26;

/**
 * Calendar heatmap of daily check-ins, one column per week (oldest left),
 * Sunday at the top. Dates are UTC days, matching the API series.
 */
export function ActivityCalendar({ rows }: { rows: Array<{ date: string; count: number }> }) {
  const [showTable, setShowTable] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // On narrow screens the grid scrolls; start at the newest week, not the oldest.
  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollLeft = node.scrollWidth;
  }, [rows]);

  const { weeks, max, total, active } = useMemo(() => {
    const counts = new Map(rows.map((row) => [row.date, row.count]));
    const today = new Date();
    const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    // Start on the Sunday WEEKS-1 weeks before this week's Sunday.
    const start = end - (new Date(end).getUTCDay() + (WEEKS - 1) * 7) * DAY;
    const grid: Array<Array<{ date: string; count: number; future: boolean }>> = [];
    for (let week = 0; week < WEEKS; week += 1) {
      const column = [];
      for (let day = 0; day < 7; day += 1) {
        const time = start + (week * 7 + day) * DAY;
        const date = new Date(time).toISOString().slice(0, 10);
        column.push({ date, count: counts.get(date) ?? 0, future: time > end });
      }
      grid.push(column);
    }
    const values = rows.map((row) => row.count);
    return {
      weeks: grid,
      max: values.length > 0 ? Math.max(...values) : 0,
      total: values.reduce((sum, value) => sum + value, 0),
      active: rows.filter((row) => row.count > 0),
    };
  }, [rows]);

  const shade = (count: number) =>
    count <= 0 || max === 0 ? EMPTY_CELL : ACTIVITY_RAMP[Math.min(3, Math.ceil((count / max) * 4) - 1)];
  const dayLabel = (date: string) => format(new Date(`${date}T00:00:00Z`), 'EEE, MMM d');

  return (
    <div>
      <p className="text-xs text-muted">
        <span className="font-medium text-slate-800">{total}</span> check-ins on{' '}
        <span className="font-medium text-slate-800">{active.length}</span> days in the last {WEEKS} weeks
      </p>
      <div ref={scroller} className="mt-2 overflow-x-auto">
        <div className="flex w-max gap-[3px]" role="img" aria-label={`Daily check-ins, last ${WEEKS} weeks`}>
          {weeks.map((column) => (
            <div key={column[0]!.date} className="flex flex-col gap-[3px]">
              {column.map((cell) =>
                cell.future ? (
                  <span key={cell.date} className="h-3 w-3" aria-hidden />
                ) : (
                  <span
                    key={cell.date}
                    title={`${dayLabel(cell.date)}: ${cell.count} check-in${cell.count === 1 ? '' : 's'}`}
                    className="h-3 w-3 rounded-[3px]"
                    style={{ backgroundColor: shade(cell.count) }}
                  />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-[11px] text-muted" aria-hidden>
          Less
          {[EMPTY_CELL, ...ACTIVITY_RAMP].map((color) => (
            <span key={color} className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: color }} />
          ))}
          More
        </span>
        <button
          type="button"
          onClick={() => setShowTable((value) => !value)}
          aria-expanded={showTable}
          className="text-xs text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {showTable ? 'Hide table' : 'View as table'}
        </button>
      </div>
      {showTable && (
        <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-line">
          {active.length === 0 ? (
            <p className="p-3 text-xs text-muted">No check-ins in this period.</p>
          ) : (
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-slate-50 text-left text-muted">
                <tr>
                  <th scope="col" className="px-3 py-1.5 font-medium">Day</th>
                  <th scope="col" className="px-3 py-1.5 text-right font-medium">Check-ins</th>
                </tr>
              </thead>
              <tbody>
                {[...active].reverse().map((row) => (
                  <tr key={row.date} className="border-t border-line">
                    <td className="px-3 py-1.5 text-slate-700">{dayLabel(row.date)}</td>
                    <td className="px-3 py-1.5 text-right font-medium text-slate-800">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** A community's unit id, whether the reference is populated or not. */
const parentUnitId = (community: Community): string | undefined => refId(community.unit);

/**
 * District → units → communities, with member counts from the dashboard
 * breakdowns. Lists come from the scoped API, so each role sees its own branch.
 */
export function OrgHierarchy({ membersByUnit, membersByCommunity }: {
  membersByUnit: Breakdown[];
  membersByCommunity: Breakdown[];
}) {
  const [units, setUnits] = useState<Unit[] | null>(null);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getList<Unit>('/units', { limit: 100 }), getList<Community>('/communities', { limit: 200 })])
      .then(([unitList, communityList]) => {
        if (cancelled) return;
        setUnits(unitList.items);
        setCommunities(communityList.items);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const unitCount = new Map(membersByUnit.map((row) => [row.key, row.count]));
  const communityCount = new Map(membersByCommunity.map((row) => [row.key, row.count]));

  if (failed) return <p className="py-6 text-center text-sm text-muted">The structure could not be loaded.</p>;
  if (units === null) return <div className="h-24 animate-pulse rounded-lg bg-slate-100" />;
  if (units.length === 0) return <p className="py-6 text-center text-sm text-muted">No units in your scope.</p>;

  const districtName = refName(units[0]!.district) ?? 'District';
  const unitIds = new Set(units.map((unit) => unit._id));
  const districtWide = communities.filter((community) => {
    const parent = parentUnitId(community);
    return !parent || !unitIds.has(parent);
  });

  return (
    <div className="text-sm">
      <p className="flex items-center gap-1.5 font-semibold text-secondary">
        <Network className="h-4 w-4 text-primary" aria-hidden />
        {districtName}
      </p>
      <ul className="mt-2 space-y-2 border-l border-line pl-3">
        {units.map((unit) => {
          const children = communities.filter((community) => parentUnitId(community) === unit._id);
          return (
            <li key={unit._id}>
              <p className="flex items-center gap-1.5 text-slate-800">
                <ChevronRight className="h-3.5 w-3.5 text-muted" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium">{unit.name}</span>
                <span className="shrink-0 text-xs text-muted">{unitCount.get(unit._id) ?? 0} members</span>
              </p>
              {children.length > 0 && (
                <ul className="mt-1 space-y-1 border-l border-dashed border-line pl-3 ml-1.5">
                  {children.map((community) => (
                    <li key={community._id} className="flex items-center gap-1.5 text-xs text-slate-600">
                      <UsersRound className="h-3 w-3 text-muted" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{community.name}</span>
                      <span className="shrink-0 text-muted">{communityCount.get(community._id) ?? 0}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {districtWide.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          District-wide communities: {districtWide.map((community) => community.name).join(', ')}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** The insight row added to every scope-aware dashboard. */
export function DashboardInsights({ data }: { data: DashboardData }) {
  const charts = data.charts;
  return (
    // grid-cols-1 = minmax(0, 1fr): without it the implicit column sizes to
    // the heatmap's width and every card overflows a phone screen.
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <InsightCard title="Membership status" description="Share of members by account status.">
        <MembershipStatusBar summary={data.members} />
      </InsightCard>
      <InsightCard title="Event participation" description="Present out of everyone recorded, recent events.">
        <EventParticipation rows={charts.eventParticipation ?? []} />
      </InsightCard>
      <InsightCard title="Activity calendar" description="Daily attendance check-ins (present or late).">
        <ActivityCalendar rows={charts.activityCalendar ?? []} />
      </InsightCard>
      <InsightCard title="Organizational structure" description="Units and communities in your scope, with members.">
        <OrgHierarchy
          membersByUnit={charts.membersByUnit ?? []}
          membersByCommunity={charts.membersByCommunity ?? []}
        />
      </InsightCard>
    </div>
  );
}

export default DashboardInsights;
