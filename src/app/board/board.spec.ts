import { TestBed } from '@angular/core/testing';
import { BoardComponent } from './board';

describe('BoardComponent', () => {
  async function render(board: (number | null)[][]): Promise<HTMLElement[]> {
    const fixture = TestBed.createComponent(BoardComponent);
    fixture.componentRef.setInput('board', board);
    await fixture.whenStable();
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.cell'));
  }

  it('renders 16 cells', async () => {
    const cells = await render([
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ]);
    expect(cells.length).toBe(16);
  });

  it('shows tile values in row order and leaves null cells empty', async () => {
    const cells = await render([
      [2, null, null, 4],
      [null, 8, null, null],
      [null, null, 2048, null],
      [null, null, null, 16],
    ]);
    const texts = cells.map((cell) => cell.textContent?.trim());

    expect(texts).toEqual([
      '2', '', '', '4',
      '', '8', '', '',
      '', '', '2048', '',
      '', '', '', '16',
    ]);
    expect(cells[0].classList).toContain('tile');
    expect(cells[0].dataset['value']).toBe('2');
    expect(cells[1].classList).not.toContain('tile');
    expect(cells[1].hasAttribute('data-value')).toBe(false);
  });
});
