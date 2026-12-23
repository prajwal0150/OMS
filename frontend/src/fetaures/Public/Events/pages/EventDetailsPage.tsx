import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { humanize, refName, type EventRecord } from '../../../../types';
import { resolveAssetUrl } from '../../../../services/api/httpClient';
import { FlowPage, PublicState } from '../../Layouts/components/publicSections';
import { usePublicDetail, usePublicList } from '../../hooks/usePublicData';
import { fetchEventsPublic, fetchPublicEventById } from '../../services/publicService';

/** "Thursday, 4 June 2026", or "4 June – 6 June 2026" for an event over several days. */
const dateRange = (event: EventRecord): string => {
  const start = new Date(event.startDate);
  if (!event.endDate || new Date(event.endDate).toDateString() === start.toDateString()) {
    return format(start, 'EEEE, d MMMM yyyy');
  }
  return `${format(start, 'd MMMM')} – ${format(new Date(event.endDate), 'd MMMM yyyy')}`;
};

/**
 * One public event. The API returns only scheduled, ongoing and completed
 * events here; drafts and cancelled events answer 404.
 */
export function EventDetailsPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { data: event, loading, error, reload } = usePublicDetail(() => fetchPublicEventById(id), [id]);
  const more = usePublicList(fetchEventsPublic, { limit: 4 });

  if (loading || error || !event) {
    return (
      <FlowPage narrow>
        <p className="flow__back">
          <Link className="link" to="/#latest">
            Latest from the district
          </Link>
        </p>
        <PublicState
          loading={loading}
          error={error ?? (event ? null : 'This event is not public, or the link is wrong.')}
          isEmpty={false}
          onRetry={reload}
        >
          {null}
        </PublicState>
      </FlowPage>
    );
  }

  const where = [refName(event.community), refName(event.unit), refName(event.district)].filter(Boolean).join(', ');
  const time = [event.startTime, event.endTime].filter(Boolean).join(' – ');
  const facts: Array<[string, string]> = [
    ['Date', dateRange(event)],
    ...(time ? [['Time', time] as [string, string]] : []),
    ...(event.location ? [['Venue', event.location] as [string, string]] : []),
    ...(event.organizer ? [['Organizer', event.organizer] as [string, string]] : []),
    ...(event.capacity ? [['Seats', `${event.capacity}`] as [string, string]] : []),
  ];
  const others = more.items.filter((item) => item._id !== event._id).slice(0, 3);
  const open = event.registrationRequired && event.status === 'SCHEDULED';
  const seatsLeft = event.capacity ? Math.max(0, event.capacity - (event.registeredCount ?? 0)) : null;

  return (
    <FlowPage narrow>
      <p className="flow__back">
        <Link className="link" to="/#latest">
          Latest from the district
        </Link>
      </p>

      <header className="flow__head">
        <p className="t-label">
          {humanize(event.type)} · {humanize(event.status)}
        </p>
        <h1>{event.title}</h1>
        {where && <p className="t-small muted">{where}</p>}
      </header>

      {event.coverImage && <img className="flow__cover" src={resolveAssetUrl(event.coverImage)} alt={event.title} />}

      <dl className="flow__facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {open && (
        <section className="flow__block stack-4" aria-labelledby="event-register">
          <h2 id="event-register">Registration for {event.title}</h2>
          <p>
            Members register in the member portal
            {event.registrationDeadline
              ? ` until ${format(new Date(event.registrationDeadline), 'd MMMM yyyy')}.`
              : ' before the event.'}
            {seatsLeft !== null ? ` ${seatsLeft} of ${event.capacity} seats are left.` : ''}
          </p>
          <div className="btn-row">
            <Link className="btn btn--primary" to="/portal/events">
              Register in the member portal
            </Link>
          </div>
        </section>
      )}

      {event.description && (
        // Plain text: event descriptions are not run through the HTML sanitizer.
        <div className="flow__body">
          <p style={{ whiteSpace: 'pre-line' }}>{event.description}</p>
        </div>
      )}

      {others.length > 0 && (
        <section className="flow__block" aria-labelledby="event-more">
          <h2 id="event-more">More events in Sunsari District</h2>
          <ul className="rows rows--dated">
            {others.map((item) => (
              <li key={item._id}>
                <span className="rows__meta">{format(new Date(item.startDate), 'd MMM')}</span>
                <Link className="rows__name" to={`/events/${item._id}`}>
                  {item.title}
                </Link>
                <span className="rows__value rows__meta">{item.location ?? humanize(item.level)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </FlowPage>
  );
}

export default EventDetailsPage;
