import { useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { CalendarDays, CheckCircle2, Clock, MapPin } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  Skeleton,
  statusTone,
} from '../../../../components/ui';
import { MemberToolbar } from '../../components/MemberToolbar';
import { usePortalList } from '../../hooks/usePortalData';
import {
  cancelEventRegistration,
  fetchMyEvents,
  registerForEvent,
} from '../../services/memberPortalService';
import { humanize, type EventRecord } from '../../../../types';
import { normalizeApiError } from '../../../../services/api/apiClient';
import { EventCalendar } from '../../../../components/events/EventCalendar';
import { ListCalendarToggle, type EventView } from '../../../../components/events/ListCalendarToggle';

/** Why registration is not possible right now, or null when it is open. */
const registrationBlocker = (event: EventRecord): string | null => {
  if (event.status !== 'SCHEDULED') return 'Registration is closed';
  const now = new Date();
  if (new Date(event.startDate) < now) return 'This event has started';
  if (event.registrationDeadline && new Date(event.registrationDeadline) < now) return 'Registration closed';
  if (event.capacity && (event.registeredCount ?? 0) >= event.capacity) return 'Fully booked';
  return null;
};

function RegistrationControl({ event, onChanged }: { event: EventRecord; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  if (!event.registrationRequired) return null;

  const act = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      onChanged();
    } catch (error) {
      // Server answers win: e.g. someone took the last seat meanwhile.
      toast.error(normalizeApiError(error).message);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const seatsLeft = event.capacity ? Math.max(0, event.capacity - (event.registeredCount ?? 0)) : null;
  const started = new Date(event.startDate) < new Date();

  if (event.myRegistration) {
    return (
      <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
        <Badge tone="success">
          <CheckCircle2 className="h-3 w-3" aria-hidden /> Registered
        </Badge>
        {!started && (
          <Button
            size="sm"
            variant="ghost"
            loading={busy}
            onClick={() => void act(() => cancelEventRegistration(event._id), 'Your registration was cancelled.')}
          >
            Cancel registration
          </Button>
        )}
      </div>
    );
  }

  const blocker = registrationBlocker(event);
  return (
    <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
      {blocker ? (
        <span className="text-xs text-muted">{blocker}</span>
      ) : (
        <Button
          size="sm"
          loading={busy}
          onClick={() => void act(() => registerForEvent(event._id), 'You are registered.')}
        >
          Register
        </Button>
      )}
      {seatsLeft !== null && !blocker && (
        <span className="text-[11px] text-muted">
          {seatsLeft} seat{seatsLeft === 1 ? '' : 's'} left
        </span>
      )}
    </div>
  );
}

export function MyEventsPage() {
  const { items, pagination, loading, error, setPage, search, setSearch, refresh } =
    usePortalList<EventRecord>(fetchMyEvents);
  const [view, setView] = useState<EventView>('list');

  return (
    <div>
      <MemberToolbar
        title="My events"
        description="Events you can attend, open to your community or scheduled for your unit."
        search={search}
        onSearchChange={setSearch}
      />

      <div className="mb-3">
        <ListCalendarToggle value={view} onChange={setView} />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card padding="none">
          <EmptyState
            title="No events yet"
            description="Events relevant to your unit and community will appear here."
            icon={<CalendarDays className="h-5 w-5" />}
          />
        </Card>
      ) : view === 'calendar' ? (
        <EventCalendar events={items} />
      ) : (
        <div className="space-y-2">
          {items.map((event) => (
            <Card key={event._id} className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex w-14 shrink-0 items-center justify-center rounded-lg bg-primary p-2 text-center text-white">
                <div>
                  <p className="text-lg leading-none font-semibold">
                    {format(new Date(event.startDate), 'dd')}
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase">
                    {format(new Date(event.startDate), 'MMM')}
                  </p>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-secondary">{event.title}</h3>
                  <Badge tone="primary">{humanize(event.type)}</Badge>
                  <Badge tone={statusTone(event.status)}>{humanize(event.status)}</Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted">{event.description}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span className="flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" aria-hidden />
                    {format(new Date(event.startDate), 'MMMM d, yyyy')}
                  </span>
                  {event.startTime && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden />
                      {event.startTime}
                    </span>
                  )}
                  {event.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" aria-hidden />
                      {event.location}
                    </span>
                  )}
                </div>
              </div>
              <RegistrationControl event={event} onChanged={refresh} />
            </Card>
          ))}
        </div>
      )}

      <Pagination meta={pagination?.pagination} onPageChange={setPage} itemLabel="events" />
    </div>
  );
}

export default MyEventsPage;
