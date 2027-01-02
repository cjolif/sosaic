import { describe, expect, it } from 'vitest';
import { evidenceQuality } from './evidence-quality.js';
import { parseFamilyTree } from './parse-family-tree.js';

const qualityOf = (...lines: string[]) => {
  const [individual] = parseFamilyTree(
    ['0 HEAD', '0 @I1@ INDI', ...lines, '0 TRLR'].join('\n'),
  ).individuals;
  return individual && evidenceQuality(individual);
};

describe('evidenceQuality', () => {
  it('is the best quality among the sources of the individual and their life events', () => {
    const interview = ['1 SOUR Interview', '2 QUAY 1'];
    const birthRecord = ['1 BIRT', '2 SOUR Birth record', '3 QUAY 3', '2 SOUR Hearsay', '3 QUAY 0'];

    expect(qualityOf(...interview)).toBe('questionable');
    expect(qualityOf(...interview, ...birthRecord)).toBe('primary');
  });

  it('is undefined without rated source', () => {
    expect(qualityOf('1 SOUR Interview', '1 BIRT')).toBeUndefined();
  });
});
