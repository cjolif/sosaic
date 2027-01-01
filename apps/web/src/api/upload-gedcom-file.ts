import type { FamilyTree } from '@sosaic/gedcom';

export class ApiError extends Error {
  override readonly name = 'ApiError';
}

function isErrorBody(body: unknown): body is { message: string } {
  return (
    typeof body === 'object' &&
    body !== null &&
    'message' in body &&
    typeof body.message === 'string'
  );
}

export async function uploadGedcomFile(file: File): Promise<FamilyTree> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch('/api/family-trees/parse', { method: 'POST', body: formData });
  const body: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    throw new ApiError(isErrorBody(body) ? body.message : `Upload failed (${response.status})`);
  }
  return body as FamilyTree;
}
