import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { DefaultService, Direction, Game, MoveRequest } from '../generated/api';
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
  };
  let fixture: ComponentFixture<GameComponent>;

  async function setup(created: Observable<Game> = of(game())): Promise<void> {
    api = {
      createGame: vi.fn(() => created),
      makeMove: vi.fn(() => of(game())),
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
});
