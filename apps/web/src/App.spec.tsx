import type { FamilyTree } from '@sosaic/gedcom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const familyTree: FamilyTree = {
  header: { gedcomVersion: '5.5.1' },
  individuals: [
    {
      id: '@I1@',
      name: { full: 'Jean Martin', given: 'Jean', surname: 'Martin' },
      sex: 'M',
      events: [
        {
          type: 'birth',
          date: { kind: 'exact', text: '12 MAR 1890', date: { year: 1890, month: 3, day: 12 } },
          place: 'Lyon',
        },
        { type: 'occupation', description: 'Printer', place: 'Lyon' },
        { type: 'burial', place: 'Paris' },
      ],
      notes: ['Moved to Paris in 1930'],
      childInFamilies: [],
      spouseInFamilyIds: ['@F1@'],
    },
    {
      id: '@I2@',
      name: { full: 'Paul Martin', given: 'Paul', surname: 'Martin' },
      sex: 'M',
      events: [{ type: 'death' }],
      notes: [],
      childInFamilies: [{ familyId: '@F1@', filiation: 'adopted' }],
      spouseInFamilyIds: [],
    },
  ],
  families: [{ id: '@F1@', husbandId: '@I1@', childIds: ['@I2@'], events: [] }],
};

const gedcomFile = new File(['0 HEAD'], 'tree.ged');

function mockFetch(status: number, body: unknown) {
  // A response body can be read once: each call gets its own response.
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json(body, { status }))),
  );
}

describe('App', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists the individuals of an uploaded GEDCOM file and navigates between relatives', async () => {
    mockFetch(200, familyTree);
    const user = userEvent.setup();
    render(<App />);

    await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
    const jean = await screen.findByRole('button', { name: /Jean Martin/ });
    expect(within(jean).getByText('1890 –')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Paul Martin/ }));

    const details = screen.getByRole('article');
    expect(within(details).getByRole('heading', { name: 'Paul Martin' })).toBeInTheDocument();
    expect(within(details).getByText('(adoptive)')).toBeInTheDocument();
    expect(within(details).getByText('Death').nextElementSibling).toHaveTextContent('Yes');

    await user.click(within(details).getByRole('button', { name: 'Jean Martin' }));

    expect(within(details).getByRole('heading', { name: 'Jean Martin' })).toBeInTheDocument();
    expect(within(details).getByText('12 MAR 1890, Lyon')).toBeInTheDocument();
    expect(within(details).getByText('Printer, Lyon')).toBeInTheDocument();
    expect(within(details).getByText('Burial')).toBeInTheDocument();
    expect(within(details).getByText('Moved to Paris in 1930')).toBeInTheDocument();
  });

  it('filters individuals by name', async () => {
    mockFetch(200, familyTree);
    const user = userEvent.setup();
    render(<App />);

    await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
    await user.type(await screen.findByRole('searchbox'), 'paul');

    expect(screen.getByRole('button', { name: /Paul Martin/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Jean Martin/ })).not.toBeInTheDocument();
  });

  it('reads a file again when it is picked again', async () => {
    mockFetch(200, familyTree);
    const user = userEvent.setup();
    render(<App />);
    await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
    await screen.findByRole('region', { name: /Individuals/ });

    mockFetch(422, { message: 'The file changed' });
    await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);

    expect(await screen.findByRole('alert')).toHaveTextContent('The file changed');
  });

  it('shows the error returned by the API', async () => {
    mockFetch(422, { message: 'Not a GEDCOM file: it must start with a HEAD record' });
    const user = userEvent.setup();
    render(<App />);

    await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);

    expect(await screen.findByRole('alert')).toHaveTextContent('Not a GEDCOM file');
  });
});
