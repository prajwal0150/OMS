import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, CalendarDays, Clock, MapPin, UserRound, Users } from 'lucide-react';
import { Badge, ErrorState, LoadingState, statusTone } from '../../../../components/ui';
import { humanize, refName, type EventRecord } from '../../../../types';
import { resolveAssetUrl } from '../../../../services/api/httpClient';
import { Reveal, Stagger, StaggerItem } from '../../Layouts/components/PublicMotion';
import { usePublicDetail, usePublicList } from '../../hooks/usePublicData';
import { fetchEventsPublic, fetchPublicEventById } from '../../services/publicService';

const dayLabel = (value: string) => format(new Date(value), 'EEEE, MMMM d, yyyy');

/** "June 4, 2026" or "June 4 – 6, 2026" for multi-day events. */
const dateRange = (event: EventRecord): string => {
  if (!event.endDate || new Date(event.endDate).toDateString() === new Date(event.startDate).toDateString()) {
    return dayLabel(event.startDate);
  }
  return `${format(new Date(event.startDate), 'MMMM d')} – ${format(new Date(event.endDate), 'MMMM d, yyyy')}`;
};

/**
 * Public event details. The API only returns scheduled, ongoing and completed
 * events here; drafts and cancelled events answer 404.
 */
export function EventDetailsPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { data: event, loading, error, reload } = usePublicDetail(() => fetchPublicEventById(id));
  const more = usePublicList(fetchEventsPublic, { limit: 4 });

  if (loading) return <LoadingState label="Loading event..." />;
  if (error || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        <ErrorState title="Event not found" message={error ?? undefined} onRetry={reload} />
        <Link to="/" className="mt-3 inline-block text-sm text-primary hover:underline">
          Back to home
        </Link>
      </div>
    );
  }

  const where = [refName(event.community), refName(event.unit), refName(event.district)].filter(Boolean).join(' · ');
  const time = [event.startTime, event.endTime].filter(Boolean).join(' – ');
  const facts = [
    { icon: CalendarDays, label: 'Date', value: dateRange(event) },
    time ? { icon: Clock, label: 'Time', value: time } : null,
    event.location ? { icon: MapPin, label: 'Venue', value: event.location } : null,
    event.organizer ? { icon: UserRound, label: 'Organizer', value: event.organizer } : null,
    event.capacity ? { icon: Users, label: 'Capacity', value: `${event.capacity} people` } : null,
  ].filter((fact): fact is { icon: typeof CalendarDays; label: string; value: string } => fact !== null);
  const others = more.items.filter((item) => item._id !== event._id).slice(0, 3);

  return (
    <article className="mx-auto max-w-3xl px-4 py-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted hover:text-primary">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Back to home
      </Link>

      <Reveal>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge tone="primary">{humanize(event.type)}</Badge>
          <Badge tone="neutral">{humanize(event.level)}</Badge>
          <Badge tone={statusTone(event.status)}>{humanize(event.status)}</Badge>
        </div>
        <h1 className="mt-2 text-2xl font-semibold text-secondary">{event.title}</h1>
        {where && <p className="mt-1 text-xs text-muted">{where}</p>}
      </Reveal>

      {event.coverImage && (
        <Reveal y={24}>
          <img
            src={resolveAssetUrl(event.coverImage)}
            alt=""
            className="mt-4 aspect-[16/9] w-full rounded-lg border border-line object-cover"
          />
        </Reveal>
      )}

      <dl className="mt-4 grid gap-2 rounded-lg border border-line bg-white p-3 sm:grid-cols-2">
        {facts.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-start gap-2">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-sm text-slate-700">{value}</dd>
            </div>
          </div>
        ))}
      </dl>

      {event.registrationRequired && event.status === 'SCHEDULED' && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary-soft p-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-secondary">Registration required</p>
            <p className="text-xs text-muted">
              {event.registrationDeadline
                ? `Members register in the member portal until ${format(new Date(event.registrationDeadline), 'MMMM d, yyyy')}.`
                : 'Members register in the member portal before the event.'}
              {event.capacity ? ` ${Math.max(0, event.capacity - (event.registeredCount ?? 0))} of ${event.capacity} seats left.` : ''}
            </p>
          </div>
          <Link
            to="/portal/events"
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-white hover:bg-primary-hover"
          >
            Register in the portal
          </Link>
        </div>
      )}

      {event.description && (
        // Plain text: event descriptions are not run through the HTML sanitizer.
        <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-slate-700">{event.description}</p>
      )}

      {others.length > 0 && (
        <Reveal>
          <section className="mt-6">
            <h2 className="mb-2 text-base font-semibold text-secondary">More events</h2>
            <Stagger className="grid gap-3 sm:grid-cols-3" stagger={0.08}>
              {others.map((item) => (
                <StaggerItem key={item._id}>
                  <Link
                    to={`/events/${item._id}`}
                    className="block h-full rounded-lg border border-line bg-white p-3 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                  >
                    <p className="text-xs text-muted">{format(new Date(item.startDate), 'MMM d, yyyy')}</p>
                    <p className="mt-1 line-clamp-2 text-sm font-medium text-secondary">{item.title}</p>
                  </Link>
                </StaggerItem>
              ))}
            </Stagger>
          </section>
        </Reveal>
      )}
    </article>
  );
}

export default EventDetailsPage;
