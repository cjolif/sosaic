import type { Individual, LifeEvent, LifeEventType } from './family-tree.js';

/** Parish registers often record only the baptism and the burial, which then stand in. */
const BIRTH_EVENT_TYPES: readonly LifeEventType[] = ['birth', 'baptism', 'christening'];
const DEATH_EVENT_TYPES: readonly LifeEventType[] = ['death', 'burial'];

function firstDatedEvent(
  { events }: Individual,
  types: readonly LifeEventType[],
): LifeEvent | undefined {
  for (const type of types) {
    const event = events.find((candidate) => candidate.type === type && candidate.date);
    if (event) {
      return event;
    }
  }
  return undefined;
}

/** The dated birth of an individual, or else their baptism, or else their christening. */
export function datedBirth(individual: Individual): LifeEvent | undefined {
  return firstDatedEvent(individual, BIRTH_EVENT_TYPES);
}

/** The dated death of an individual, or else their burial. */
export function datedDeath(individual: Individual): LifeEvent | undefined {
  return firstDatedEvent(individual, DEATH_EVENT_TYPES);
}
