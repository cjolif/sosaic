import { UnprocessableEntityException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { FamilyTreesService } from './family-trees.service.js';

describe('FamilyTreesService', () => {
  const service = new FamilyTreesService();

  it('parses a GEDCOM file into a family tree', () => {
    const gedcomFile = Buffer.from('0 HEAD\n0 @I1@ INDI\n1 NAME Jean /Martin/\n0 TRLR');

    const [individual] = service.parse(gedcomFile).individuals;

    expect(individual?.name.full).toBe('Jean Martin');
  });

  it('reports invalid GEDCOM as unprocessable', () => {
    expect(() => service.parse(Buffer.from('not a gedcom file'))).toThrow(
      UnprocessableEntityException,
    );
  });
});
