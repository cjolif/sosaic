import type { LifeEventType } from '@sosaic/gedcom';

export const EVENT_LABELS: Record<LifeEventType, string> = {
  birth: 'Birth',
  baptism: 'Baptism',
  christening: 'Christening',
  death: 'Death',
  burial: 'Burial',
  occupation: 'Occupation',
  residence: 'Residence',
  marriage: 'Marriage',
};
