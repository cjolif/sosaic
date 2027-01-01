import { sosaGeneration } from '@sosaic/gedcom';

const MAX_SHOWN_NUMBERS = 5;

/** "12 (generation 4), 18 (generation 5)", truncated when an ancestor has many numbers. */
export function sosaLabel(numbers: readonly bigint[]): string {
  const shown = numbers
    .slice(0, MAX_SHOWN_NUMBERS)
    .map((sosa) => `${sosa} (generation ${sosaGeneration(sosa)})`)
    .join(', ');
  return numbers.length > MAX_SHOWN_NUMBERS ? `${shown}… ${numbers.length} in total` : shown;
}
