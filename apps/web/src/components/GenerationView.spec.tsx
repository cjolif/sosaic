import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { familyTreeOf } from '../family-tree/family-tree-fixtures';
import { GENERATION_WIDTH } from '../family-tree/generation-layout';
import { GenerationView } from './GenerationView';

const familyTree = familyTreeOf([
  ['grandfather', 'grandmother', 'father'],
  ['father', 'mother', 'child'],
]);

function renderView(tree = familyTree) {
  const onSelect = vi.fn();
  render(<GenerationView familyTree={tree} selectedId={undefined} onSelect={onSelect} />);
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
});
