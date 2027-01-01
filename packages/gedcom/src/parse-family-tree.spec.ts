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
      birth: {
        date: { kind: 'exact', text: '12 MAR 1890', date: { year: 1890, month: 3, day: 12 } },
        place: 'Lyon, Rhône, France',
      },
      death: {
        date: { kind: 'exact', text: '3 JAN 1960', date: { year: 1960, month: 1, day: 3 } },
        place: 'Paris, France',
      },
      notes: ['Worked as a printer\nin Lyon before moving to Paris.'],
      childInFamilies: [],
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
        marriage: {
          date: { kind: 'exact', text: '20 JUN 1919', date: { year: 1919, month: 6, day: 20 } },
          place: 'Paris, France',
        },
      },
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

    expect(elise?.birth?.date).toEqual({ kind: 'about', text: 'ABT 1895', date: { year: 1895 } });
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
