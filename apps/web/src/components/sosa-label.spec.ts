import { describe, expect, it } from 'vitest';
import { sosaLabel } from './sosa-label';

describe('sosaLabel', () => {
  it('shows each number with its generation', () => {
    expect(sosaLabel([12n, 18n])).toBe('12 (generation 4), 18 (generation 5)');
  });

  it('shows the first numbers only when there are many', () => {
    expect(sosaLabel([8n, 9n, 10n, 11n, 12n, 13n, 14n])).toBe(
      '8 (generation 4), 9 (generation 4), 10 (generation 4), 11 (generation 4), 12 (generation 4)… 7 in total',
    );
  });
});
