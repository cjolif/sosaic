import type { CalendarDate, EventDate } from './family-tree.js';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const SINGLE_DATE_KINDS = {
  ABT: 'about',
  CAL: 'calculated',
  EST: 'estimated',
  BEF: 'before',
  AFT: 'after',
  FROM: 'from',
  TO: 'to',
} as const;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function parseNumber(text: string | undefined, maxDigits: number): number | undefined {
  return text !== undefined && new RegExp(`^\\d{1,${maxDigits}}$`).test(text)
    ? Number(text)
    : undefined;
}

function parseCalendarDate(text: string): CalendarDate | undefined {
  // GEDCOM 5.5.1 may name the default calendar explicitly.
  const parts = text.replace(/^@#DGREGORIAN@ /, '').split(' ');
  if (parts.length > 3) {
    return undefined;
  }
  const [dayText, monthText, yearText] = [undefined, undefined, ...parts].slice(-3);

  const year = parseNumber(yearText, 4);
  if (year === undefined || year === 0) {
    return undefined;
  }
  if (monthText === undefined) {
    return { year };
  }

  const month = MONTHS.indexOf(monthText) + 1;
  if (month === 0) {
    return undefined;
  }
  if (dayText === undefined) {
    return { year, month };
  }

  const day = parseNumber(dayText, 2);
  if (day === undefined || day < 1 || day > daysInMonth(year, month)) {
    return undefined;
  }
  return { year, month, day };
}

/** Interprets a GEDCOM date value (DATE line) of the Gregorian calendar. */
export function parseEventDate(text: string): EventDate {
  const normalized = text.trim().replace(/\s+/g, ' ').toUpperCase();
  const unparsed: EventDate = { kind: 'unparsed', text };

  const range =
    /^BET (.+) AND (.+)$/.exec(normalized) ?? /^FROM (.+) TO (.+)$/.exec(normalized) ?? undefined;
  if (range) {
    const start = parseCalendarDate(range[1] ?? '');
    const end = parseCalendarDate(range[2] ?? '');
    if (!start || !end) {
      return unparsed;
    }
    return { kind: normalized.startsWith('BET') ? 'between' : 'fromTo', text, start, end };
  }

  const [keyword = '', ...rest] = normalized.split(' ');
  const kind =
    keyword in SINGLE_DATE_KINDS
      ? SINGLE_DATE_KINDS[keyword as keyof typeof SINGLE_DATE_KINDS]
      : 'exact';
  const date = parseCalendarDate(kind === 'exact' ? normalized : rest.join(' '));
  return date ? { kind, text, date } : unparsed;
}
