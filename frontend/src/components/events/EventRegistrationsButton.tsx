import { useState } from 'react';
import { format } from 'date-fns';
import { UsersRound } from 'lucide-react';
import { Button, Modal } from '../ui';
import apiClient, { normalizeApiError, unwrap } from '../../services/api/apiClient';
import { refName, type EventRecord, type Ref } from '../../types';

interface Registration {
  _id: string;
  member: (Ref & { phone?: string }) | string | null;
  registeredAt: string;
}

interface RegistrationList {
  total: number;
  registrations: Registration[];
}

/**
 * "N registered" for an event that takes registrations; opens the list of
 * registrants. The API returns it only for events inside the caller's scope.
 */
export function EventRegistrationsButton({ event }: { event: EventRecord }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<RegistrationList | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!event.registrationRequired) return null;

  const show = async () => {
    setOpen(true);
    setData(null);
    setError(null);
    try {
      setData(unwrap(await apiClient.get<{ data: RegistrationList }>(`/events/${event._id}/registrations`)));
    } catch (caught) {
      setError(normalizeApiError(caught).message);
    }
  };

  const seats = event.capacity ? ` / ${event.capacity}` : '';

  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => void show()} aria-label={`Registrations for ${event.title}`}>
        <UsersRound className="h-3.5 w-3.5" aria-hidden />
        {event.registeredCount ?? 0}
        {seats}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Registrations" description={event.title} size="md">
        {error ? (
          <p className="text-sm text-danger">{error}</p>
        ) : data === null ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : data.total === 0 ? (
          <p className="text-sm text-muted">Nobody has registered yet.</p>
        ) : (
          <div className="max-h-80 overflow-y-auto rounded-lg border border-line">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-left text-xs text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Member</th>
                  <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">Contact</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Registered</th>
                </tr>
              </thead>
              <tbody>
                {data.registrations.map((row) => (
                  <tr key={row._id} className="border-t border-line">
                    <td className="px-3 py-2 text-slate-800">{refName(row.member) ?? '—'}</td>
                    <td className="hidden px-3 py-2 text-xs text-muted sm:table-cell">
                      {(typeof row.member === 'object' && (row.member?.phone || row.member?.email)) || '—'}
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-muted">
                      {format(new Date(row.registeredAt), 'MMM d, HH:mm')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.total > 0 && (
          <p className="mt-2 text-xs text-muted">
            {data.total} registered{event.capacity ? ` of ${event.capacity} seats` : ''}
          </p>
        )}
      </Modal>
    </>
  );
}

export default EventRegistrationsButton;
