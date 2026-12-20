import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { DefaultService, Direction, Game, MoveRequest, Suggestion } from '../generated/api';
import { GameComponent } from './game';

const EMPTY_BOARD: Game['board'] = [
  [null, null, null, null],
  [null, null, 2, null],
  [null, null, null, null],
  [2, null, null, null],
];

function game(status: Game.StatusEnum = Game.StatusEnum.InProgress): Game {
  return { id: 'game-1', board: EMPTY_BOARD, status };
}

describe('GameComponent', () => {
  let api: {
    createGame: ReturnType<typeof vi.fn<() => Observable<Game>>>;
    makeMove: ReturnType<typeof vi.fn<(id: string, req: MoveRequest) => Observable<Game>>>;
    getSuggestion: ReturnType<typeof vi.fn<(id: string) => Observable<Suggestion>>>;
  };
  let fixture: ComponentFixture<GameComponent>;

  async function setup(created: Observable<Game> = of(game())): Promise<void> {
    api = {
      createGame: vi.fn(() => created),
      makeMove: vi.fn(() => of(game())),
      getSuggestion: vi.fn(() => of<Suggestion>({ direction: Direction.Up })),
    };
    TestBed.configureTestingModule({
      imports: [GameComponent],
      providers: [{ provide: DefaultService, useValue: api }],
    });
    fixture = TestBed.createComponent(GameComponent);
    await fixture.whenStable();
  }

  function press(key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true });
    document.dispatchEvent(event);
    return event;
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('creates a game on init and renders the board', async () => {
    await setup();

    expect(api.createGame).toHaveBeenCalledTimes(1);
    const cells = (fixture.nativeElement as HTMLElement).querySelectorAll('app-board .cell');
    expect(cells.length).toBe(16);
    expect(text()).toContain('Reload the page to start a new game');
  });

  it.each([
    ['ArrowLeft', Direction.Left],
    ['ArrowRight', Direction.Right],
    ['ArrowUp', Direction.Up],
    ['ArrowDown', Direction.Down],
  ])('sends %s as %s and prevents scrolling', async (key, direction) => {
    await setup();

    const event = press(key);

    expect(event.defaultPrevented).toBe(true);
    expect(api.makeMove).toHaveBeenCalledExactlyOnceWith('game-1', { direction });
  });

  it('sends a swipe on the board as a move', async () => {
    await setup();
    const board = (fixture.nativeElement as HTMLElement).querySelector('app-board')!;
    const init = { pointerId: 1, isPrimary: true, bubbles: true };

    board.dispatchEvent(new PointerEvent('pointerdown', { ...init, clientX: 100, clientY: 100 }));
    board.dispatchEvent(new PointerEvent('pointerup', { ...init, clientX: 100, clientY: 20 }));

    expect(api.makeMove).toHaveBeenCalledExactlyOnceWith('game-1', { direction: Direction.Up });
  });

  it('ignores non-arrow keys', async () => {
    await setup();

    const event = press('a');

    expect(event.defaultPrevented).toBe(false);
    expect(api.makeMove).not.toHaveBeenCalled();
  });

  it('shows the returned game state after a move', async () => {
    await setup();
    const moved: Game = { ...game(), board: [[4, null, null, null], ...EMPTY_BOARD.slice(1)] };
    api.makeMove.mockReturnValue(of(moved));

    press('ArrowLeft');
    await fixture.whenStable();

    const first = (fixture.nativeElement as HTMLElement).querySelector('app-board .cell');
    expect(first?.textContent?.trim()).toBe('4');
  });

  it('ignores key presses while a move request is pending', async () => {
    await setup();
    const response = new Subject<Game>();
    api.makeMove.mockReturnValue(response);

    press('ArrowLeft');
    press('ArrowRight');
    press('ArrowUp');
    expect(api.makeMove).toHaveBeenCalledTimes(1);

    response.next(game());
    response.complete();
    press('ArrowDown');
    expect(api.makeMove).toHaveBeenCalledTimes(2);
    expect(api.makeMove).toHaveBeenLastCalledWith('game-1', { direction: Direction.Down });
  });

  it('ignores key presses while the game is still being created', async () => {
    await setup(new Subject<Game>());

    press('ArrowLeft');

    expect(api.makeMove).not.toHaveBeenCalled();
  });

  it.each([
    [Game.StatusEnum.Won, 'You won!'],
    [Game.StatusEnum.Lost, 'Game over'],
  ])('shows a message and ignores arrow keys when status is %s', async (status, message) => {
    await setup(of(game(status)));

    expect(text()).toContain(message);
    const event = press('ArrowLeft');

    expect(event.defaultPrevented).toBe(true);
    expect(api.makeMove).not.toHaveBeenCalled();
  });

  it('stops accepting moves once a move results in WON', async () => {
    await setup();
    api.makeMove.mockReturnValue(of(game(Game.StatusEnum.Won)));

    press('ArrowLeft');
    await fixture.whenStable();
    press('ArrowLeft');

    expect(text()).toContain('You won!');
    expect(api.makeMove).toHaveBeenCalledTimes(1);
  });

  it('shows an explanatory error message on 404', async () => {
    await setup();
    api.makeMove.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { status: 404, title: 'Not Found', detail: 'Game not found' },
          }),
      ),
    );

    press('ArrowUp');
    await fixture.whenStable();

    const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('no longer exists');
    expect(alert?.textContent).toContain('Reload the page');
  });

  it('shows the problem title and detail for other errors', async () => {
    await setup();
    api.makeMove.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { status: 409, title: 'Conflict', detail: 'Game is already over' },
          }),
      ),
    );

    press('ArrowUp');
    await fixture.whenStable();

    const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Conflict: Game is already over');
  });

  describe('suggestion', () => {
    function suggestionText(): string {
      return (
        (fixture.nativeElement as HTMLElement).querySelector('app-suggestion')?.textContent ?? ''
      );
    }

    async function toggleSuggestion(): Promise<void> {
      const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        'app-suggestion input[type="checkbox"]',
      );
      checkbox!.click();
      await fixture.whenStable();
    }

    it('loads a suggestion after the game is created', async () => {
      await setup();

      expect(api.getSuggestion).toHaveBeenCalledExactlyOnceWith('game-1');
    });

    it('loads a new suggestion after every move', async () => {
      await setup();

      press('ArrowLeft');
      press('ArrowRight');

      expect(api.getSuggestion).toHaveBeenCalledTimes(3);
    });

    it.each([Game.StatusEnum.Won, Game.StatusEnum.Lost])(
      'does not load a suggestion after a move ends the game with %s',
      async (status) => {
        await setup();
        api.makeMove.mockReturnValue(of(game(status)));

        press('ArrowLeft');
        await fixture.whenStable();

        expect(api.getSuggestion).toHaveBeenCalledTimes(1);
        expect(fixture.nativeElement.querySelector('app-suggestion')).toBeNull();
      },
    );

    it('does not load a suggestion after a failed move', async () => {
      await setup();
      api.makeMove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));

      press('ArrowLeft');

      expect(api.getSuggestion).toHaveBeenCalledTimes(1);
    });

    it('hides the suggestion until the control is switched on', async () => {
      await setup();
      expect(suggestionText()).not.toContain('Suggested move');

      await toggleSuggestion();

      expect(suggestionText()).toContain('Suggested move');
      expect(suggestionText()).toContain('Up');
    });

    it('keeps showing the latest suggestion while the control is on', async () => {
      await setup();
      await toggleSuggestion();
      api.getSuggestion.mockReturnValue(of<Suggestion>({ direction: Direction.Right }));

      press('ArrowLeft');
      await fixture.whenStable();

      expect(suggestionText()).toContain('Right');
    });

    describe('complete', () => {
      function completeButton(): HTMLButtonElement | null {
        return (fixture.nativeElement as HTMLElement).querySelector('button.complete');
      }

      // Synchronous on purpose: whenStable() would wait for the fake "Complete" timer.
      function clickComplete(): void {
        completeButton()!.click();
        fixture.detectChanges();
      }

      function switchOffSuggestion(): void {
        (fixture.nativeElement as HTMLElement)
          .querySelector<HTMLInputElement>('app-suggestion input[type="checkbox"]')!
          .click();
        fixture.detectChanges();
      }

      afterEach(() => {
        vi.useRealTimers();
      });

      it('is only offered while suggestions are shown', async () => {
        await setup();
        expect(completeButton()).toBeNull();

        await toggleSuggestion();
        expect(completeButton()?.textContent?.trim()).toBe('Complete');

        await toggleSuggestion();
        expect(completeButton()).toBeNull();
      });

      it('plays the suggested move three times per second', async () => {
        await setup();
        await toggleSuggestion();
        vi.useFakeTimers();

        clickComplete();
        expect(api.makeMove).toHaveBeenCalledExactlyOnceWith('game-1', { direction: Direction.Up });
        expect(completeButton()?.textContent?.trim()).toBe('Stop');

        vi.advanceTimersByTime(1000);
        expect(api.makeMove).toHaveBeenCalledTimes(4);
      });

      it('plays the latest suggestion after each move', async () => {
        await setup();
        await toggleSuggestion();
        api.getSuggestion.mockReturnValue(of<Suggestion>({ direction: Direction.Left }));
        vi.useFakeTimers();

        clickComplete();
        vi.advanceTimersByTime(334);

        expect(api.makeMove.mock.calls.map(([, req]) => req.direction)).toEqual([
          Direction.Up,
          Direction.Left,
        ]);
      });

      it('waits while the next suggestion is still loading', async () => {
        await setup();
        await toggleSuggestion();
        const next = new Subject<Suggestion>();
        api.getSuggestion.mockReturnValue(next);
        vi.useFakeTimers();

        clickComplete();
        vi.advanceTimersByTime(1000);
        expect(api.makeMove).toHaveBeenCalledTimes(1);

        next.next({ direction: Direction.Down });
        vi.advanceTimersByTime(334);
        expect(api.makeMove).toHaveBeenCalledTimes(2);
        expect(api.makeMove).toHaveBeenLastCalledWith('game-1', { direction: Direction.Down });
      });

      it('stops once the game is over', async () => {
        await setup();
        await toggleSuggestion();
        api.makeMove.mockReturnValueOnce(of(game())).mockReturnValue(of(game(Game.StatusEnum.Won)));
        vi.useFakeTimers();

        clickComplete();
        vi.advanceTimersByTime(2000);

        expect(api.makeMove).toHaveBeenCalledTimes(2);
        expect(vi.getTimerCount()).toBe(0);
      });

      it('stops when a move fails', async () => {
        await setup();
        await toggleSuggestion();
        api.makeMove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
        vi.useFakeTimers();

        clickComplete();
        vi.advanceTimersByTime(2000);

        expect(api.makeMove).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
      });

      it('stops when Stop is clicked', async () => {
        await setup();
        await toggleSuggestion();
        vi.useFakeTimers();

        clickComplete();
        clickComplete();
        vi.advanceTimersByTime(2000);

        expect(api.makeMove).toHaveBeenCalledTimes(1);
        expect(completeButton()?.textContent?.trim()).toBe('Complete');
      });

      it('stops when suggestions are switched off', async () => {
        await setup();
        await toggleSuggestion();
        vi.useFakeTimers();

        clickComplete();
        switchOffSuggestion();
        vi.advanceTimersByTime(2000);

        expect(api.makeMove).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
      });
    });

    it('ignores a stale suggestion response after a newer one was requested', async () => {
      const stale = new Subject<Suggestion>();
      await setup();
      await toggleSuggestion();
      api.getSuggestion.mockReturnValueOnce(stale);
      api.getSuggestion.mockReturnValueOnce(of<Suggestion>({ direction: Direction.Down }));

      press('ArrowLeft');
      press('ArrowRight');
      stale.next({ direction: Direction.Left });
      await fixture.whenStable();

      expect(suggestionText()).toContain('Down');
    });
  });
});
