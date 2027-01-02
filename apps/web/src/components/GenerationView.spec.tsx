import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { familyTreeOf } from '../family-tree/family-tree-fixtures';
import { GENERATION_WIDTH } from '../family-tree/generation-layout';
import { GenerationView } from './GenerationView';
import styles from './GenerationView.module.css';

const familyTree = familyTreeOf([
  ['grandfather', 'grandmother', 'father'],
  ['father', 'mother', 'child'],
]);

function renderView(tree = familyTree, sosaRootId?: string) {
  const onSelect = vi.fn();
  render(
    <GenerationView
      familyTree={tree}
      sosaRootId={sosaRootId}
      selectedId={undefined}
      onSelect={onSelect}
    />,
  );
  const viewport = screen.getByRole('region', { name: 'Family tree by generation' });
  viewport.scrollLeft = 0;
  return { onSelect, viewport, user: userEvent.setup() };
}

describe('GenerationView', () => {
  it('numbers the generations and shows every individual', () => {
    renderView();

    expect(screen.getAllByRole('heading').map(({ textContent }) => textContent)).toEqual([
      'Generation 1',
      'Generation 2',
      'Generation 3',
    ]);
    expect(screen.getByRole('button', { name: 'child' })).toBeInTheDocument();
    expect(screen.getByText('5 / 5 individuals')).toBeInTheDocument();
  });

  it('explains the links', () => {
    renderView();

    const legend = screen.getByRole('list', { name: 'Legend' });
    expect(
      within(legend)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual(['Child and parents', expect.stringContaining('Also child and parents')]);
  });

  it('selects an individual', async () => {
    const { onSelect, user } = renderView();

    await user.click(screen.getByRole('button', { name: 'mother' }));

    expect(onSelect).toHaveBeenCalledWith('mother');
  });

  it('colors individuals by the best quality of their sources, and explains it', () => {
    const rated = {
      ...familyTree,
      individuals: familyTree.individuals.map((individual) =>
        individual.id === 'mother'
          ? {
              ...individual,
              sourceCitations: [{ description: 'Birth record', quality: 'primary' as const }],
            }
          : individual,
      ),
    };
    renderView(rated);

    expect(screen.getByRole('button', { name: /mother.*primary evidence/ })).toHaveAttribute(
      'data-quality',
      'primary',
    );
    expect(screen.getByRole('button', { name: 'father' })).not.toHaveAttribute('data-quality');
    expect(
      within(screen.getByRole('list', { name: 'Best evidence' })).getAllByRole('listitem'),
    ).toHaveLength(4);
  });

  it('marks challenged and disproven filiations, and explains them', () => {
    const doubtful = {
      ...familyTree,
      individuals: familyTree.individuals.map((individual) => ({
        ...individual,
        childInFamilies: individual.childInFamilies.map((childInFamily) => ({
          ...childInFamily,
          status: individual.id === 'child' ? ('challenged' as const) : ('disproven' as const),
        })),
      })),
    };
    const { viewport } = renderView(doubtful);

    expect(
      [...viewport.querySelectorAll('path')].map((path) => path.getAttribute('data-status')).sort(),
    ).toEqual(['challenged', 'disproven']);
    expect(
      screen.getByText('Challenged filiation, light pattern on ancestors'),
    ).toBeInTheDocument();
    expect(screen.getByText('Disproven filiation, heavy pattern on ancestors')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'child' })).not.toHaveAttribute('data-doubt');
    expect(
      screen.getByRole('button', { name: /father.*through a challenged filiation/ }),
    ).toHaveAttribute('data-doubt', 'challenged');
    expect(
      screen.getByRole('button', { name: /grandfather.*through a disproven filiation/ }),
    ).toHaveAttribute('data-doubt', 'disproven');
  });

  it('does not explain the quality of sources when none is rated', () => {
    renderView();

    expect(screen.queryByRole('list', { name: 'Best evidence' })).not.toBeInTheDocument();
  });

  describe('with a selected individual', () => {
    const renderSelected = (selectedId: string | undefined, sosaRootId: string | undefined) => {
      const onSelect = vi.fn();
      const view = (id: string | undefined) => (
        <GenerationView
          familyTree={familyTree}
          sosaRootId={sosaRootId}
          selectedId={id}
          onSelect={onSelect}
        />
      );
      const { container, rerender } = render(view(selectedId));
      return {
        onSelect,
        select: (id: string | undefined) => {
          rerender(view(id));
        },
        viewport: screen.getByRole('region', { name: 'Family tree by generation' }),
        linkCounts: () => ({
          all: container.querySelectorAll(`.${styles.links} path`).length,
          highlighted: container.querySelectorAll(`.${styles.links} .${styles.highlightedLink}`)
            .length,
        }),
      };
    };

    it('highlights only the path to the Sosa root and the link to the parents', () => {
      const { linkCounts, select } = renderSelected('mother', 'child');
      expect(linkCounts()).toEqual({ all: 2, highlighted: 1 });
      expect(screen.getByText(/path to the Sosa root/)).toBeInTheDocument();

      select('grandfather');
      expect(linkCounts()).toEqual({ all: 2, highlighted: 2 });

      // The path to the child, and the link to the grandparents.
      select('father');
      expect(linkCounts()).toEqual({ all: 2, highlighted: 2 });

      // The root has no path, only parents.
      select('child');
      expect(linkCounts()).toEqual({ all: 2, highlighted: 1 });

      select(undefined);
      expect(linkCounts()).toEqual({ all: 2, highlighted: 0 });
      expect(screen.queryByText(/path to the Sosa root/)).not.toBeInTheDocument();
    });

    it('highlights only the link to the parents without Sosa root', () => {
      const { linkCounts, select } = renderSelected('father', undefined);
      expect(linkCounts().highlighted).toBe(1);

      select('mother');
      expect(linkCounts().highlighted).toBe(0);
    });

    it('unselects with a click outside of the individuals, without moving the view', () => {
      const { onSelect, select, viewport } = renderSelected('mother', 'child');

      fireEvent.click(screen.getByText('mother'));
      expect(onSelect).not.toHaveBeenCalledWith(undefined);

      viewport.scrollLeft = 123;
      fireEvent.click(viewport);
      expect(onSelect).toHaveBeenLastCalledWith(undefined);
      select(undefined);
      expect(viewport.scrollLeft).toBe(123);

      onSelect.mockClear();
      fireEvent.click(viewport);
      expect(onSelect).not.toHaveBeenCalled();
    });
  });

  it('moves by one generation with the left and right arrow keys', async () => {
    const { viewport, user } = renderView();
    expect(viewport).toHaveFocus();

    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(viewport.scrollLeft).toBe(2 * GENERATION_WIDTH);

    viewport.scrollLeft = 1.5 * GENERATION_WIDTH;
    await user.keyboard('{ArrowLeft}');
    expect(viewport.scrollLeft).toBe(GENERATION_WIDTH);
  });

  it('leaves key combinations to the browser', () => {
    const { viewport } = renderView();

    fireEvent.keyDown(viewport, { key: 'ArrowRight', altKey: true });

    expect(viewport.scrollLeft).toBe(0);
  });

  it('zooms with the buttons, the keyboard and the mouse wheel, within limits', async () => {
    const { viewport, user } = renderView();
    const zoom = screen.getByRole('status');

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(zoom).toHaveTextContent('125%');
    await user.keyboard('-');
    expect(zoom).toHaveTextContent('100%');
    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(zoom).toHaveTextContent('80%');

    fireEvent.wheel(viewport, { deltaY: 10 });
    expect(zoom).toHaveTextContent('80%');
    fireEvent.wheel(viewport, { deltaY: 10, ctrlKey: true });
    expect(zoom).toHaveTextContent('72%');

    viewport.focus();
    await user.keyboard('++++++++');
    expect(zoom).toHaveTextContent('200%');
  });

  it('fits the family tree in the viewport', async () => {
    const { viewport, user } = renderView();
    vi.spyOn(viewport, 'clientWidth', 'get').mockReturnValue(1.5 * GENERATION_WIDTH);
    vi.spyOn(viewport, 'clientHeight', 'get').mockReturnValue(1000);

    await user.click(screen.getByRole('button', { name: 'Fit' }));

    expect(screen.getByRole('status')).toHaveTextContent('50%');
  });

  it('renders only the individuals around the visible area', () => {
    const ids = Array.from({ length: 200 }, (_, index) => `individual ${index}`);
    const { viewport } = renderView(familyTreeOf([], ids));
    expect(screen.queryByRole('button', { name: 'individual 199' })).not.toBeInTheDocument();

    viewport.scrollTop = 200 * 96;
    fireEvent.scroll(viewport);

    expect(screen.getByRole('button', { name: 'individual 199' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'individual 0' })).not.toBeInTheDocument();
  });

  describe('restricted to descendants', () => {
    const names = () =>
      within(screen.getByRole('region', { name: 'Family tree by generation' }))
        .getAllByRole('button')
        .map(({ textContent }) => textContent)
        .sort();
    const everyone = ['child', 'father', 'grandfather', 'grandmother', 'mother'];

    it.each(['ctrlKey', 'metaKey'])(
      'shows only an individual and their descendants (%s)',
      (key) => {
        const { onSelect } = renderView();

        fireEvent.click(screen.getByRole('button', { name: 'father' }), { [key]: true });

        expect(names()).toEqual(['child', 'father']);
        expect(onSelect).toHaveBeenCalledWith('father');
        expect(screen.getByText('Descendants of father')).toBeInTheDocument();
        expect(screen.getByText('2 / 5 individuals')).toBeInTheDocument();
        expect(screen.getAllByRole('heading').map(({ textContent }) => textContent)).toEqual([
          'Generation 1',
          'Generation 2',
        ]);
      },
    );

    it('replaces the context menu that macOS opens on Ctrl + click', () => {
      renderView();
      const father = screen.getByRole('button', { name: 'father' });

      expect(fireEvent.contextMenu(father)).toBe(true);
      expect(names()).toEqual(everyone);

      expect(fireEvent.contextMenu(father, { ctrlKey: true })).toBe(false);
      expect(names()).toEqual(['child', 'father']);
    });

    it('shows everyone again with the button or the Escape key', async () => {
      const { user, viewport } = renderView();
      const father = () => screen.getByRole('button', { name: 'father' });

      fireEvent.click(father(), { ctrlKey: true });
      await user.click(screen.getByRole('button', { name: 'Show everyone' }));
      expect(names()).toEqual(everyone);
      expect(viewport).toHaveFocus();

      fireEvent.click(father(), { ctrlKey: true });
      await user.keyboard('{Escape}');
      expect(names()).toEqual(everyone);
    });

    it('shows everyone when a hidden relative or another file is opened', () => {
      const props = { familyTree, sosaRootId: undefined, onSelect: vi.fn() };
      const { rerender } = render(<GenerationView {...props} selectedId="father" />);
      const restrict = () =>
        fireEvent.click(screen.getByRole('button', { name: 'father' }), { ctrlKey: true });

      restrict();
      rerender(<GenerationView {...props} selectedId="mother" />);
      expect(names()).toEqual(everyone);

      rerender(<GenerationView {...props} selectedId="father" />);
      restrict();
      expect(names()).toEqual(['child', 'father']);
      rerender(<GenerationView {...props} familyTree={{ ...familyTree }} selectedId={undefined} />);
      expect(names()).toEqual(everyone);
    });
  });

  describe('where the lines of descent of the Sosa root meet', () => {
    // The parents of the root are first cousins, grandchildren of Jacques and Anne.
    const cousins = familyTreeOf([
      ['father', 'mother', 'root'],
      ['paternal grandfather', 'paternal grandmother', 'father'],
      ['maternal grandfather', 'maternal grandmother', 'mother'],
      ['jacques', 'anne', 'paternal grandfather', 'maternal grandmother'],
      ['old', undefined, 'jacques'],
    ]);
    const names = () =>
      within(screen.getByRole('region', { name: 'Family tree by generation' }))
        .getAllByRole('button')
        .map(({ textContent }) => textContent)
        .sort();

    it('shows only the meeting points and the lines leading to them with the M key', async () => {
      const { onSelect, user } = renderView(cousins, 'root');

      await user.keyboard('m');

      expect(screen.getByText('Where the lines of descent of root meet')).toBeInTheDocument();
      expect(names()).toEqual([
        'anne, lines of descent meet here',
        'father',
        'jacques, lines of descent meet here',
        'maternal grandmother',
        'mother',
        'paternal grandfather',
        'root',
      ]);
      expect(onSelect).toHaveBeenCalledWith('root');
      expect(screen.getByText('7 / 10 individuals')).toBeInTheDocument();
    });

    it('shows everyone again with the M key, the Escape key or the button', async () => {
      const { user } = renderView(cousins, 'root');
      const everyoneCount = cousins.individuals.length;

      await user.keyboard('m');
      await user.keyboard('m');
      expect(names()).toHaveLength(everyoneCount);

      await user.keyboard('m');
      await user.keyboard('{Escape}');
      expect(names()).toHaveLength(everyoneCount);

      await user.keyboard('m');
      await user.click(screen.getByRole('button', { name: 'Show everyone' }));
      expect(names()).toHaveLength(everyoneCount);
      expect(screen.queryByText(/lines of descent of root/)).not.toBeInTheDocument();
    });

    it('says so when the root descends from each ancestor through a single line', async () => {
      const { user } = renderView(familyTree, 'child');

      await user.keyboard('m');

      expect(
        screen.getByText('child descends from each ancestor through a single line'),
      ).toBeInTheDocument();
      expect(names()).toHaveLength(familyTree.individuals.length);
    });

    it('asks for a Sosa root when there is none', async () => {
      const { user } = renderView(cousins);

      await user.keyboard('m');

      expect(screen.getByText(/No Sosa root/)).toBeInTheDocument();
      expect(names()).toHaveLength(cousins.individuals.length);
    });
  });

  describe('without the ancestors above a challenged or disproven filiation', () => {
    const doubtful = {
      ...familyTree,
      individuals: familyTree.individuals.map((individual) =>
        individual.id === 'father'
          ? {
              ...individual,
              childInFamilies: individual.childInFamilies.map((childInFamily) => ({
                ...childInFamily,
                status: 'challenged' as const,
              })),
            }
          : individual,
      ),
    };
    const names = () =>
      within(screen.getByRole('region', { name: 'Family tree by generation' }))
        .getAllByRole('button')
        .map(({ textContent }) => textContent)
        .sort();

    it('hides them with the D key, and shows them again with the same key', async () => {
      const { user } = renderView(doubtful, 'child');

      await user.keyboard('d');
      expect(names()).toEqual(['child', 'father', 'mother']);
      expect(screen.getByText('3 / 5 individuals')).toBeInTheDocument();
      expect(screen.getByText(/^Without the ancestors above/)).toBeInTheDocument();

      await user.keyboard('d');
      expect(names()).toHaveLength(5);
      expect(screen.queryByText(/^Without the ancestors above/)).not.toBeInTheDocument();
    });

    it('unselects an individual who gets hidden, and keeps the others selected', async () => {
      const Selectable = ({ initialId }: { readonly initialId: string }) => {
        const [selectedId, setSelectedId] = useState<string | undefined>(initialId);
        return (
          <GenerationView
            familyTree={doubtful}
            sosaRootId="child"
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        );
      };
      const user = userEvent.setup();
      const { unmount } = render(<Selectable initialId="grandfather" />);
      await user.keyboard('d');
      expect(names()).toEqual(['child', 'father', 'mother']);
      expect(screen.queryByRole('button', { pressed: true })).not.toBeInTheDocument();
      unmount();

      render(<Selectable initialId="father" />);
      await user.keyboard('d');
      expect(names()).toEqual(['child', 'father', 'mother']);
      expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('father');
    });

    it('says so when there are none', async () => {
      const { user } = renderView(familyTree, 'child');

      await user.keyboard('d');

      expect(screen.getByText(/^No ancestor is above/)).toBeInTheDocument();
      expect(names()).toHaveLength(5);
    });
  });
});
