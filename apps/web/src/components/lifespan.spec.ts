import type { EventDate, Individual } from '@sosaic/gedcom';
import { describe, expect, it } from 'vitest';
import { lifespan, yearLabel } from './lifespan';

const individual = (dates: { birth?: EventDate; death?: EventDate }): Individual => ({
  id: '@I1@',
  name: { full: 'Jean Martin' },
  sex: 'M',
  notes: [],
  childInFamilyIds: [],
  spouseInFamilyIds: [],
  ...(dates.birth && { birth: { date: dates.birth } }),
  ...(dates.death && { death: { date: dates.death } }),
});

const exact = (year: number): EventDate => ({ kind: 'exact', text: String(year), date: { year } });

describe('yearLabel', () => {
  it.each<[EventDate, string]>([
    [exact(1890), '1890'],
    [{ kind: 'about', text: 'ABT 1895', date: { year: 1895 } }, 'c. 1895'],
    [{ kind: 'calculated', text: 'CAL 1895', date: { year: 1895 } }, 'c. 1895'],
    [{ kind: 'estimated', text: 'EST 1895', date: { year: 1895 } }, 'c. 1895'],
    [{ kind: 'before', text: 'BEF 1900', date: { year: 1900 } }, 'bef. 1900'],
    [{ kind: 'after', text: 'AFT 1900', date: { year: 1900 } }, 'aft. 1900'],
    [{ kind: 'from', text: 'FROM 1900', date: { year: 1900 } }, 'from 1900'],
    [{ kind: 'to', text: 'TO 1910', date: { year: 1910 } }, 'to 1910'],
    [
      { kind: 'between', text: 'BET 1900 AND 1910', start: { year: 1900 }, end: { year: 1910 } },
      '1900–1910',
    ],
    [
      {
        kind: 'fromTo',
        text: 'FROM MAR 1900 TO JUN 1900',
        start: { year: 1900, month: 3 },
        end: { year: 1900, month: 6 },
      },
      '1900',
    ],
    [{ kind: 'unparsed', text: '(during the war)' }, '(during the war)'],
  ])('labels %j as %s', (date, label) => {
    expect(yearLabel(date)).toBe(label);
  });
});

describe('lifespan', () => {
  it('shows birth and death years', () => {
    expect(lifespan(individual({ birth: exact(1890), death: exact(1960) }))).toBe('1890 – 1960');
  });

  it('leaves the death open when unknown', () => {
    expect(lifespan(individual({ birth: exact(1890) }))).toBe('1890 –');
  });

  it('marks an unknown birth', () => {
    expect(lifespan(individual({ death: exact(1960) }))).toBe('? – 1960');
  });

  it('is empty without dates', () => {
    expect(lifespan(individual({}))).toBe('');
  });
});
