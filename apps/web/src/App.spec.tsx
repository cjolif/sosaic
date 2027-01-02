import type { EventDate, FamilyTree, Individual } from '@sosaic/gedcom';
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
      sourceCitations: [],
      childInFamilies: [],
      spouseInFamilyIds: ['@F1@'],
    },
    {
      id: '@I2@',
      name: { full: 'Paul Martin', given: 'Paul', surname: 'Martin' },
      sex: 'M',
      events: [{ type: 'death' }],
      notes: [],
      sourceCitations: [],
      childInFamilies: [{ familyId: '@F1@', filiation: 'adopted', status: 'challenged' }],
      spouseInFamilyIds: [],
    },
  ],
  families: [
    { id: '@F1@', husbandId: '@I1@', childIds: ['@I2@'], events: [], sourceCitations: [] },
  ],
  sources: [],
  repositories: [],
};

const gedcomFile = new File(['0 HEAD'], 'tree.ged');

const bornIn = (year: number): Individual['events'] => [
  {
    type: 'birth',
    date: { kind: 'exact', text: String(year), date: { year } } satisfies EventDate,
  },
];

const person = (id: string, full: string, links: Partial<Individual> = {}): Individual => ({
  id,
  name: { full },
  sex: 'U',
  events: [],
  notes: [],
  sourceCitations: [],
  childInFamilies: [],
  spouseInFamilyIds: [],
  ...links,
});

/** Claire, born last, is the child of Louis and Rose; Marc is not related. */
const sosaFamilyTree: FamilyTree = {
  header: {},
  individuals: [
    person('@LOUIS@', 'Louis Petit', { events: bornIn(1920), spouseInFamilyIds: ['@F1@'] }),
    person('@MARC@', 'Marc Blanc', { events: bornIn(1940) }),
    person('@CLAIRE@', 'Claire Petit', {
      events: bornIn(1950),
      childInFamilies: [{ familyId: '@F1@', filiation: 'unknown' }],
    }),
    person('@ROSE@', 'Rose Petit', { events: bornIn(1925), spouseInFamilyIds: ['@F1@'] }),
  ],
  families: [
    {
      id: '@F1@',
      husbandId: '@LOUIS@',
      wifeId: '@ROSE@',
      childIds: ['@CLAIRE@'],
      events: [],
      sourceCitations: [],
    },
  ],
  sources: [],
  repositories: [],
};

const individualList = () =>
  within(screen.getByRole('region', { name: /Individuals/ })).getByRole('list');

const listItem = (name: string) =>
  within(individualList()).getByRole('button', { name: new RegExp(name) });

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
    await screen.findByRole('region', { name: /Individuals/ });
    expect(within(listItem('Jean Martin')).getByText('1890 –')).toBeInTheDocument();
    await user.click(listItem('Paul Martin'));

    const details = screen.getByRole('article');
    expect(within(details).getByRole('heading', { name: 'Paul Martin' })).toBeInTheDocument();
    expect(within(details).getByText('(adoptive, challenged)')).toBeInTheDocument();
    expect(within(details).getByText('Death').nextElementSibling).toHaveTextContent('Yes');

    await user.click(within(details).getByRole('button', { name: 'Jean Martin' }));

    expect(within(details).getByRole('heading', { name: 'Jean Martin' })).toBeInTheDocument();
    expect(within(details).getByText('12 March 1890, Lyon')).toBeInTheDocument();
    expect(within(details).getByText('(challenged)')).toBeInTheDocument();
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

    expect(listItem('Paul Martin')).toBeInTheDocument();
    expect(screen.getByText('1 / 2 individuals')).toBeInTheDocument();
    expect(
      within(individualList()).queryByRole('button', { name: /Jean Martin/ }),
    ).not.toBeInTheDocument();
  });

  describe('Sosa numbers', () => {
    it('numbers the ancestors of the most recently born individual', async () => {
      mockFetch(200, sosaFamilyTree);
      const user = userEvent.setup();
      render(<App />);

      await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
      await screen.findByRole('region', { name: /Individuals/ });

      expect(screen.getByText(/Sosa root:/)).toHaveTextContent('Sosa root: Claire Petit');
      expect(within(listItem('Claire Petit')).getByText('Sosa 1')).toBeInTheDocument();
      expect(within(listItem('Louis Petit')).getByText('Sosa 2')).toBeInTheDocument();
      expect(within(listItem('Rose Petit')).getByText('Sosa 3')).toBeInTheDocument();
      expect(within(listItem('Marc Blanc')).queryByText(/Sosa/)).not.toBeInTheDocument();
    });

    it('shows the Sosa numbers and generation of an ancestor', async () => {
      mockFetch(200, sosaFamilyTree);
      const user = userEvent.setup();
      render(<App />);

      await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
      await screen.findByRole('region', { name: /Individuals/ });
      await user.click(listItem('Rose Petit'));

      const details = screen.getByRole('article');
      expect(within(details).getByText('Sosa').nextElementSibling).toHaveTextContent(
        '3 (generation 2)',
      );
    });

    it('changes the Sosa root', async () => {
      mockFetch(200, sosaFamilyTree);
      const user = userEvent.setup();
      render(<App />);

      await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
      await screen.findByRole('region', { name: /Individuals/ });
      await user.click(listItem('Rose Petit'));
      await user.click(screen.getByRole('button', { name: 'Set as Sosa root' }));

      expect(screen.getByText(/Sosa root:/)).toHaveTextContent('Sosa root: Rose Petit');
      expect(within(screen.getByRole('article')).getByText('Sosa root')).toBeInTheDocument();
      expect(within(listItem('Rose Petit')).getByText('Sosa 1')).toBeInTheDocument();
      expect(within(listItem('Claire Petit')).queryByText(/Sosa/)).not.toBeInTheDocument();
    });

    it('lists only the ancestors, by Sosa number', async () => {
      mockFetch(200, sosaFamilyTree);
      const user = userEvent.setup();
      render(<App />);

      await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
      await user.click(await screen.findByLabelText('Ancestors only, by Sosa number'));

      expect(
        within(individualList())
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual([
        expect.stringContaining('Claire Petit'),
        expect.stringContaining('Louis Petit'),
        expect.stringContaining('Rose Petit'),
      ]);
      expect(screen.getByText('3 / 4 individuals')).toBeInTheDocument();
    });

    it('goes back to the default Sosa root when a file is opened again', async () => {
      mockFetch(200, sosaFamilyTree);
      const user = userEvent.setup();
      render(<App />);

      await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
      await screen.findByRole('region', { name: /Individuals/ });
      await user.click(listItem('Rose Petit'));
      await user.click(screen.getByRole('button', { name: 'Set as Sosa root' }));
      await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);

      expect(await screen.findByText(/Sosa root:/)).toHaveTextContent('Sosa root: Claire Petit');
    });

    it('shows where the lines of descent of the Sosa root meet in the tree', async () => {
      mockFetch(200, sosaFamilyTree);
      const user = userEvent.setup();
      render(<App />);

      await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
      await user.click(await screen.findByRole('button', { name: 'Tree' }));
      await user.keyboard('m');

      expect(
        screen.getByText('Claire Petit descends from each ancestor through a single line'),
      ).toBeInTheDocument();
    });

    it('asks to choose a Sosa root when no birth is dated', async () => {
      mockFetch(200, { ...sosaFamilyTree, individuals: [person('@I1@', 'Anne Roy')] });
      const user = userEvent.setup();
      render(<App />);

      await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);

      expect(await screen.findByText(/No Sosa root/)).toBeInTheDocument();
      expect(screen.getByLabelText('Ancestors only, by Sosa number')).toBeDisabled();
    });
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

  it('keeps the selected individual when switching to the tree', async () => {
    mockFetch(200, familyTree);
    const user = userEvent.setup();
    render(<App />);

    await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);
    await user.click(await screen.findByRole('button', { name: /Paul Martin/ }));
    await user.click(screen.getByRole('button', { name: 'Tree' }));

    const tree = screen.getByRole('region', { name: 'Family tree by generation' });
    expect(within(tree).getByRole('button', { name: /Paul Martin/, pressed: true })).toBeVisible();
    expect(screen.getByRole('article')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('shows the error returned by the API', async () => {
    mockFetch(422, { message: 'Not a GEDCOM file: it must start with a HEAD record' });
    const user = userEvent.setup();
    render(<App />);

    await user.upload(screen.getByLabelText('Open a GEDCOM file'), gedcomFile);

    expect(await screen.findByRole('alert')).toHaveTextContent('Not a GEDCOM file');
  });
});
