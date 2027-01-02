import type { CalendarDate, EventDate } from '@sosaic/gedcom';
import { describe, expect, it } from 'vitest';
import { eventDateLabel } from './event-date-label';

const text = 'as written';
const single = (
  kind: Exclude<EventDate['kind'], 'between' | 'fromTo' | 'unparsed'>,
  date: CalendarDate,
): EventDate => ({ kind, text, date });

describe('eventDateLabel', () => {
  it.each<[EventDate, string]>([
    [single('exact', { year: 1890, month: 3, day: 12 }), '12 March 1890'],
    [single('exact', { year: 1890, month: 3 }), 'March 1890'],
    [single('exact', { year: 1890 }), '1890'],
    [single('about', { year: 1895 }), 'about 1895'],
    [single('calculated', { year: 1895 }), '1895 (calculated)'],
    [single('estimated', { year: 1895 }), '1895 (estimated)'],
    [single('before', { year: 1900 }), 'before 1900'],
    [single('after', { year: 1900, month: 2 }), 'after February 1900'],
    [single('from', { year: 1900 }), 'from 1900'],
    [single('to', { year: 1910 }), 'to 1910'],
    [
      { kind: 'between', text, start: { year: 1900 }, end: { year: 1910 } },
      'between 1900 and 1910',
    ],
    [
      { kind: 'fromTo', text, start: { year: 1900, month: 1, day: 2 }, end: { year: 1910 } },
      'from 2 January 1900 to 1910',
    ],
  ])('makes %j readable', (date, label) => {
    expect(eventDateLabel(date)).toBe(label);
  });

  it('keeps early dates on the day and year of the file', () => {
    expect(eventDateLabel(single('exact', { year: 87, month: 12, day: 31 }))).toBe(
      '31 December 87',
    );
    expect(eventDateLabel(single('exact', { year: 1066, month: 10, day: 14 }))).toBe(
      '14 October 1066',
    );
  });

  it('shows a date that is not interpreted as written', () => {
    expect(eventDateLabel({ kind: 'unparsed', text: '11 FEB 1750/51' })).toBe('11 FEB 1750/51');
  });
});
