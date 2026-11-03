import { CalendarDays, List } from 'lucide-react';

export type EventView = 'list' | 'calendar';

/** Two-way switch between a list and the month calendar. */
export function ListCalendarToggle({ value, onChange }: { value: EventView; onChange: (view: EventView) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-white p-0.5" role="group" aria-label="View">
      {(['list', 'calendar'] as const).map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          aria-pressed={value === option}
          className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-primary ${
            value === option ? 'bg-primary-soft text-primary' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {option === 'list' ? <List className="h-3.5 w-3.5" aria-hidden /> : <CalendarDays className="h-3.5 w-3.5" aria-hidden />}
          {option === 'list' ? 'List' : 'Calendar'}
        </button>
      ))}
    </div>
  );
}

export default ListCalendarToggle;
