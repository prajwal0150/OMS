import { useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../ui';
import type { EventRecord } from '../../types';

export interface EventCalendarProps {
  events: EventRecord[];
  /** Called when an event chip is chosen (open details, edit, ...). */
  onSelect?: (event: EventRecord) => void;
  /** Month to show first; defaults to the month of the next event, or today. */
  initialMonth?: Date;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Every calendar day an event covers (multi-day events appear on each day). */
const coversDay = (event: EventRecord, day: Date): boolean => {
  const start = new Date(event.startDate);
  const end = event.endDate ? new Date(event.endDate) : start;
  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const dayEnd = new Date(dayStart.getTime() + 86_400_000 - 1);
  return start <= dayEnd && end >= dayStart;
};

/**
 * Month calendar of events. Keyboard and screen-reader friendly: each day
 * is a list item named with its date, each event a button. On small screens
 * the grid keeps seven columns and shows a dot per event; the agenda below
 * lists the selected day's events in full.
 */
export function EventCalendar({ events, onSelect, initialMonth }: EventCalendarProps) {
  const firstMonth = useMemo(() => {
    if (initialMonth) return startOfMonth(initialMonth);
    const now = new Date();
    const next = events
      .map((event) => new Date(event.startDate))
      .filter((date) => date >= new Date(now.getFullYear(), now.getMonth(), now.getDate()))
      .sort((a, b) => a.getTime() - b.getTime())[0];
    return startOfMonth(next ?? now);
  }, [events, initialMonth]);

  const [month, setMonth] = useState(firstMonth);
  const [selected, setSelected] = useState<Date | null>(null);

  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(month)),
        end: endOfWeek(endOfMonth(month)),
      }),
    [month],
  );

  const today = new Date();
  const eventsOn = (day: Date) => events.filter((event) => coversDay(event, day));
  const agendaDay = selected && isSameMonth(selected, month) ? selected : null;
  const agenda = agendaDay ? eventsOn(agendaDay) : [];

  return (
    <div className="rounded-lg border border-line bg-white p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <Button size="icon" variant="ghost" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Button>
        <p className="text-sm font-semibold text-secondary" aria-live="polite">
          {format(month, 'MMMM yyyy')}
        </p>
        <Button size="icon" variant="ghost" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month">
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-px text-center text-[11px] font-medium text-muted" aria-hidden>
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-1">
            {day}
          </span>
        ))}
      </div>

      <ol className="grid grid-cols-7 gap-px overflow-hidden rounded-lg bg-line">
        {days.map((day) => {
          const inMonth = isSameMonth(day, month);
          const dayEvents = eventsOn(day);
          const isToday = isSameDay(day, today);
          const isSelected = agendaDay !== null && isSameDay(day, agendaDay);
          return (
            <li
              key={day.toISOString()}
              aria-label={`${format(day, 'EEEE, MMMM d')}: ${dayEvents.length} event${dayEvents.length === 1 ? '' : 's'}`}
              className={`min-h-14 bg-white p-1 sm:min-h-20 ${inMonth ? '' : 'bg-slate-50 text-slate-400'} ${
                isSelected ? 'ring-2 ring-primary ring-inset' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => setSelected(day)}
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs focus-visible:outline-2 focus-visible:outline-primary ${
                  isToday ? 'bg-primary font-semibold text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
                aria-label={`Show events on ${format(day, 'MMMM d')}`}
              >
                {format(day, 'd')}
              </button>
              {/* Phones: one dot per event (up to 3); the agenda shows details. */}
              {dayEvents.length > 0 && (
                <span className="mt-1 flex justify-center gap-0.5 sm:hidden" aria-hidden>
                  {dayEvents.slice(0, 3).map((event) => (
                    <span key={event._id} className="h-1.5 w-1.5 rounded-full bg-primary" />
                  ))}
                </span>
              )}
              <ul className="mt-1 hidden space-y-0.5 sm:block">
                {dayEvents.slice(0, 2).map((event) => (
                  <li key={event._id}>
                    <button
                      type="button"
                      onClick={() => (onSelect ? onSelect(event) : setSelected(day))}
                      title={event.title}
                      className={`block w-full truncate rounded px-1 py-0.5 text-left text-[11px] font-medium focus-visible:outline-2 focus-visible:outline-primary ${
                        event.status === 'CANCELLED'
                          ? 'bg-slate-100 text-slate-500 line-through'
                          : 'bg-primary-soft text-primary hover:bg-primary/15'
                      }`}
                    >
                      {event.startTime ? `${event.startTime} ` : ''}
                      {event.title}
                    </button>
                  </li>
                ))}
                {dayEvents.length > 2 && (
                  <li>
                    <button
                      type="button"
                      onClick={() => setSelected(day)}
                      className="px-1 text-[11px] text-muted hover:text-primary"
                    >
                      +{dayEvents.length - 2} more
                    </button>
                  </li>
                )}
              </ul>
            </li>
          );
        })}
      </ol>

      {agendaDay && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-secondary">{format(agendaDay, 'EEEE, MMMM d')}</p>
          {agenda.length === 0 ? (
            <p className="mt-1 text-xs text-muted">No events on this day.</p>
          ) : (
            <ul className="mt-1 space-y-1">
              {agenda.map((event) => (
                <li key={event._id}>
                  <button
                    type="button"
                    onClick={() => onSelect?.(event)}
                    disabled={!onSelect}
                    className="flex w-full items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 text-left text-sm hover:border-primary/40 disabled:cursor-default disabled:hover:border-line"
                  >
                    <span className="w-12 shrink-0 text-xs text-muted">{event.startTime ?? 'All day'}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-800">{event.title}</span>
                    {event.location && <span className="hidden truncate text-xs text-muted sm:block">{event.location}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default EventCalendar;
