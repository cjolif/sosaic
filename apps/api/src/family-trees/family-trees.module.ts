import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import type { Environment } from '../config/environment.js';
import { FamilyTreesController } from './family-trees.controller.js';
import { FamilyTreesService } from './family-trees.service.js';

@Module({
  imports: [
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) => ({
        // Files stay in memory: they are parsed and discarded, never stored.
        limits: { fileSize: config.get('MAX_UPLOAD_BYTES', { infer: true }), files: 1 },
      }),
    }),
  ],
  controllers: [FamilyTreesController],
  providers: [FamilyTreesService],
})
export class FamilyTreesModule {}
