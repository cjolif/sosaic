import { describe, expect, it } from 'vitest';
import type { FamilyTree } from './family-tree.js';
import { parseFamilyTree } from './parse-family-tree.js';
import {
  computeSosaNumbers,
  MAX_SOSA_NUMBERS_PER_INDIVIDUAL,
  mostRecentlyBorn,
  sosaGeneration,
} from './sosa.js';

const gedcom = (...lines: string[]): FamilyTree =>
  parseFamilyTree(['0 HEAD', ...lines, '0 TRLR'].join('\n'));

/** GEDCOM lines of a family, with the FAMC links of its children. */
function family(
  id: string,
  { husband, wife, children = [] }: { husband?: string; wife?: string; children?: string[] },
): string[] {
  return [
    `0 @${id}@ FAM`,
    ...(husband ? [`1 HUSB @${husband}@`] : []),
    ...(wife ? [`1 WIFE @${wife}@`] : []),
    ...children.map((child) => `1 CHIL @${child}@`),
  ];
}

function individual(id: string, ...lines: string[]): string[] {
  return [`0 @${id}@ INDI`, ...lines];
}

const numbersOf = (familyTree: FamilyTree, rootId: string) =>
  Object.fromEntries(computeSosaNumbers(familyTree, rootId));

describe('computeSosaNumbers', () => {
  const threeGenerations = gedcom(
    ...individual('ROOT', '1 FAMC @F1@'),
    ...individual('FATHER', '1 FAMC @F2@'),
    ...individual('MOTHER', '1 FAMC @F3@'),
    ...individual('PATERNAL_GRANDFATHER'),
    ...individual('PATERNAL_GRANDMOTHER'),
    ...individual('MATERNAL_GRANDMOTHER'),
    ...individual('UNRELATED'),
    ...family('F1', { husband: 'FATHER', wife: 'MOTHER', children: ['ROOT'] }),
    ...family('F2', {
      husband: 'PATERNAL_GRANDFATHER',
      wife: 'PATERNAL_GRANDMOTHER',
      children: ['FATHER'],
    }),
    ...family('F3', { wife: 'MATERNAL_GRANDMOTHER', children: ['MOTHER'] }),
  );

  it('numbers the root 1, fathers 2n and mothers 2n + 1', () => {
    expect(numbersOf(threeGenerations, '@ROOT@')).toEqual({
      '@ROOT@': [1n],
      '@FATHER@': [2n],
      '@MOTHER@': [3n],
      '@PATERNAL_GRANDFATHER@': [4n],
      '@PATERNAL_GRANDMOTHER@': [5n],
      '@MATERNAL_GRANDMOTHER@': [7n],
    });
  });

  it('numbers from any root', () => {
    expect(numbersOf(threeGenerations, '@MOTHER@')).toEqual({
      '@MOTHER@': [1n],
      '@MATERNAL_GRANDMOTHER@': [3n],
    });
  });

  it('is empty for an unknown root', () => {
    expect(numbersOf(threeGenerations, '@NOBODY@')).toEqual({});
  });

  it('takes father and mother from the family roles, not from the sex', () => {
    const familyTree = gedcom(
      ...individual('ROOT', '1 FAMC @F1@'),
      ...individual('HUSBAND', '1 SEX F'),
      ...individual('WIFE', '1 SEX M'),
      ...family('F1', { husband: 'HUSBAND', wife: 'WIFE', children: ['ROOT'] }),
    );

    expect(numbersOf(familyTree, '@ROOT@')).toMatchObject({ '@HUSBAND@': [2n], '@WIFE@': [3n] });
  });

  it('follows families of unknown filiation and skips adoptive and foster ones', () => {
    const familyTree = gedcom(
      ...individual('ROOT', '1 FAMC @ADOPTIVE@', '2 PEDI adopted', '1 FAMC @BIRTH@'),
      ...individual('ADOPTIVE_FATHER'),
      ...individual('BIRTH_FATHER'),
      ...family('ADOPTIVE', { husband: 'ADOPTIVE_FATHER', children: ['ROOT'] }),
      ...family('BIRTH', { husband: 'BIRTH_FATHER', children: ['ROOT'] }),
    );

    expect(numbersOf(familyTree, '@ROOT@')).toEqual({ '@ROOT@': [1n], '@BIRTH_FATHER@': [2n] });
  });

  it('uses the first birth family and ignores dangling references', () => {
    const familyTree = gedcom(
      ...individual('ROOT', '1 FAMC @MISSING@', '1 FAMC @F1@', '2 PEDI birth', '1 FAMC @F2@'),
      ...individual('FIRST_FATHER'),
      ...individual('SECOND_FATHER'),
      ...family('F1', { husband: 'FIRST_FATHER', wife: 'NOBODY', children: ['ROOT'] }),
      ...family('F2', { husband: 'SECOND_FATHER', children: ['ROOT'] }),
    );

    expect(numbersOf(familyTree, '@ROOT@')).toEqual({ '@ROOT@': [1n], '@FIRST_FATHER@': [2n] });
  });

  it('gives an ancestor reached through several lines one number per line', () => {
    // The parents of the root are first cousins: they share their grandparents.
    const familyTree = gedcom(
      ...individual('ROOT', '1 FAMC @F1@'),
      ...individual('FATHER', '1 FAMC @F2@'),
      ...individual('MOTHER', '1 FAMC @F3@'),
      ...individual('UNCLE', '1 FAMC @F4@'),
      ...individual('AUNT', '1 FAMC @F4@'),
      ...individual('GREAT_GRANDFATHER'),
      ...family('F1', { husband: 'FATHER', wife: 'MOTHER', children: ['ROOT'] }),
      ...family('F2', { husband: 'UNCLE', children: ['FATHER'] }),
      ...family('F3', { wife: 'AUNT', children: ['MOTHER'] }),
      ...family('F4', { husband: 'GREAT_GRANDFATHER', children: ['UNCLE', 'AUNT'] }),
    );

    expect(numbersOf(familyTree, '@ROOT@')['@GREAT_GRANDFATHER@']).toEqual([8n, 14n]);
  });

  it('does not loop on an individual who is their own ancestor', () => {
    const familyTree = gedcom(
      ...individual('ROOT', '1 FAMC @F1@'),
      ...individual('FATHER', '1 FAMC @F2@'),
      ...family('F1', { husband: 'FATHER', children: ['ROOT'] }),
      ...family('F2', { husband: 'ROOT', children: ['FATHER'] }),
    );

    expect(numbersOf(familyTree, '@ROOT@')).toEqual({ '@ROOT@': [1n], '@FATHER@': [2n] });
  });

  it('keeps exact numbers beyond 53 generations', () => {
    const generations = 60;
    const lines = Array.from({ length: generations }, (_, index) => [
      ...individual(`I${index}`, `1 FAMC @F${index}@`),
      ...family(`F${index}`, { husband: `I${index + 1}`, children: [`I${index}`] }),
    ]).flat();
    const familyTree = gedcom(...lines, ...individual(`I${generations}`));

    expect(numbersOf(familyTree, '@I0@')[`@I${generations}@`]).toEqual([2n ** 60n]);
  });

  it('keeps the smallest numbers of an ancestor reached through too many lines', () => {
    // The parents of X(k) are siblings, both children of X(k + 1): the number of lines from X0 to
    // X(k) doubles with every generation, 4,096 lines to X12.
    const generations = 12;
    const lines = Array.from({ length: generations }, (_, k) => [
      ...individual(`X${k}`, `1 FAMC @C${k}@`),
      ...individual(`H${k}`, `1 FAMC @P${k}@`),
      ...individual(`W${k}`, `1 FAMC @P${k}@`),
      ...family(`C${k}`, { husband: `H${k}`, wife: `W${k}`, children: [`X${k}`] }),
      ...family(`P${k}`, { husband: `X${k + 1}`, children: [`H${k}`, `W${k}`] }),
    ]).flat();
    const familyTree = gedcom(...lines, ...individual(`X${generations}`));
    const ancestorNumbers = computeSosaNumbers(familyTree, '@X0@').get(`@X${generations}@`) ?? [];

    expect(ancestorNumbers).toHaveLength(MAX_SOSA_NUMBERS_PER_INDIVIDUAL);
    expect(ancestorNumbers).toEqual(ancestorNumbers.toSorted((a, b) => (a < b ? -1 : 1)));
    expect(ancestorNumbers[0]).toBe(2n ** 24n);
  });
});

describe('sosaGeneration', () => {
  it.each([
    [1n, 1],
    [2n, 2],
    [3n, 2],
    [4n, 3],
    [7n, 3],
    [8n, 4],
    [2n ** 60n, 61],
  ])('puts %s in generation %i', (sosa, generation) => {
    expect(sosaGeneration(sosa)).toBe(generation);
  });
});

describe('mostRecentlyBorn', () => {
  it('finds the individual born most recently', () => {
    const familyTree = gedcom(
      ...individual('OLD', '1 BIRT', '2 DATE 1890'),
      ...individual('YOUNG', '1 BIRT', '2 DATE 3 MAR 1950'),
      ...individual('MIDDLE', '1 BIRT', '2 DATE ABT 1920'),
      ...individual('UNDATED', '1 BIRT', '2 PLAC Lyon'),
    );

    expect(mostRecentlyBorn(familyTree)?.id).toBe('@YOUNG@');
  });

  it('uses the baptism when the birth date is unknown', () => {
    const familyTree = gedcom(
      ...individual('BORN', '1 BIRT', '2 DATE 1890'),
      ...individual('BAPTIZED', '1 BAPM', '2 DATE 1900'),
    );

    expect(mostRecentlyBorn(familyTree)?.id).toBe('@BAPTIZED@');
  });

  it('compares partial and full dates, ranges by their start, and ignores unparsed dates', () => {
    const familyTree = gedcom(
      ...individual('FULL', '1 BIRT', '2 DATE 12 MAR 1950'),
      ...individual('MONTH', '1 BIRT', '2 DATE MAR 1950'),
      ...individual('RANGE', '1 BIRT', '2 DATE BET 1949 AND 1960'),
      ...individual('PHRASE', '1 BIRT', '2 DATE (after the war)'),
    );

    expect(mostRecentlyBorn(familyTree)?.id).toBe('@FULL@');
  });

  it('prefers the first individual of the file on a tie', () => {
    const familyTree = gedcom(
      ...individual('FIRST', '1 BIRT', '2 DATE 1950'),
      ...individual('SECOND', '1 BIRT', '2 DATE 1950'),
    );

    expect(mostRecentlyBorn(familyTree)?.id).toBe('@FIRST@');
  });

  it('is undefined without dated births', () => {
    expect(mostRecentlyBorn(gedcom(...individual('UNDATED')))).toBeUndefined();
  });
});
