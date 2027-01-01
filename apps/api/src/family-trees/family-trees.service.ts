import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import type { FamilyTree } from '@sosaic/gedcom';
import { GedcomParseError, parseFamilyTree } from '@sosaic/gedcom/parser';

@Injectable()
export class FamilyTreesService {
  parse(gedcomFile: Buffer): FamilyTree {
    try {
      return parseFamilyTree(gedcomFile.toString('utf8'));
    } catch (error) {
      if (error instanceof GedcomParseError) {
        throw new UnprocessableEntityException(error.message);
      }
      throw error;
    }
  }
}
