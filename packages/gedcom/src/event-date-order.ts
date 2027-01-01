import type { CalendarDate, EventDate } from './family-tree.js';

/** The day standing for an event date when ordering events: its date, or the start of a range. */
export function eventDateSortKey(date: EventDate): CalendarDate | undefined {
  switch (date.kind) {
    case 'between':
    case 'fromTo':
      return date.start;
    case 'unparsed':
      return undefined;
    default:
      return date.date;
  }
}

/** Orders calendar dates; a partial date comes before the full dates it contains. */
export function compareCalendarDates(a: CalendarDate, b: CalendarDate): number {
  return a.year - b.year || (a.month ?? 0) - (b.month ?? 0) || (a.day ?? 0) - (b.day ?? 0);
}
