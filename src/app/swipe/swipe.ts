import { Directive, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { Direction } from '../generated/api';

/** Minimum travel in CSS pixels before a gesture counts as a swipe. */
const MIN_DISTANCE = 30;
/** Maximum angle in degrees between a swipe and its axis; more diagonal swipes are ignored. */
const MAX_ANGLE_DEG = 30;
const MAX_CROSS_RATIO = Math.tan((MAX_ANGLE_DEG * Math.PI) / 180);
/** How far the host follows the finger, as a fraction of the drag distance… */
const FOLLOW_RATIO = 0.25;
/** …capped at this many pixels. */
const MAX_FOLLOW = 14;
/** How long the "done" state stays set after a swipe, for the release animation. */
const DONE_DURATION_MS = 300;

interface Delta {
  dx: number;
  dy: number;
}

/**
 * Detects swipe gestures (touch, pen or mouse drag) on the host element and
 * emits the swipe direction.
 *
 * It also exposes the gesture for styling, without imposing a look:
 * - `--swipe-x` / `--swipe-y`: a damped offset along the dominant axis while dragging;
 * - `.swiping`: set while a pointer is down;
 * - `data-swipe`: the direction (lowercase) once the drag is far enough to count;
 * - `data-swipe-state`: `preview` while dragging, `done` briefly after a swipe was emitted.
 *
 * The host gets `touch-action: none` so the browser does not scroll or zoom while the user
 * swipes on it.
 */
@Directive({
  selector: '[appSwipe]',
  host: {
    '[style.touch-action]': '"none"',
    '[style.--swipe-x]': 'offset().x + "px"',
    '[style.--swipe-y]': 'offset().y + "px"',
    '[class.swiping]': 'delta() !== undefined',
    '[attr.data-swipe]': 'indicator()?.direction.toLowerCase() ?? null',
    '[attr.data-swipe-state]': 'indicator()?.state ?? null',
    '(pointerdown)': 'onPointerDown($event)',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerup)': 'onPointerUp($event)',
    '(pointercancel)': 'reset()',
  },
})
export class SwipeDirective {
  readonly swipe = output<Direction>();

  private start?: { id: number; x: number; y: number };
  private doneTimer?: ReturnType<typeof setTimeout>;

  /** Current drag distance; undefined when no gesture is in progress. */
  protected readonly delta = signal<Delta | undefined>(undefined);
  /** Direction of the last emitted swipe, while its release animation runs. */
  private readonly done = signal<Direction | undefined>(undefined);

  private readonly direction = computed(() => {
    const delta = this.delta();
    return delta ? toDirection(delta) : undefined;
  });

  protected readonly offset = computed(() => {
    const delta = this.delta();
    if (!delta) {
      return { x: 0, y: 0 };
    }
    const follow = (d: number) => Math.sign(d) * Math.min(Math.abs(d) * FOLLOW_RATIO, MAX_FOLLOW);
    return Math.abs(delta.dx) > Math.abs(delta.dy)
      ? { x: follow(delta.dx), y: 0 }
      : { x: 0, y: follow(delta.dy) };
  });

  protected readonly indicator = computed(() => {
    const direction = this.direction();
    if (direction) {
      return { direction, state: 'preview' as const };
    }
    const done = this.done();
    return done ? { direction: done, state: 'done' as const } : undefined;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.doneTimer));
  }

  protected onPointerDown(event: PointerEvent): void {
    if (!event.isPrimary) {
      return;
    }
    this.start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.delta.set({ dx: 0, dy: 0 });
    this.clearDone();
    // Keep receiving moves when a mouse leaves the element (touch is captured implicitly).
    try {
      (event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId);
    } catch {
      // Not supported for this pointer; the gesture still works within the element.
    }
  }

  protected onPointerMove(event: PointerEvent): void {
    const delta = this.deltaFor(event);
    if (delta) {
      this.delta.set(delta);
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    const delta = this.deltaFor(event);
    if (!delta) {
      return;
    }
    this.reset();

    const direction = toDirection(delta);
    if (!direction) {
      return;
    }
    this.done.set(direction);
    this.doneTimer = setTimeout(() => this.done.set(undefined), DONE_DURATION_MS);
    this.swipe.emit(direction);
  }

  protected reset(): void {
    this.start = undefined;
    this.delta.set(undefined);
  }

  private deltaFor(event: PointerEvent): Delta | undefined {
    const start = this.start;
    if (!start || start.id !== event.pointerId) {
      return undefined;
    }
    return { dx: event.clientX - start.x, dy: event.clientY - start.y };
  }

  private clearDone(): void {
    clearTimeout(this.doneTimer);
    this.done.set(undefined);
  }
}

/**
 * The direction of a drag, or undefined if it is too short or too diagonal to count as a swipe.
 */
function toDirection({ dx, dy }: Delta): Direction | undefined {
  const major = Math.max(Math.abs(dx), Math.abs(dy));
  const minor = Math.min(Math.abs(dx), Math.abs(dy));
  if (major < MIN_DISTANCE || minor > major * MAX_CROSS_RATIO) {
    return undefined;
  }
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? Direction.Right : Direction.Left;
  }
  return dy > 0 ? Direction.Down : Direction.Up;
}
