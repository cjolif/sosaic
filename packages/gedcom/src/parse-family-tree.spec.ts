import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GedcomParseError } from './gedcom-parse-error.js';
import { parseFamilyTree } from './parse-family-tree.js';

const sample = readFileSync(new URL('../fixtures/sample.ged', import.meta.url), 'utf8');

const gedcom = (...lines: string[]) => ['0 HEAD', ...lines, '0 TRLR'].join('\n');

describe('parseFamilyTree', () => {
  it('reads the header', () => {
    expect(parseFamilyTree(sample).header).toEqual({
      gedcomVersion: '5.5.1',
      sourceSystem: 'SOSAIC',
      characterSet: 'UTF-8',
    });
  });

  it('reads individuals with their names, sex, events and family links', () => {
    const jean = parseFamilyTree(sample).individuals.find(({ id }) => id === '@I1@');

    expect(jean).toEqual({
      id: '@I1@',
      name: { full: 'Jean Martin', given: 'Jean', surname: 'Martin' },
      sex: 'M',
      events: [
        {
          type: 'birth',
          date: { kind: 'exact', text: '12 MAR 1890', date: { year: 1890, month: 3, day: 12 } },
          place: 'Lyon, Rhône, France',
          sourceCitations: [{ sourceId: '@S1@', page: '1890, entry 312', quality: 'primary' }],
        },
        {
          type: 'death',
          date: { kind: 'exact', text: '3 JAN 1960', date: { year: 1960, month: 1, day: 3 } },
          place: 'Paris, France',
        },
        { type: 'burial', place: 'Paris, France' },
        { type: 'occupation', description: 'Printer', place: 'Lyon, Rhône, France' },
      ],
      notes: ['Worked as a printer\nin Lyon before moving to Paris.'],
      sourceCitations: [{ description: 'Family papers kept by Paul Martin' }],
      childInFamilies: [{ familyId: '@F2@', filiation: 'unknown', status: 'challenged' }],
      spouseInFamilyIds: ['@F1@'],
    });
  });

  it('reads families', () => {
    expect(parseFamilyTree(sample).families).toEqual([
      {
        id: '@F1@',
        husbandId: '@I1@',
        wifeId: '@I2@',
        childIds: ['@I3@'],
        events: [
          {
            type: 'marriage',
            date: { kind: 'exact', text: '20 JUN 1919', date: { year: 1919, month: 6, day: 20 } },
            place: 'Paris, France',
            sourceCitations: [{ sourceId: '@S2@', page: 'Entry 845' }],
          },
        ],
        sourceCitations: [{ sourceId: '@S2@' }],
      },
      { id: '@F2@', husbandId: '@I4@', childIds: ['@I1@'], events: [], sourceCitations: [] },
      { id: '@F3@', husbandId: '@I5@', childIds: ['@I3@'], events: [], sourceCitations: [] },
    ]);
  });

  it('reads sources and the repositories holding them', () => {
    const { sources, repositories } = parseFamilyTree(sample);

    expect(sources).toEqual([
      {
        id: '@S1@',
        title: 'Civil registration of Lyon, births',
        author: 'City of Lyon',
        locations: [{ repositoryId: '@R1@', callNumber: '2E 1745' }],
      },
      {
        id: '@S2@',
        title: 'Civil registration of Paris, marriages',
        publication: 'Digitized by the Archives de Paris, 2009',
        locations: [{ repositoryId: '@R2@' }],
      },
    ]);
    expect(repositories).toEqual([
      { id: '@R1@', name: 'Archives municipales de Lyon' },
      { id: '@R2@', name: 'Archives de Paris' },
    ]);
  });

  it('reads sources and repositories without detail', () => {
    const { sources, repositories } = parseFamilyTree(
      gedcom('0 @S1@ SOUR', '1 REPO', '0 @R1@ REPO'),
    );

    expect(sources).toEqual([{ id: '@S1@', locations: [] }]);
    expect(repositories).toEqual([{ id: '@R1@' }]);
  });

  it('keeps every source citation in document order and ignores empty ones', () => {
    const [individual] = parseFamilyTree(
      gedcom(
        '0 @I1@ INDI',
        '1 SOUR @S2@',
        '2 PAGE p. 12,',
        '3 CONC  entry 3',
        '1 SOUR',
        '1 SOUR Interview of',
        '2 CONT her daughter',
        '1 SOUR @S1@',
      ),
    ).individuals;

    expect(individual?.sourceCitations).toEqual([
      { sourceId: '@S2@', page: 'p. 12, entry 3' },
      { description: 'Interview of\nher daughter' },
      { sourceId: '@S1@' },
    ]);
  });

  it('derives given name and surname from the slash notation', () => {
    const [individual] = parseFamilyTree(
      gedcom('0 @I1@ INDI', '1 NAME Élise /Durand/'),
    ).individuals;

    expect(individual?.name).toEqual({ full: 'Élise Durand', given: 'Élise', surname: 'Durand' });
  });

  it('keeps a name without surname as the given name', () => {
    const [individual] = parseFamilyTree(gedcom('0 @I1@ INDI', '1 NAME Madonna')).individuals;

    expect(individual?.name).toEqual({ full: 'Madonna', given: 'Madonna' });
  });

  it('ignores empty notes', () => {
    const [individual] = parseFamilyTree(gedcom('0 @I1@ INDI', '1 NOTE')).individuals;

    expect(individual?.notes).toEqual([]);
  });

  it('interprets the dates of life events', () => {
    const elise = parseFamilyTree(sample).individuals.find(({ id }) => id === '@I2@');

    expect(elise?.events[0]?.date).toEqual({
      kind: 'about',
      text: 'ABT 1895',
      date: { year: 1895 },
    });
  });

  describe('life events', () => {
    const eventsOf = (...lines: string[]) =>
      parseFamilyTree(gedcom('0 @I1@ INDI', ...lines)).individuals[0]?.events;

    it.each([
      ['BIRT', 'birth'],
      ['BAPM', 'baptism'],
      ['CHR', 'christening'],
      ['DEAT', 'death'],
      ['BURI', 'burial'],
    ])('reads %s as %s', (tag, type) => {
      expect(eventsOf(`1 ${tag}`, '2 DATE 1900', '2 PLAC Nantes')).toEqual([
        { type, date: { kind: 'exact', text: '1900', date: { year: 1900 } }, place: 'Nantes' },
      ]);
    });

    it('reads occupations with their description', () => {
      expect(eventsOf('1 OCCU Baker', '2 DATE FROM 1920 TO 1935')).toEqual([
        {
          type: 'occupation',
          description: 'Baker',
          date: {
            kind: 'fromTo',
            text: 'FROM 1920 TO 1935',
            start: { year: 1920 },
            end: { year: 1935 },
          },
        },
      ]);
    });

    it('reads residences, with or without description', () => {
      expect(eventsOf('1 RESI 12 rue des Lilas', '1 RESI', '2 PLAC Nantes')).toEqual([
        { type: 'residence', description: '12 rue des Lilas' },
        { type: 'residence', place: 'Nantes' },
      ]);
    });

    it('ignores the Y value confirming that an event happened', () => {
      expect(eventsOf('1 DEAT Y')).toEqual([{ type: 'death' }]);
    });

    it('keeps every occurrence in document order', () => {
      expect(
        eventsOf('1 OCCU Farmer', '1 BIRT', '1 OCCU Baker', '1 EDUC School')?.map(
          (event) => event.description ?? event.type,
        ),
      ).toEqual(['Farmer', 'birth', 'Baker']);
    });
  });

  describe('filiation', () => {
    const filiationOf = (...pedigree: string[]) =>
      parseFamilyTree(gedcom('0 @I1@ INDI', '1 FAMC @F1@', ...pedigree)).individuals[0]
        ?.childInFamilies;

    it.each([
      ['birth', 'birth'],
      ['adopted', 'adopted'],
      ['foster', 'foster'],
      ['sealing', 'sealing'],
      ['ADOPTED', 'adopted'],
      ['OTHER', 'other'],
      ['stepchild', 'other'],
    ])('reads PEDI %s as %s', (pedigree, filiation) => {
      expect(filiationOf(`2 PEDI ${pedigree}`)).toEqual([{ familyId: '@F1@', filiation }]);
    });

    it('is unknown without PEDI', () => {
      expect(filiationOf()).toEqual([{ familyId: '@F1@', filiation: 'unknown' }]);
    });

    it.each([
      ['challenged', 'challenged'],
      ['disproven', 'disproven'],
      ['PROVEN', 'proven'],
      ['maybe', undefined],
    ])('reads STAT %s as %s', (value, status) => {
      expect(filiationOf(`2 STAT ${value}`)).toEqual([
        { familyId: '@F1@', filiation: 'unknown', ...(status && { status }) },
      ]);
    });

    it('keeps a filiation per family', () => {
      const [individual] = parseFamilyTree(
        gedcom('0 @I1@ INDI', '1 FAMC @F1@', '2 PEDI birth', '1 FAMC @F2@', '2 PEDI adopted'),
      ).individuals;

      expect(individual?.childInFamilies).toEqual([
        { familyId: '@F1@', filiation: 'birth' },
        { familyId: '@F2@', filiation: 'adopted' },
      ]);
    });
  });

  describe('shared notes', () => {
    it('resolves references to NOTE records, with their continuation lines', () => {
      const [individual] = parseFamilyTree(
        gedcom('0 @I1@ INDI', '1 NOTE @N1@', '0 @N1@ NOTE Emigrated to Québec', '1 CONT in 1910.'),
      ).individuals;

      expect(individual?.notes).toEqual(['Emigrated to Québec\nin 1910.']);
    });

    it('resolves references to GEDCOM 7 SNOTE records', () => {
      const [individual] = parseFamilyTree(
        gedcom('0 @I1@ INDI', '1 SNOTE @N1@', '0 @N1@ SNOTE Shared across records'),
      ).individuals;

      expect(individual?.notes).toEqual(['Shared across records']);
    });

    it('keeps inline and shared notes in document order', () => {
      const [individual] = parseFamilyTree(
        gedcom('0 @I1@ INDI', '1 NOTE First', '1 NOTE @N1@', '1 NOTE Third', '0 @N1@ NOTE Second'),
      ).individuals;

      expect(individual?.notes).toEqual(['First', 'Second', 'Third']);
    });

    it('ignores references to missing notes', () => {
      const [individual] = parseFamilyTree(gedcom('0 @I1@ INDI', '1 NOTE @N404@')).individuals;

      expect(individual?.notes).toEqual([]);
    });
  });

  it.each([
    ['0', 'unreliable'],
    ['1', 'questionable'],
    ['2', 'secondary'],
    ['3', 'primary'],
    ['4', undefined],
    ['good', undefined],
  ])('reads QUAY %s as %s', (value, quality) => {
    const [individual] = parseFamilyTree(
      gedcom('0 @I1@ INDI', '1 SOUR @S1@', `2 QUAY ${value}`),
    ).individuals;

    expect(individual?.sourceCitations).toEqual([
      { sourceId: '@S1@', ...(quality && { quality }) },
    ]);
  });

  it('falls back to an unknown name and sex', () => {
    const [individual] = parseFamilyTree(gedcom('0 @I1@ INDI')).individuals;

    expect(individual?.name).toEqual({ full: 'Unknown' });
    expect(individual?.sex).toBe('U');
  });

  it('accepts a byte order mark and CRLF line endings', () => {
    const text = `\uFEFF${gedcom('0 @I1@ INDI', '1 SEX F').replaceAll('\n', '\r\n')}`;

    expect(parseFamilyTree(text).individuals).toHaveLength(1);
  });

  it('rejects content that is not GEDCOM', () => {
    expect(() => parseFamilyTree('hello world')).toThrow(GedcomParseError);
  });

  it('rejects a file that does not start with a header', () => {
    expect(() => parseFamilyTree('0 @I1@ INDI\n0 TRLR')).toThrow(/must start with a HEAD record/);
  });

  it('rejects illegal level nesting', () => {
    expect(() => parseFamilyTree(gedcom('0 @I1@ INDI', '2 DATE 1900'))).toThrow(GedcomParseError);
  });
});
