import { describe, expect, it } from 'vitest';
import { parseEventDate } from './parse-event-date.js';

describe('parseEventDate', () => {
  describe('exact and partial dates', () => {
    it.each([
      ['12 MAR 1890', { year: 1890, month: 3, day: 12 }],
      ['MAR 1890', { year: 1890, month: 3 }],
      ['1890', { year: 1890 }],
      ['1 JAN 800', { year: 800, month: 1, day: 1 }],
    ])('reads %s', (text, date) => {
      expect(parseEventDate(text)).toEqual({ kind: 'exact', text, date });
    });

    it('accepts lower case and extra spaces, and keeps the original text', () => {
      expect(parseEventDate(' 12  mar 1890 ')).toEqual({
        kind: 'exact',
        text: ' 12  mar 1890 ',
        date: { year: 1890, month: 3, day: 12 },
      });
    });

    it('accepts the explicit Gregorian calendar escape', () => {
      expect(parseEventDate('@#DGREGORIAN@ 12 MAR 1890')).toMatchObject({
        kind: 'exact',
        date: { year: 1890, month: 3, day: 12 },
      });
    });

    it('accepts 29 February of leap years only', () => {
      expect(parseEventDate('29 FEB 2000').kind).toBe('exact');
      expect(parseEventDate('29 FEB 1896').kind).toBe('exact');
      expect(parseEventDate('29 FEB 1900').kind).toBe('unparsed');
    });
  });

  describe('approximate dates', () => {
    it.each([
      ['ABT 1895', 'about'],
      ['CAL 1895', 'calculated'],
      ['EST 1895', 'estimated'],
    ] as const)('reads %s as %s', (text, kind) => {
      expect(parseEventDate(text)).toEqual({ kind, text, date: { year: 1895 } });
    });

    it('reads an approximate full date', () => {
      expect(parseEventDate('ABT 3 JUN 1895')).toMatchObject({
        kind: 'about',
        date: { year: 1895, month: 6, day: 3 },
      });
    });
  });

  describe('before and after dates', () => {
    it.each([
      ['BEF 1900', 'before'],
      ['AFT 1900', 'after'],
    ] as const)('reads %s as %s', (text, kind) => {
      expect(parseEventDate(text)).toEqual({ kind, text, date: { year: 1900 } });
    });
  });

  describe('date ranges', () => {
    it('reads BET … AND', () => {
      expect(parseEventDate('BET MAR 1900 AND 1910')).toEqual({
        kind: 'between',
        text: 'BET MAR 1900 AND 1910',
        start: { year: 1900, month: 3 },
        end: { year: 1910 },
      });
    });
  });

  describe('date periods', () => {
    it('reads FROM … TO', () => {
      expect(parseEventDate('FROM 1900 TO 12 MAY 1910')).toEqual({
        kind: 'fromTo',
        text: 'FROM 1900 TO 12 MAY 1910',
        start: { year: 1900 },
        end: { year: 1910, month: 5, day: 12 },
      });
    });

    it.each([
      ['FROM 1900', 'from'],
      ['TO 1910', 'to'],
    ] as const)('reads the open period %s', (text, kind) => {
      expect(parseEventDate(text)).toMatchObject({ kind, text });
    });
  });

  describe('dates it does not interpret', () => {
    it.each([
      ['an empty value', ''],
      ['a keyword without date', 'ABT'],
      ['an unknown month', '12 FOO 1890'],
      ['a day out of the month', '31 APR 1890'],
      ['a day without month', '12 1890'],
      ['year zero', '0'],
      ['too many parts', '1 2 MAR 1890'],
      ['an incomplete range', 'BET 1900 AND'],
      ['an incomplete period', 'FROM 1900 TO'],
      ['a range with an invalid bound', 'BET 1900 AND 32 JAN 1910'],
      ['a dual year', '11 FEB 1750/51'],
      ['a date phrase', '(during the war)'],
      ['an interpreted date', 'INT 1900 (about then)'],
      ['another calendar', '@#DJULIAN@ 1 JAN 1700'],
    ])('keeps %s as text', (_description, text) => {
      expect(parseEventDate(text)).toEqual({ kind: 'unparsed', text });
    });
  });
});
