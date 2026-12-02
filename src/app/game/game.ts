import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BoardComponent } from '../board/board';
import { DefaultService, Direction, Game, ModelError } from '../generated/api';

const KEY_TO_DIRECTION: Readonly<Record<string, Direction>> = {
  ArrowLeft: Direction.Left,
  ArrowRight: Direction.Right,
  ArrowUp: Direction.Up,
  ArrowDown: Direction.Down,
};

/** Game screen: owns the game state and talks to the backend. */
@Component({
  selector: 'app-game',
  imports: [BoardComponent],
  templateUrl: './game.html',
  styleUrl: './game.scss',
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class GameComponent implements OnInit {
  private readonly api = inject(DefaultService);

  protected readonly game = signal<Game | undefined>(undefined);
  protected readonly pending = signal(false);
  protected readonly error = signal<string | undefined>(undefined);

  protected readonly status = computed(() => this.game()?.status);
  protected readonly isOver = computed(() => {
    const status = this.status();
    return status === Game.StatusEnum.Won || status === Game.StatusEnum.Lost;
  });

  ngOnInit(): void {
    this.request(this.api.createGame());
  }

  protected onKeydown(event: KeyboardEvent): void {
    const direction = KEY_TO_DIRECTION[event.key];
    if (!direction) {
      return;
    }
    event.preventDefault();

    const game = this.game();
    if (!game || this.pending() || this.isOver()) {
      return;
    }
    this.request(this.api.makeMove(game.id, { direction }));
  }

  private request(call: Observable<Game>): void {
    this.pending.set(true);
    call.subscribe({
      next: (game) => {
        this.game.set(game);
        this.error.set(undefined);
        this.pending.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toErrorMessage(err));
        this.pending.set(false);
      },
    });
  }
}

function toErrorMessage(err: unknown): string {
  if (!(err instanceof HttpErrorResponse)) {
    return 'An unexpected error occurred.';
  }
  if (err.status === 404) {
    return 'This game no longer exists (the server may have restarted). Reload the page to start a new game.';
  }
  if (err.status === 0) {
    return 'Cannot reach the server. Is the backend running?';
  }
  const problem = err.error as Partial<ModelError> | null;
  const parts = [problem?.title, problem?.detail].filter(Boolean);
  return parts.length > 0 ? parts.join(': ') : `Request failed (${err.status}).`;
}
