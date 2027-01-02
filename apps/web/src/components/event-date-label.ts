import type { CalendarDate, EventDate } from '@sosaic/gedcom';

const LOCALE = 'en-GB';

const YEAR = new Intl.DateTimeFormat(LOCALE, { year: 'numeric', timeZone: 'UTC' });
const MONTH = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', timeZone: 'UTC' });
const DAY = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long', timeZone: 'UTC' });

function calendarDateLabel({ year, month, day }: CalendarDate): string {
  const date = new Date(0);
  // Unlike Date.UTC, does not move years before 100 to the 20th century.
  date.setUTCFullYear(year, (month ?? 1) - 1, day ?? 1);
  if (month === undefined) {
    return YEAR.format(date);
  }
  return (day === undefined ? MONTH : DAY).format(date);
}

/** Readable event date, e.g. "12 March 1890", "before 1900" or "between 1900 and 1910". */
export function eventDateLabel(date: EventDate): string {
  switch (date.kind) {
    case 'exact':
      return calendarDateLabel(date.date);
    case 'about':
    case 'before':
    case 'after':
    case 'from':
    case 'to':
      return `${date.kind} ${calendarDateLabel(date.date)}`;
    case 'calculated':
    case 'estimated':
      return `${calendarDateLabel(date.date)} (${date.kind})`;
    case 'between':
      return `between ${calendarDateLabel(date.start)} and ${calendarDateLabel(date.end)}`;
    case 'fromTo':
      return `from ${calendarDateLabel(date.start)} to ${calendarDateLabel(date.end)}`;
    case 'unparsed':
      return date.text;
  }
}
