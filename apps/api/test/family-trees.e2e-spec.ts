import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureApp } from '../src/configure-app.js';

const MAX_UPLOAD_BYTES = 1024;

const sampleGedcom = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 5.5.1',
  '0 @I1@ INDI',
  '1 NAME Jean /Martin/',
  '1 FAMS @F1@',
  '0 @F1@ FAM',
  '1 HUSB @I1@',
  '0 TRLR',
].join('\n');

describe('API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    vi.stubEnv('LOG_LEVEL', 'silent');
    vi.stubEnv('MAX_UPLOAD_BYTES', String(MAX_UPLOAD_BYTES));
    // Imported after stubbing: ConfigModule reads the environment when the module loads.
    const { AppModule } = await import('../src/app.module.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('GET /api/health reports the service as up', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200, { status: 'ok' });
  });

  describe('POST /api/family-trees/parse', () => {
    const upload = (content: string) =>
      request(app.getHttpServer())
        .post('/api/family-trees/parse')
        .attach('file', Buffer.from(content), 'tree.ged');

    it('returns the family tree of a GEDCOM file', async () => {
      const response = await upload(sampleGedcom).expect(200);

      expect(response.body).toMatchObject({
        header: { gedcomVersion: '5.5.1' },
        individuals: [{ id: '@I1@', name: { full: 'Jean Martin' } }],
        families: [{ id: '@F1@', husbandId: '@I1@' }],
      });
    });

    it('rejects a request without file', async () => {
      await request(app.getHttpServer()).post('/api/family-trees/parse').expect(400);
    });

    it('rejects a file that is not GEDCOM', async () => {
      await upload('hello world').expect(422);
    });

    it('rejects a file above the upload limit', async () => {
      await upload(sampleGedcom.padEnd(MAX_UPLOAD_BYTES + 1, ' ')).expect(413);
    });
  });
});
