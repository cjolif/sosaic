import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CitedSource } from '../family-tree/family-tree-index';
import { familyTreeOf } from '../family-tree/family-tree-fixtures';
import { CitedSourceList } from './CitedSourceList';

const [spouse] = familyTreeOf([], ['Rose']).individuals;

const parishRegister: CitedSource = {
  citation: { sourceId: 'S1', page: 'p. 12', quality: 'primary' },
  source: {
    id: 'S1',
    title: 'Parish register',
    author: 'Parish of Lyon',
    publication: 'Microfilm',
    locations: [],
  },
  locations: [{ repository: { id: 'R1', name: 'City archives' }, callNumber: '4E 12' }],
  subjects: [{ of: 'individual', event: 'birth' }],
};

const items = () => screen.getAllByRole('listitem').map(({ textContent }) => textContent);

describe('CitedSourceList', () => {
  it('describes a source, where it is kept and what it is cited for', () => {
    render(<CitedSourceList citedSources={[parishRegister]} />);

    expect(items()).toEqual([
      'Parish register, p. 12 (Birth) · primary evidenceParish of Lyon · Microfilm · City archives, 4E 12',
    ]);
  });

  it('names what a source is cited for once', () => {
    render(
      <CitedSourceList
        citedSources={[
          {
            citation: { description: 'Family papers' },
            locations: [],
            subjects: [
              { of: 'individual' },
              { of: 'individual', event: 'occupation' },
              { of: 'individual', event: 'occupation' },
              { of: 'family' },
              ...(spouse ? [{ of: 'family', event: 'marriage', spouse } as const] : []),
            ],
          },
        ]}
      />,
    );

    expect(items()).toEqual(['Family papers (Individual, Occupation, Family, Marriage with Rose)']);
  });

  it('shows a source without title', () => {
    render(
      <CitedSourceList
        citedSources={[
          {
            citation: { sourceId: 'S1' },
            source: { id: 'S1', locations: [] },
            locations: [],
            subjects: [{ of: 'individual' }],
          },
        ]}
      />,
    );

    expect(items()).toEqual(['Untitled source (Individual)']);
  });

  it('shows nothing without source', () => {
    const { container } = render(<CitedSourceList citedSources={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
