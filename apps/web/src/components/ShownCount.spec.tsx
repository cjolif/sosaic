import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ShownCount } from './ShownCount';

describe('ShownCount', () => {
  it('shows how many individuals are shown out of all of them', () => {
    render(<ShownCount shown={12} total={987} />);

    expect(screen.getByText('12 / 987 individuals')).toBeInTheDocument();
  });

  it('uses the singular for a single individual', () => {
    render(<ShownCount shown={1} total={1} />);

    expect(screen.getByText('1 / 1 individual')).toBeInTheDocument();
  });
});
