import {
  Controller,
  HttpCode,
  HttpStatus,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { FamilyTree } from '@sosaic/gedcom';
import { FamilyTreesService } from './family-trees.service.js';

@Controller('family-trees')
export class FamilyTreesController {
  constructor(private readonly familyTreesService: FamilyTreesService) {}

  /** Parses an uploaded GEDCOM file without storing it. */
  @Post('parse')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file'))
  parse(@UploadedFile(new ParseFilePipe()) file: Express.Multer.File): FamilyTree {
    return this.familyTreesService.parse(file.buffer);
  }
}
